"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle2, Shield, Camera, Users } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface PPEDetection {
  timestamp: string;
  compliant: boolean;
  violations: string[];
  detections: Array<{
    class: string;
    confidence: number;
    box: number[];
  }>;
  inference_ms: number;
}

/**
 * Per-detection smoothed position (lerped toward target each RAF tick).
 * We key detections by class + coarse grid position so boxes track the same
 * object across frames rather than jumping to new positions.
 */
interface SmoothedBox {
  current: number[];
  target: number[];
  class: string;
  confidence: number;
}

interface DeviceCameraStreamProps {
  stationId: string;
  stationName: string;
  deviceId: string;
  deviceLabel?: string;
  requiredPPE?: string[];
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

// Separate canvas for overlay so we never resize the capture canvas in the
// animation loop (resizing a canvas clears it AND flushes the 2D context —
// doing it at 60 fps is the root cause of the jitter).
export default function DeviceCameraStream({
  stationId,
  stationName,
  deviceId,
  deviceLabel,
  requiredPPE = [],
}: DeviceCameraStreamProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  // captureCanvas is hidden, sized once to video resolution, used only for toBlob()
  const captureCanvasRef = useRef<HTMLCanvasElement>(null);
  // overlayCanvas is the visible layer; resized via CSS, NOT via canvas.width/height in RAF
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);

  const [detection, setDetection] = useState<PPEDetection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const inFlightRef = useRef(false); // skip frame if previous request still pending
  const detectionRef = useRef<PPEDetection | null>(null); // stable ref for rAF closure
  const smoothedBoxesRef = useRef<Map<string, SmoothedBox>>(new Map());
  const sentFrameSizeRef = useRef({ w: 1, h: 1 }); // actual size of the frame sent to /detect-frame

  // Keep ref in sync with state so the animation loop always reads latest
  useEffect(() => {
    detectionRef.current = detection;
  }, [detection]);

  // ─── Camera start/stop ────────────────────────────────────────────────────

  const stopCameraStream = useCallback(() => {
    if (frameIntervalRef.current !== null) {
      clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStreaming(false);
  }, []);

  const startFrameCapture = useCallback(() => {
    /**
     * Send a frame every FRAME_INTERVAL_MS.
     * Key perf improvements vs the old version:
     *  1. in-flight guard — never queue a second upload while one is running
     *  2. lower resolution (640×480 instead of 1280×720) → smaller JPEG, faster inference
     *  3. capture canvas is sized once on first frame, not every tick
     *  4. JPEG quality 0.6 (was 0.7) — unnoticeable for PPE detection, meaningful bandwidth drop
     */
    const FRAME_INTERVAL_MS = 2000; // 0.5 fps — matches backend MIN_FRAME_INTERVAL_S=0.5
                                    // but gives the Railway CPU breathing room between uploads

    frameIntervalRef.current = window.setInterval(async () => {
      const video = videoRef.current;
      const canvas = captureCanvasRef.current;
      if (!video || !canvas || !streaming) return;
      if (inFlightRef.current) return; // previous request still in flight — skip

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Size capture canvas once to capped resolution (640×360 keeps aspect ratio)
      const targetW = Math.min(video.videoWidth, 640);
      const targetH = Math.round((targetW / video.videoWidth) * video.videoHeight);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      // Remember the exact frame size sent to the model, so the overlay can
      // scale boxes against the space they were detected in, not the native
      // webcam resolution (those two only match by coincidence).
      sentFrameSizeRef.current = { w: targetW, h: targetH };

      ctx.drawImage(video, 0, 0, targetW, targetH);

      canvas.toBlob(
        async (blob) => {
          if (!blob) return;
          inFlightRef.current = true;
          try {
            const formData = new FormData();
            formData.append("image", blob, "frame.jpg");
            formData.append("station_id", stationId);
            formData.append("required_ppe", JSON.stringify(requiredPPE));

            // Authenticated: the backend checks the station belongs to the caller's org.
            const res = await apiFetch("/camera/detect-frame", { method: "POST", body: formData });

            if (res.ok) {
              const data: PPEDetection = await res.json();
              setDetection(data);
              setError(null);
              updateSmoothedBoxTargets(data);
            } else {
              setError(
                res.status === 401 ? "Session expired. Sign in again." :
                res.status === 404 ? "Station not found for your organization." :
                `Detection unavailable (${res.status})`
              );
            }
          } catch {
            setError("Can't reach the detection service.");
          } finally {
            inFlightRef.current = false;
          }
        },
        "image/jpeg",
        0.6 // lower quality = faster upload + inference, still accurate for PPE
      );
    }, FRAME_INTERVAL_MS);
  }, [stationId, requiredPPE, streaming]);

  // ─── Smoothed bounding boxes ──────────────────────────────────────────────

  function updateSmoothedBoxTargets(data: PPEDetection) {
    const next = new Map<string, SmoothedBox>();
    data.detections.forEach((det) => {
      // Coarse grid key so the same object gets the same key across frames
      const key = `${det.class}-${Math.round(det.box[0] / 50)}-${Math.round(det.box[1] / 50)}`;
      const existing = smoothedBoxesRef.current.get(key);
      next.set(key, {
        current: existing ? existing.current : det.box,
        target: det.box,
        class: det.class,
        confidence: det.confidence,
      });
    });
    smoothedBoxesRef.current = next;
  }

  // ─── Animation loop ───────────────────────────────────────────────────────

  const startAnimation = useCallback(() => {
    if (animationFrameRef.current !== null) return;

    // Pre-compute DPR once — never changes during a session
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let lastOverlayW = 0;
    let lastOverlayH = 0;

    const tick = () => {
      animationFrameRef.current = requestAnimationFrame(tick);

      const canvas = overlayCanvasRef.current;
      const video = videoRef.current;
      if (!canvas || !video) return;

      const rect = canvas.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w === 0 || h === 0) return;

      // Only resize the canvas backing store when the CSS size actually changes.
      // This is the core fix: previously canvas.width/height were set every frame,
      // clearing the context and causing the visible flash / jitter.
      if (w !== lastOverlayW || h !== lastOverlayH) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        lastOverlayW = w;
        lastOverlayH = h;
      }

      const ctx = canvas.getContext("2d", { alpha: true });
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      if (!detectionRef.current || smoothedBoxesRef.current.size === 0) return;

      // Interpolate each box 25% toward target per frame (~60fps → reaches within 2px in ~12 frames)
      const LERP = 0.25;
      smoothedBoxesRef.current.forEach((box) => {
        const [cx1, cy1, cx2, cy2] = box.current;
        const [tx1, ty1, tx2, ty2] = box.target;
        const dx = Math.max(Math.abs(cx1 - tx1), Math.abs(cy1 - ty1), Math.abs(cx2 - tx2), Math.abs(cy2 - ty2));
        box.current = dx > 1
          ? [lerp(cx1, tx1, LERP), lerp(cy1, ty1, LERP), lerp(cx2, tx2, LERP), lerp(cy2, ty2, LERP)]
          : box.target;
      });

      // Map detection-space coords → displayed canvas coords (object-cover geometry).
      // Boxes come back in the coordinate space of the frame we actually uploaded
      // (capped at 640px wide), NOT the camera's native resolution — those differ
      // on virtually every real webcam (e.g. 1280×720), which is what caused boxes
      // to render shrunk into the corner.
      const vw = sentFrameSizeRef.current.w || video.videoWidth || 1;
      const vh = sentFrameSizeRef.current.h || video.videoHeight || 1;
      const scale = Math.max(w / vw, h / vh);
      const offsetX = (w - vw * scale) / 2;
      const offsetY = (h - vh * scale) / 2;

      smoothedBoxesRef.current.forEach((box) => {
        const [x1, y1, x2, y2] = box.current;
        const left   = offsetX + x1 * scale;
        const top    = offsetY + y1 * scale;
        const bw     = (x2 - x1) * scale;
        const bh     = (y2 - y1) * scale;

        const isMissing = box.class.startsWith("no_");
        const isPPE     = ["Helmet", "Gloves", "Vest", "Boots", "Goggles", "Mask"].includes(box.class);
        const isPerson  = box.class === "Person";
        const color = isMissing ? "#e2783f" : isPPE ? "#faf8f5" : isPerson ? "#faf8f5" : "#e2783f";

        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;

        // Corner-accent style bounding box
        const cLen = Math.min(18, bw * 0.15, bh * 0.15);
        const corners: [number, number, number, number, number, number][] = [
          [left,        top + cLen, left,       top,      left + cLen, top     ],
          [left+bw-cLen, top,       left + bw,  top,      left+bw,     top+cLen],
          [left+bw,     top+bh-cLen,left+bw,    top+bh,  left+bw-cLen,top+bh  ],
          [left+cLen,   top+bh,     left,       top+bh,  left,        top+bh-cLen],
        ];
        corners.forEach(([ax, ay, mx, my, bx, by]) => {
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(mx, my);
          ctx.lineTo(bx, by);
          ctx.stroke();
        });

        // Label
        const label = `${box.class} ${Math.round(box.confidence * 100)}%`;
        ctx.font = "bold 11px system-ui, sans-serif";
        const tw = ctx.measureText(label).width;
        const pad = 5;
        const lh = 18;
        const lx = left;
        const ly = top - lh - 3 > 0 ? top - lh - 3 : top + 3;

        ctx.shadowColor = "rgba(0,0,0,0.6)";
        ctx.shadowBlur = 3;
        ctx.fillStyle = color;
        ctx.fillRect(lx, ly, tw + pad * 2, lh);
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#fff";
        ctx.fillText(label, lx + pad, ly + 13);
      });
    };

    animationFrameRef.current = requestAnimationFrame(tick);
  }, []);

  // ─── Lifecycle ────────────────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const constraints: MediaStreamConstraints = {
          video: deviceId
            ? { deviceId: { ideal: deviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
            : { width: { ideal: 640 }, height: { ideal: 480 } },
        };
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
        } catch (err: any) {
          // deviceId saved for this station doesn't exist on this browser/device.
          // Fall back to the default camera instead of failing outright.
          if (err.name === "OverconstrainedError" && deviceId) {
            stream = await navigator.mediaDevices.getUserMedia({
              video: { width: { ideal: 640 }, height: { ideal: 480 } },
            });
          } else {
            throw err;
          }
        }
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            if (cancelled) return;
            videoRef.current?.play();
            setStreaming(true);
            setLoading(false);
            setError(null);
          };
        }
      } catch (err: any) {
        if (cancelled) return;
        setError(
          err.name === "NotAllowedError"
            ? "Camera permission denied"
            : `Cannot access camera: ${err.message}`
        );
        setLoading(false);
      }
    }

    init();
    startAnimation();

    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [deviceId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Start frame capture once streaming is true
  useEffect(() => {
    if (streaming) startFrameCapture();
  }, [streaming, startFrameCapture]);

  // ─── Helpers ──────────────────────────────────────────────────────────────

  function getDetectedPPE() {
    if (!detection) return [];
    return detection.detections
      .filter((d) => ["Helmet", "Gloves", "Vest", "Boots", "Goggles", "Mask"].includes(d.class))
      .map((d) => d.class);
  }

  function getViolationDetails() {
    if (!detection || detection.violations.length === 0) return null;
    return detection.violations.map((v) => {
      const name = v.replace(/^no_/, "").replace(/_/g, " ");
      return `Missing: ${name}`;
    });
  }

  const personCount = detection?.detections.filter((d) => d.class === "Person").length ?? 0;

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-3">
      <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
        {/* Live video */}
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          playsInline
          muted
        />

        {/* Overlay canvas — sized via CSS, backing store only resized when CSS size changes */}
        <canvas
          ref={overlayCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ width: "100%", height: "100%" }}
        />

        {/* Hidden capture canvas — sized once to video resolution */}
        <canvas ref={captureCanvasRef} className="hidden" />

        {/* LIVE badge */}
        {streaming && (
          <div className="absolute top-2 left-2 bg-danger text-white text-xs font-bold px-2 py-1 rounded flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
            LIVE
          </div>
        )}

        {/* Camera info chip */}
        <div className="absolute top-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded font-mono">
          <span className="inline-flex items-center gap-1">
            <Camera size={11} />
            {deviceLabel || "Device Camera"}
          </span>
          {detection && (
            <div className="text-[10px] opacity-75 mt-0.5">
              {detection.inference_ms}ms · {detection.detections.length} obj
            </div>
          )}
        </div>

        {/* PPE status chip */}
        {detection && (
          <div className="absolute bottom-2 right-2 flex flex-col items-end gap-1.5">
            <div
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 ${
                detection.compliant ? "bg-ok/90 text-black" : "bg-danger/90 text-white"
              }`}
            >
              {detection.compliant ? (
                <><CheckCircle2 size={14} /> PPE compliant</>
              ) : (
                <><AlertTriangle size={14} /> PPE violation</>
              )}
            </div>
            {personCount > 0 && (
              <div className="bg-black/70 text-white text-[10px] px-2 py-1 rounded flex items-center gap-1">
                <Users size={11} /> {personCount} person{personCount > 1 ? "s" : ""}
              </div>
            )}
          </div>
        )}

        {/* Loading overlay */}
        {loading && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
            <div className="text-white text-sm text-center">
              <div className="animate-spin w-6 h-6 border-2 border-white border-t-transparent rounded-full mx-auto mb-2" />
              Starting camera…
            </div>
          </div>
        )}

        {/* Error overlay — stream running but detection failing */}
        {error && streaming && (
          <div className="absolute bottom-2 left-2 bg-danger/90 text-white text-xs px-3 py-2 rounded max-w-xs flex items-start gap-1.5">
            <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        {/* Error overlay — stream failed entirely */}
        {error && !streaming && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
            <div className="text-white text-sm text-center px-4">
              <Shield size={22} className="mx-auto mb-2 opacity-50" />
              {error}
            </div>
          </div>
        )}
      </div>

      {/* Detection details panel */}
      {detection && (
        <Card>
          <CardContent className="pt-4">
            <div className="mb-3">
              <h4 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Detected objects</h4>
              <div className="flex flex-wrap gap-2">
                {detection.detections.length === 0 ? (
                  <span className="text-xs text-muted">No objects detected</span>
                ) : (
                  detection.detections.map((det, idx) => (
                    <Badge
                      key={idx}
                      variant={
                        det.class === "Person"
                          ? "default"
                          : ["Helmet", "Gloves", "Vest", "Boots", "Goggles", "Mask"].includes(det.class)
                          ? "safe"
                          : det.class.startsWith("no_")
                          ? "danger"
                          : "muted"
                      }
                      className="text-xs"
                    >
                      {det.class} ({Math.round(det.confidence * 100)}%)
                    </Badge>
                  ))
                )}
              </div>
            </div>

            <div className="mb-3">
              <h4 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">PPE equipped</h4>
              <div className="flex flex-wrap gap-2">
                {getDetectedPPE().length === 0 ? (
                  <span className="text-xs text-muted">No PPE detected</span>
                ) : (
                  getDetectedPPE().map((ppe, idx) => (
                    <div key={idx} className="flex items-center gap-1 text-xs bg-ok/15 text-ok px-2 py-1 rounded">
                      <CheckCircle2 size={11} /> {ppe}
                    </div>
                  ))
                )}
              </div>
            </div>

            {detection.violations.length > 0 && (
              <div className="mb-3">
                <h4 className="text-xs font-semibold text-danger uppercase tracking-wide mb-2 flex items-center gap-1">
                  <AlertTriangle size={12} /> Violations
                </h4>
                <div className="space-y-1">
                  {getViolationDetails()?.map((v, idx) => (
                    <div key={idx} className="text-xs bg-danger/15 text-danger px-2 py-1 rounded">
                      {v}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {requiredPPE.length > 0 && (
              <div className="mb-3">
                <h4 className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Required PPE</h4>
                <div className="flex flex-wrap gap-2">
                  {requiredPPE.map((ppe, idx) => (
                    <span key={idx} className="text-xs bg-raised px-2 py-1 rounded capitalize">
                      {ppe.replace(/_/g, " ")}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-xs text-muted pt-2 border-t border-line">
              <span>Updated: {new Date(detection.timestamp).toLocaleTimeString()}</span>
              <span>Inference: {detection.inference_ms}ms</span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}