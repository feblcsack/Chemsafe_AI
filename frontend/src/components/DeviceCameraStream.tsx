"use client";

/**
 * Browser device camera (laptop/phone webcam) for a monitoring station.
 *
 * Frames go to the backend over a WebSocket (/camera/station/{id}/ws) with
 * one frame in flight, so detection runs as fast as the server's model
 * allows (several fps) instead of on a fixed 2 s timer. Falls back to one
 * HTTP POST per frame (/camera/detect-frame) if the WebSocket keeps failing.
 * Boxes are drawn by the shared canvas overlay (lib/ppe/overlay.ts).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle2, Shield, Camera, Users } from "lucide-react";
import { ApiError, apiFetch, errorMessage } from "@/lib/api";
import { createPPEOverlay, type PPEOverlay } from "@/lib/ppe/overlay";
import { useDetectionSocket, useThrottledState } from "@/lib/ppe/useDetectionSocket";
import { PPE_CLASSES, type PPEResult } from "@/lib/ppe/types";

interface DeviceCameraStreamProps {
  stationId: string;
  stationName: string;
  deviceId: string;
  deviceLabel?: string;
  requiredPPE?: string[];
}

const NO_PPE: string[] = [];

export default function DeviceCameraStream({
  stationId,
  stationName,
  deviceId,
  deviceLabel,
  requiredPPE = NO_PPE,
}: DeviceCameraStreamProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<PPEOverlay | null>(null);

  // Every result goes to the overlay; React state only gets ~4 updates/s.
  const [detection, pushDetection] = useThrottledState<(PPEResult & { timestamp: string }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);

  const requiredRef = useRef(requiredPPE);
  useEffect(() => {
    requiredRef.current = requiredPPE;
  }, [requiredPPE]);

  // ─── Overlay ──────────────────────────────────────────────────────────────

  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const overlay = createPPEOverlay(canvas, {
      fallbackFrameSize: () => {
        const v = videoRef.current;
        return v?.videoWidth ? { w: Math.min(v.videoWidth, 640), h: Math.round((Math.min(v.videoWidth, 640) / v.videoWidth) * v.videoHeight) } : null;
      },
    });
    overlayRef.current = overlay;
    return () => {
      overlay.destroy();
      overlayRef.current = null;
    };
  }, []);

  const onResult = useCallback(
    (result: PPEResult) => {
      overlayRef.current?.update(result);
      pushDetection({ ...result, timestamp: result.timestamp ?? new Date().toISOString() });
    },
    [pushDetection]
  );

  // HTTP fallback, used only if the WebSocket keeps failing.
  const fallback = useCallback(
    async (frame: Blob): Promise<PPEResult> => {
      const formData = new FormData();
      formData.append("image", frame, "frame.jpg");
      formData.append("station_id", stationId);
      formData.append("required_ppe", JSON.stringify(requiredRef.current));
      const res = await apiFetch("/camera/detect-frame", { method: "POST", body: formData });
      if (!res.ok) throw new ApiError(res.status, await errorMessage(res, `Detection unavailable (${res.status})`));
      return res.json();
    },
    [stationId]
  );

  const { status, fps, error: streamError } = useDetectionSocket({
    videoRef,
    path: `/camera/station/${stationId}/ws`,
    enabled: streaming,
    onResult,
    fallback,
  });

  const error = cameraError ?? streamError;

  // ─── Camera lifecycle ─────────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;

    async function init() {
      try {
        const size = { width: { ideal: 640 }, height: { ideal: 480 } };
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: deviceId ? { deviceId: { ideal: deviceId }, ...size } : size,
          });
        } catch (err) {
          // deviceId saved for this station doesn't exist on this browser/device.
          // Fall back to the default camera instead of failing outright.
          if ((err as Error).name === "OverconstrainedError" && deviceId) {
            stream = await navigator.mediaDevices.getUserMedia({ video: size });
          } else {
            throw err;
          }
        }
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          video.onloadedmetadata = () => {
            if (cancelled) return;
            void video.play();
            setStreaming(true);
            setLoading(false);
            setCameraError(null);
          };
        }
      } catch (err) {
        if (cancelled) return;
        const e = err as Error;
        setCameraError(e.name === "NotAllowedError" ? "Camera permission denied" : `Cannot access camera: ${e.message}`);
        setLoading(false);
      }
    }

    void init();

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      overlayRef.current?.clear();
      setStreaming(false);
    };
  }, [deviceId]);

  // ─── Helpers ──────────────────────────────────────────────────────────────

  function getDetectedPPE() {
    if (!detection) return [];
    return detection.detections
      .filter((d) => PPE_CLASSES.has(d.class))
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
          aria-label={`${stationName} live camera`}
          className="w-full h-full object-cover"
          playsInline
          muted
        />

        {/* Overlay canvas — boxes drawn by lib/ppe/overlay.ts */}
        <canvas
          ref={overlayCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ width: "100%", height: "100%" }}
        />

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
              {fps > 0 ? `${fps} fps · ` : ""}{detection.inference_ms}ms · {detection.detections.length} obj
              {status === "fallback" ? " · HTTP" : ""}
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
                          : PPE_CLASSES.has(det.class)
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