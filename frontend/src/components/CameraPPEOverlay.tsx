"use client";

/**
 * IP-camera station view: the backend's MJPEG proxy as an <img>, with live
 * PPE boxes on a canvas overlay.
 *
 * Detections are pushed by the backend over Server-Sent Events
 * (/camera/station/{id}/events) the moment each one exists. It used to poll
 * /latest every 3 s while the video ran at up to 20 fps, so boxes lagged
 * seconds behind the picture. If SSE keeps failing, it falls back to
 * polling every second.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle2, Shield } from "lucide-react";
import { API_URL, apiFetch, getAccessToken, withToken } from "@/lib/api";
import { createPPEOverlay, type PPEOverlay } from "@/lib/ppe/overlay";
import { useThrottledState } from "@/lib/ppe/useDetectionSocket";
import { PPE_CLASSES, type PPEResult } from "@/lib/ppe/types";

type PPEDetection = PPEResult & { timestamp: string };

interface CameraPPEOverlayProps {
  stationId: string;
  stationName: string;
  cameraUrl: string;
  requiredPPE?: string[];
}

const NO_PPE: string[] = [];
const MAX_SSE_FAILURES = 3;
const POLL_MS = 1000;

export default function CameraPPEOverlay({ stationId, stationName, requiredPPE = NO_PPE }: CameraPPEOverlayProps) {
  const [detection, pushDetection] = useThrottledState<PPEDetection | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<PPEOverlay | null>(null);

  // Lower JPEG quality on slow connections. Read once at mount; this
  // component only renders client-side, after the monitoring data loads.
  const [streamQuality] = useState(() => {
    const conn =
      typeof navigator !== "undefined"
        ? (navigator as Navigator & { connection?: { effectiveType?: string } }).connection
        : undefined;
    return conn?.effectiveType === "2g" || conn?.effectiveType === "slow-2g" ? 60 : 75;
  });

  // An <img> can't send an Authorization header, so the MJPEG proxy takes
  // the session token as a query parameter. Rendered only once it's known.
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    getAccessToken().then(setToken);
  }, []);
  const proxyUrl = token
    ? withToken(`${API_URL}/camera/station/${stationId}/mjpeg?quality=${streamQuality}`, token)
    : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const overlay = createPPEOverlay(canvas, {
      fallbackFrameSize: () => {
        const img = imageRef.current;
        return img?.naturalWidth ? { w: img.naturalWidth, h: img.naturalHeight } : null;
      },
    });
    overlayRef.current = overlay;
    return () => {
      overlay.destroy();
      overlayRef.current = null;
    };
  }, []);

  const receive = useCallback(
    (data: PPEDetection) => {
      overlayRef.current?.update(data);
      pushDetection(data);
      setError(null);
      setLoading(false);
    },
    [pushDetection]
  );

  // ─── Detections: SSE, falling back to polling ─────────────────────────────

  useEffect(() => {
    let disposed = false;
    let source: EventSource | null = null;
    let failures = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    async function poll() {
      if (document.hidden) return;
      try {
        const res = await apiFetch(`/camera/station/${stationId}/latest`);
        if (disposed) return;
        if (res.ok) receive(await res.json());
        else if (res.status === 404) {
          setError("Waiting for detection data...");
          setLoading(false);
        } else {
          setError("Failed to load detection data");
          setLoading(false);
        }
      } catch {
        if (!disposed) {
          setError("Connection error");
          setLoading(false);
        }
      }
    }

    function startPolling() {
      if (pollTimer || disposed) return;
      void poll();
      pollTimer = setInterval(poll, POLL_MS);
    }

    async function connect() {
      retryTimer = null;
      const fresh = await getAccessToken(); // a new token on every reconnect
      if (disposed) return;
      const es = new EventSource(withToken(`${API_URL}/camera/station/${stationId}/events`, fresh));
      source = es;
      es.onopen = () => {
        failures = 0;
      };
      es.onmessage = (ev) => {
        try {
          receive(JSON.parse(ev.data));
        } catch {
          /* malformed event: ignore */
        }
      };
      es.onerror = () => {
        // Close and reconnect ourselves: the browser's own retry would
        // reuse the old URL, and with it a possibly expired token.
        es.close();
        if (disposed || source !== es) return;
        source = null;
        failures += 1;
        if (failures >= MAX_SSE_FAILURES) startPolling();
        else retryTimer = setTimeout(connect, 1000 * failures);
      };
    }

    void connect();
    return () => {
      disposed = true;
      source?.close();
      if (retryTimer) clearTimeout(retryTimer);
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [stationId, receive]);

  const getDetectedPPE = () => {
    if (!detection) return [];
    return detection.detections
      .filter(d => PPE_CLASSES.has(d.class))
      .map(d => d.class);
  };

  const getViolationDetails = () => {
    if (!detection || detection.violations.length === 0) return null;

    const violationMap: Record<string, string> = {
      'no_helmet': 'Helmet Missing',
      'no_gloves': 'Gloves Missing',
      'no_boots': 'Safety Boots Missing',
      'no_goggle': 'Goggles Missing'
    };

    return detection.violations.map(v => violationMap[v] || v);
  };

  return (
    <div className="space-y-3">
      {/* Camera Feed with Live Detection Overlay */}
      <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
        {/* Camera Stream via MJPEG Proxy */}
        <img
          ref={imageRef}
          src={proxyUrl ?? undefined}
          alt={`${stationName} live feed`}
          className="w-full h-full object-cover"
          onLoad={() => {
            setLoading(false);
            setError(null);
          }}
          onError={(e) => {
            console.error("Failed to load camera stream");
            setError("Camera stream unavailable");
            const target = e.target as HTMLImageElement;
            target.style.display = "none";
          }}
        />

        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full pointer-events-none" />
        
        {/* LIVE Badge */}
        <div className="absolute top-2 left-2 bg-hazard text-on-hazard text-xs px-2 py-1 rounded flex items-center gap-1">
          <div className="w-2 h-2 bg-white rounded-full animate-pulse" />
          LIVE
        </div>

        {/* PPE Detection Status Overlay */}
        {detection && (
          <div className="absolute top-2 right-2 space-y-2">
            {/* Compliance Badge */}
            <div className={`px-3 py-2 rounded-lg ${
              detection.compliant 
                ? 'bg-fg/85 text-canvas' 
                : 'bg-hazard/95 text-on-hazard'
            }`}>
              <div className="flex items-center gap-2 text-sm font-semibold">
                {detection.compliant ? (
                  <>
                    <CheckCircle2 size={16} />
                    PPE Compliant
                  </>
                ) : (
                  <>
                    <AlertTriangle size={16} />
                    PPE Violation
                  </>
                )}
              </div>
            </div>

            {/* Person Count */}
            {detection.detections.filter(d => d.class === 'Person').length > 0 && (
              <div className="bg-fg/80 text-canvas text-xs px-2 py-1 rounded ">
                👤 {detection.detections.filter(d => d.class === 'Person').length} Person(s) Detected
              </div>
            )}
          </div>
        )}

        {/* Loading/Error Overlay */}
        {loading && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <div className="text-white text-sm">
              <div className="animate-spin w-6 h-6 border-2 border-white border-t-transparent rounded-full mx-auto mb-2" />
              Starting detection...
            </div>
          </div>
        )}

        {error && !detection && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <div className="text-white text-sm text-center px-4">
              <Shield size={24} className="mx-auto mb-2 opacity-50" />
              {error}
            </div>
          </div>
        )}
      </div>

      {/* Detection Details Panel */}
      {detection && (
        <Card className="border-line">
          <CardContent className="pt-4">
            {/* Detected Objects */}
            <div className="mb-3">
              <h4 className="text-xs font-semibold text-muted mb-2">Detected Objects:</h4>
              <div className="flex flex-wrap gap-2">
                {detection.detections.length === 0 ? (
                  <span className="text-xs text-muted">No objects detected</span>
                ) : (
                  detection.detections.map((det, idx) => (
                    <Badge 
                      key={idx}
                      variant={
                        det.class === 'Person' ? 'default' :
                        PPE_CLASSES.has(det.class) ? 'safe' :
                        det.class.startsWith('no_') ? 'danger' : 'muted'
                      }
                      className="text-xs"
                    >
                      {det.class} ({Math.round(det.confidence * 100)}%)
                    </Badge>
                  ))
                )}
              </div>
            </div>

            {/* PPE Status */}
            <div className="mb-3">
              <h4 className="text-xs font-semibold text-muted mb-2">PPE Equipment:</h4>
              <div className="flex flex-wrap gap-2">
                {getDetectedPPE().length === 0 ? (
                  <span className="text-xs text-muted">No PPE detected</span>
                ) : (
                  getDetectedPPE().map((ppe, idx) => (
                    <div key={idx} className="flex items-center gap-1 text-xs bg-ok/20 text-ok px-2 py-1 rounded">
                      <CheckCircle2 size={12} aria-hidden /> {ppe}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Violations */}
            {detection.violations.length > 0 && (
              <div className="mb-3">
                <h4 className="text-xs font-semibold text-danger mb-2 flex items-center gap-1.5"><AlertTriangle size={13} aria-hidden /> Safety violations</h4>
                <div className="space-y-1">
                  {getViolationDetails()?.map((violation, idx) => (
                    <div key={idx} className="text-xs bg-danger/10 text-danger px-2 py-1 rounded">
                      {violation}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Required PPE */}
            {requiredPPE.length > 0 && (
              <div className="mb-3">
                <h4 className="text-xs font-semibold text-muted mb-2">Required PPE:</h4>
                <div className="flex flex-wrap gap-2">
                  {requiredPPE.map((ppe, idx) => (
                    <span key={idx} className="text-xs bg-raised px-2 py-1 rounded">
                      {ppe.replace(/_/g, ' ')}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Metadata */}
            <div className="flex items-center justify-between text-xs text-muted pt-2 border-t border-line">
              <span>
                Last updated: {new Date(detection.timestamp).toLocaleTimeString()}
              </span>
              <span>
                Inference: {detection.inference_ms}ms
              </span>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
