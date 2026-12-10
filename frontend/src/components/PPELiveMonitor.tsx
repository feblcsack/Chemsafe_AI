"use client";

/**
 * Worker-side PPE monitor (WebSocket path).
 *
 * Streams webcam frames to FastAPI /ppe/stream/{workerId}/{zoneId} with one
 * frame in flight (lib/ppe/useDetectionSocket.ts): detection runs as fast as
 * the server's model allows instead of on a fixed timer. Boxes are drawn by
 * the shared canvas overlay (lib/ppe/overlay.ts).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, ShieldAlert, WifiOff, Loader2 } from "lucide-react";
import { createPPEOverlay, type PPEOverlay } from "@/lib/ppe/overlay";
import { useDetectionSocket, useThrottledState } from "@/lib/ppe/useDetectionSocket";
import { VIOLATION_CLASSES, type PPEResult } from "@/lib/ppe/types";

interface Props {
  workerId: string;
  zoneId: string;
  requiredPpe: string[];
}

export default function PPELiveMonitor({ workerId, zoneId, requiredPpe }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<PPEOverlay | null>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraFailed, setCameraFailed] = useState(false);
  const [result, pushResult] = useThrottledState<PPEResult | null>(null);

  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const overlay = createPPEOverlay(canvas);
    overlayRef.current = overlay;
    return () => {
      overlay.destroy();
      overlayRef.current = null;
    };
  }, []);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let cancelled = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 480 } },
        });
      } catch {
        if (!cancelled) setCameraFailed(true);
        return;
      }
      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        video.onloadedmetadata = () => {
          if (!cancelled) setCameraReady(true);
        };
      }
    })();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      setCameraReady(false);
    };
  }, []);

  const onResult = useCallback(
    (data: PPEResult) => {
      overlayRef.current?.update(data);
      pushResult(data);
    },
    [pushResult]
  );

  const { status: streamStatus } = useDetectionSocket({
    videoRef,
    path: `/ppe/stream/${workerId}/${zoneId}`,
    enabled: cameraReady,
    onResult,
  });

  const status: "connecting" | "live" | "disconnected" = cameraFailed || streamStatus === "error"
    ? "disconnected"
    : streamStatus === "live"
    ? "live"
    : "connecting";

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

        {/* Canvas overlay — boxes drawn by lib/ppe/overlay.ts */}
        <canvas
          ref={overlayCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ width: "100%", height: "100%" }}
        />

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
