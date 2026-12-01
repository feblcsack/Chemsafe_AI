"use client";

/**
 * Worker-side PPE monitor (WebSocket path).
 *
 * Streams webcam frames to FastAPI /ppe/stream/{workerId}/{zoneId}.
 * Server runs ONNX inference and sends back JSON detection results at
 * ~2 fps (MIN_FRAME_INTERVAL_S = 0.5 on the backend).
 *
 * Rendering:
 * - Bounding boxes drawn on a canvas overlay via requestAnimationFrame
 *   with lerp smoothing so boxes glide between positions instead of jumping.
 * - Canvas backing store is only resized when the element's CSS size actually
 *   changes — doing it every frame was the root cause of the old jitter.
 * - DOM divs for boxes are gone; canvas gives sub-pixel precision and avoids
 *   layout thrash.
 */
import { useEffect, useRef, useState, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, ShieldAlert, WifiOff, Loader2 } from "lucide-react";
import { getAccessToken, withToken } from "@/lib/api";

interface Detection {
  class: string;
  confidence: number;
  box: [number, number, number, number]; // x1 y1 x2 y2 in native video pixels
}

interface StreamResult {
  detections: Detection[];
  violations: string[];
  compliant: boolean;
  inference_ms: number;
}

interface SmoothedBox {
  current: [number, number, number, number];
  target:  [number, number, number, number];
  class: string;
  confidence: number;
}

interface Props {
  workerId: string;
  zoneId: string;
  requiredPpe: string[];
}

const VIOLATION_CLASSES = new Set(["no_helmet", "no_goggle", "no_gloves", "no_boots"]);

function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }

export default function PPELiveMonitor({ workerId, zoneId, requiredPpe }: Props) {
  const videoRef   = useRef<HTMLVideoElement>(null);
  const captureRef = useRef<HTMLCanvasElement>(null); // hidden, used only for toBlob
  const overlayRef = useRef<HTMLCanvasElement>(null); // visible overlay, drawn in rAF

  const wsRef          = useRef<WebSocket | null>(null);
  const intervalRef    = useRef<ReturnType<typeof setInterval> | null>(null);
  const rafRef         = useRef<number | null>(null);
  const resultRef      = useRef<StreamResult | null>(null); // stable ref for rAF
  const smoothedRef    = useRef<Map<string, SmoothedBox>>(new Map());

  const [status, setStatus]  = useState<"connecting" | "live" | "disconnected">("connecting");
  const [result, setResult]  = useState<StreamResult | null>(null);

  // Keep stable ref in sync so the rAF loop always sees latest data
  useEffect(() => { resultRef.current = result; }, [result]);

  // ─── Smoothing helpers ────────────────────────────────────────────────────

  const updateTargets = useCallback((data: StreamResult) => {
    const next = new Map<string, SmoothedBox>();
    data.detections.forEach((det) => {
      const key = `${det.class}-${Math.round(det.box[0] / 40)}-${Math.round(det.box[1] / 40)}`;
      const existing = smoothedRef.current.get(key);
      next.set(key, {
        current: existing ? existing.current : det.box,
        target:  det.box,
        class:   det.class,
        confidence: det.confidence,
      });
    });
    smoothedRef.current = next;
  }, []);

  // ─── rAF render loop ──────────────────────────────────────────────────────

  const startOverlay = useCallback(() => {
    if (rafRef.current !== null) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let lastW = 0, lastH = 0;

    const tick = () => {
      rafRef.current = requestAnimationFrame(tick);

      const canvas = overlayRef.current;
      const video  = videoRef.current;
      if (!canvas || !video) return;

      const rect = canvas.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w === 0 || h === 0) return;

      // Only resize backing store when CSS size changes — avoids the context
      // flush that caused the old jitter on every frame.
      if (w !== lastW || h !== lastH) {
        canvas.width  = w * dpr;
        canvas.height = h * dpr;
        lastW = w; lastH = h;
      }

      const ctx = canvas.getContext("2d", { alpha: true });
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (!resultRef.current || smoothedRef.current.size === 0) return;

      const LERP = 0.25; // 25% per frame → smooth over ~12 frames at 60 fps
      const vw = video.videoWidth  || 1;
      const vh = video.videoHeight || 1;
      // object-cover geometry
      const scale   = Math.max(w / vw, h / vh);
      const offsetX = (w - vw * scale) / 2;
      const offsetY = (h - vh * scale) / 2;

      smoothedRef.current.forEach((box) => {
        // Interpolate
        const [cx1, cy1, cx2, cy2] = box.current;
        const [tx1, ty1, tx2, ty2] = box.target;
        const dist = Math.max(Math.abs(cx1-tx1), Math.abs(cy1-ty1), Math.abs(cx2-tx2), Math.abs(cy2-ty2));
        box.current = dist > 1
          ? [lerp(cx1,tx1,LERP), lerp(cy1,ty1,LERP), lerp(cx2,tx2,LERP), lerp(cy2,ty2,LERP)]
          : box.target;

        // Project to display space
        const [x1, y1, x2, y2] = box.current;
        const left  = offsetX + x1 * scale;
        const top   = offsetY + y1 * scale;
        const bw    = (x2 - x1) * scale;
        const bh    = (y2 - y1) * scale;

        const isViolation = VIOLATION_CLASSES.has(box.class);
        const color = isViolation ? "#e2783f" : "#faf8f5";

        // Corner-accent bounding box
        ctx.strokeStyle = color;
        ctx.lineWidth   = 2.5;
        const cLen = Math.min(16, bw * 0.2, bh * 0.2);
        const corners: [number,number,number,number,number,number][] = [
          [left,        top+cLen,     left,       top,      left+cLen,   top     ],
          [left+bw-cLen,top,          left+bw,    top,      left+bw,     top+cLen],
          [left+bw,     top+bh-cLen,  left+bw,    top+bh,  left+bw-cLen,top+bh  ],
          [left+cLen,   top+bh,       left,       top+bh,  left,        top+bh-cLen],
        ];
        corners.forEach(([ax,ay,mx,my,bx,by]) => {
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(mx, my);
          ctx.lineTo(bx, by);
          ctx.stroke();
        });

        // Label
        const label = `${box.class} ${Math.round(box.confidence * 100)}%`;
        ctx.font = "bold 10px ui-sans-serif, system-ui, sans-serif";
        const tw  = ctx.measureText(label).width;
        const pad = 4;
        const lh  = 16;
        const lx  = left;
        const ly  = top - lh - 3 > 0 ? top - lh - 3 : top + 3;

        ctx.shadowColor = "rgba(0,0,0,0.55)";
        ctx.shadowBlur  = 3;
        ctx.fillStyle   = color;
        ctx.fillRect(lx, ly, tw + pad * 2, lh);
        ctx.shadowBlur  = 0;
        ctx.fillStyle   = "#fff";
        ctx.fillText(label, lx + pad, ly + 12);
      });
    };

    rafRef.current = requestAnimationFrame(tick);
  }, []);

  // ─── Frame sender ─────────────────────────────────────────────────────────

  const sendFrame = useCallback(() => {
    const video   = videoRef.current;
    const canvas  = captureRef.current;
    if (!video || !canvas) return;
    if (wsRef.current?.readyState !== WebSocket.OPEN) return;

    // Size capture canvas to a capped resolution once
    const targetW = Math.min(video.videoWidth, 640);
    const targetH = Math.round((targetW / (video.videoWidth || 1)) * video.videoHeight);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width  = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, targetW, targetH);

    canvas.toBlob(
      (blob) => {
        if (!blob || wsRef.current?.readyState !== WebSocket.OPEN) return;
        blob.arrayBuffer().then((buf) => wsRef.current?.send(buf));
      },
      "image/jpeg",
      0.65 // lower quality → smaller payload, faster inference, still accurate
    );
  }, []);

  // ─── Main effect — camera + WebSocket ─────────────────────────────────────

  useEffect(() => {
    let stream: MediaStream | undefined;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 480 } },
        });
      } catch {
        setStatus("disconnected");
        return;
      }
      if (videoRef.current) videoRef.current.srcObject = stream;

      const apiUrl  = process.env.NEXT_PUBLIC_API_URL || "";
      const wsProto = apiUrl.startsWith("https") ? "wss" : "ws";
      // Browsers can't set headers on a WebSocket: the backend reads the
      // Supabase access token from the query string instead.
      const token   = await getAccessToken();
      const wsUrl   = withToken(apiUrl.replace(/^https?/, wsProto) + `/ppe/stream/${workerId}/${zoneId}`, token);

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen  = () => setStatus("live");
      ws.onclose = () => setStatus("disconnected");
      ws.onerror = () => setStatus("disconnected");
      ws.onmessage = (ev) => {
        const data: StreamResult = JSON.parse(ev.data);
        setResult(data);
        updateTargets(data);
      };

      // Send a frame every 1 s — server throttles to MIN_FRAME_INTERVAL_S=0.5,
      // so 1 s is the effective safe minimum without wasting bandwidth.
      intervalRef.current = setInterval(sendFrame, 1000);
    })();

    startOverlay();

    return () => {
      stream?.getTracks().forEach((t) => t.stop());
      wsRef.current?.close();
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (rafRef.current)      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [workerId, zoneId, sendFrame, updateTargets, startOverlay]);

  // ─── Derived state ────────────────────────────────────────────────────────

  const missingPpe = result?.violations.filter((v) => VIOLATION_CLASSES.has(v)) ?? [];

  const requiredPpeStatus = requiredPpe.map((ppe) => {
    const ppeMap: Record<string, string> = {
      helmet: "Helmet", safety_goggles: "Goggles", goggles: "Goggles",
      gloves: "Gloves", safety_boots: "Boots", boots: "Boots",
      high_vis_vest: "Vest", vest: "Vest",
    };
    const cls      = ppeMap[ppe.toLowerCase()];
    const isDetected  = result?.detections.some((d) => d.class === cls) ?? false;
    const violKey  = `no_${cls?.toLowerCase()}`;
    const hasViol  = result?.violations.includes(violKey) ?? false;
    return { name: ppe, detected: isDetected, missing: hasViol || (!isDetected && result !== null) };
  });

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="rounded-xl overflow-hidden border border-line">
      <div className="relative aspect-video bg-black">
        {/* Video */}
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />

        {/* Canvas overlay — no DOM box divs, no per-frame resize */}
        <canvas
          ref={overlayRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ width: "100%", height: "100%" }}
        />

        {/* Hidden capture canvas */}
        <canvas ref={captureRef} className="hidden" />

        {/* Status badge */}
        <div className="absolute top-3 left-3 flex gap-2">
          {status === "connecting" && (
            <Badge variant="muted">
              <Loader2 size={11} className="animate-spin mr-1" /> Connecting
            </Badge>
          )}
          {status === "disconnected" && (
            <Badge variant="danger">
              <WifiOff size={11} className="mr-1" /> Disconnected
            </Badge>
          )}
          {status === "live" && result && (
            <Badge variant={result.compliant ? "safe" : "danger"}>
              {result.compliant
                ? <><ShieldCheck size={11} className="mr-1" /> Compliant</>
                : <><ShieldAlert  size={11} className="mr-1" /> PPE violation</>
              }
            </Badge>
          )}
        </div>

        {/* Inference time */}
        {result && (
          <div className="absolute bottom-3 right-3 text-[10px] text-muted font-display">
            {result.inference_ms}ms/frame
          </div>
        )}
      </div>

      {/* Required PPE checklist */}
      {requiredPpeStatus.length > 0 && (
        <div className="p-3 bg-canvas/50 border-t border-line">
          <div className="grid grid-cols-2 gap-2">
            {requiredPpeStatus.map((item) => (
              <div
                key={item.name}
                className={`flex items-center gap-2 px-2 py-1 rounded text-xs ${
                  item.detected
                    ? "bg-ok/20 text-ok"
                    : item.missing
                    ? "bg-danger/20 text-danger"
                    : "bg-raised text-muted"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-current opacity-60 flex-shrink-0" />
                <span className="capitalize">{item.name.replace(/_/g, " ")}</span>
                <span className="ml-auto text-[10px]">
                  {item.detected ? "✓" : item.missing ? "✗" : "?"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Violation banner */}
      {missingPpe.length > 0 && (
        <div className="p-3 bg-danger/10 border-t border-danger/20">
          <p className="text-sm text-danger font-display font-semibold">
            Missing: {missingPpe.map((v) => v.replace("no_", "")).join(", ")}
          </p>
        </div>
      )}
    </div>
  );
}
