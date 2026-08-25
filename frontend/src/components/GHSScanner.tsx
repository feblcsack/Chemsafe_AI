"use client";

import { useRef, useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { detectGHS, getSession, type Detection } from "@/lib/onnx/inference";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, ScanSearch } from "lucide-react";

interface Props {
  onResult: (detections: Detection[], ocrText: string, ocrConfidence: number) => void;
}

export default function GHSScanner({ onResult }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewTimeoutRef = useRef<number | null>(null);
  const previewInFlightRef = useRef(false);
  const captureInProgressRef = useRef(false);
  const successTimeoutRef = useRef<number | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const [ready, setReady] = useState(false);
  const [modelProgress, setModelProgress] = useState<number | null>(0); // 0-100, null once loaded
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveDetections, setLiveDetections] = useState<Detection[]>([]);
  const [displayDetections, setDisplayDetections] = useState<Detection[]>([]); // Smoothed detections for rendering
  const [captureSuccess, setCaptureSuccess] = useState(false);
  const [captureStatus, setCaptureStatus] = useState<string | null>(null);
  const [videoSize, setVideoSize] = useState({ width: 1, height: 1 });

  const isMobileDevice =
    typeof navigator !== "undefined" &&
    (navigator.maxTouchPoints > 0 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
  const previewIntervalMs = isMobileDevice ? 1400 : 700;
  const captureTimeoutMs = isMobileDevice ? 45000 : 15000;
  const cameraConstraints = isMobileDevice
    ? { facingMode: "environment", width: { ideal: 960 }, height: { ideal: 540 }, frameRate: { ideal: 15, max: 24 } }
    : { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 } };

  useEffect(() => {
    let stream: MediaStream;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: cameraConstraints,
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setReady(true);
        }
      } catch {
        setError("Couldn't access the camera. Check your browser permissions.");
      }
    })();
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, []);

  // Kick off the ~12MB GHS model download in parallel with camera setup, so
  // it's ready (or close to it) by the time the user wants to scan. Without
  // this, the model silently downloads on the first preview tick with no
  // feedback — this surfaces that as a progress bar instead.
  useEffect(() => {
    let cancelled = false;
    getSession(({ loaded, total }) => {
      if (cancelled) return;
      setModelProgress(total > 0 ? Math.round((loaded / total) * 100) : null);
    })
      .then(() => {
        if (!cancelled) setModelProgress(null);
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load the detection model. Check your connection and reload.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const updateSize = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        setVideoSize({ width: video.videoWidth, height: video.videoHeight });
      }
    };

    updateSize();
    video.addEventListener("loadedmetadata", updateSize);
    video.addEventListener("resize", updateSize);

    return () => {
      video.removeEventListener("loadedmetadata", updateSize);
      video.removeEventListener("resize", updateSize);
    };
  }, [ready]);

  useEffect(() => {
    if (!ready) return;

    let cancelled = false;

    const schedulePreview = (delayMs: number) => {
      if (cancelled) return;
      previewTimeoutRef.current = window.setTimeout(async () => {
        if (
          cancelled ||
          previewInFlightRef.current ||
          captureInProgressRef.current ||
          !videoRef.current
        ) {
          schedulePreview(previewIntervalMs);
          return;
        }

        previewInFlightRef.current = true;
        try {
          const dets = await detectGHS(videoRef.current, { confidenceThreshold: 0.4 });
          if (!cancelled && !captureInProgressRef.current) {
            setLiveDetections(dets);
          }
        } catch {
          // silent — live preview is best-effort, the capture flow handles real errors
        } finally {
          previewInFlightRef.current = false;
          schedulePreview(previewIntervalMs);
        }
      }, delayMs);
    };

    schedulePreview(0);

    return () => {
      cancelled = true;
      if (previewTimeoutRef.current !== null) {
        window.clearTimeout(previewTimeoutRef.current);
        previewTimeoutRef.current = null;
      }
    };
  }, [ready]);

  // ===== SMOOTH RENDER LOOP =====
  // Interpolate from current displayDetections to new liveDetections
  useEffect(() => {
    if (!ready) return;

    const smoothingFactor = 0.3; // Higher = faster convergence, lower = smoother
    const gracePeriodFrames = 8; // Keep box visible for N frames after detection lost
    const detectionPersistence = new Map<string, number>(); // Track how long since last seen

    const renderLoop = () => {
      if (!ready) return;

      // Smooth transition: exponential moving average of box positions
      setDisplayDetections(prev => {
        const newDisplay: Detection[] = [];
        const seenKeys = new Set<string>();

        // Update existing detections or add new ones
        liveDetections.forEach(live => {
          const key = live.class;
          seenKeys.add(key);
          detectionPersistence.set(key, 0); // Reset persistence counter

          const existing = prev.find(p => p.class === key);
          if (existing) {
            // Interpolate box position
            const smoothedBox: [number, number, number, number] = [
              existing.box[0] * (1 - smoothingFactor) + live.box[0] * smoothingFactor,
              existing.box[1] * (1 - smoothingFactor) + live.box[1] * smoothingFactor,
              existing.box[2] * (1 - smoothingFactor) + live.box[2] * smoothingFactor,
              existing.box[3] * (1 - smoothingFactor) + live.box[3] * smoothingFactor,
            ];
            newDisplay.push({
              ...live,
              box: smoothedBox,
              confidence: existing.confidence * 0.7 + live.confidence * 0.3,
            });
          } else {
            // New detection, add directly
            newDisplay.push(live);
          }
        });

        // Keep detections that were recently seen (grace period)
        prev.forEach(p => {
          if (!seenKeys.has(p.class)) {
            const frames = detectionPersistence.get(p.class) || 0;
            if (frames < gracePeriodFrames) {
              detectionPersistence.set(p.class, frames + 1);
              newDisplay.push(p); // Keep showing it
            } else {
              detectionPersistence.delete(p.class); // Remove after grace period
            }
          }
        });

        return newDisplay;
      });

      animationFrameRef.current = requestAnimationFrame(renderLoop);
    };

    animationFrameRef.current = requestAnimationFrame(renderLoop);

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [ready, liveDetections]);

  const handleCapture = async () => {
    if (!videoRef.current) {
      console.warn("Cannot capture: video not ready");
      return;
    }

    console.log("Starting GHS capture...");
    setScanning(true);
    setError(null);
    captureInProgressRef.current = true;
    setCaptureSuccess(false);
    setCaptureStatus("Scanning for pictograms…");

    // Add timeout protection
    const timeoutId = setTimeout(() => {
      if (captureInProgressRef.current) {
        // Silent timeout - just reset state
        captureInProgressRef.current = false;
        setScanning(false);
        setCaptureStatus(null);
        setError("Scan timeout. Please try again.");
      }
    }, captureTimeoutMs);

    try {
      console.log("Detecting GHS symbols...");
      const detections = await detectGHS(videoRef.current, { confidenceThreshold: 0.35 });
      console.log("Detections found:", detections.length, detections);

      // No OCR step: on-device pictogram detection is what's actually
      // reliable here, and reading label text back out of the frame added
      // 1-3s of latency for text the rest of the app doesn't need to
      // function — the hazard lookup runs entirely off the GHS classes.
      setLiveDetections(detections);
      setCaptureSuccess(true);
      setCaptureStatus(
        detections.length > 0
          ? `${detections.length} pictogram${detections.length > 1 ? 's' : ''} found`
          : "Label captured successfully"
      );

      if (successTimeoutRef.current !== null) {
        window.clearTimeout(successTimeoutRef.current);
      }

      // Brief pause so the success animation actually reads before we hand
      // off — this is the only intentional delay left in the flow.
      await new Promise<void>((resolve) => {
        successTimeoutRef.current = window.setTimeout(resolve, 550);
      });

      void Promise.resolve(onResult(detections, "", 0)).catch((err) => {
        console.error("Scan result handler failed:", err);
      });
      console.log("Capture completed successfully");
    } catch (err) {
      console.error("Detection failed:", err);
      setError(err instanceof Error ? err.message : "Detection failed. Try again with better lighting.");
    } finally {
      clearTimeout(timeoutId);
      if (successTimeoutRef.current !== null) {
        window.clearTimeout(successTimeoutRef.current);
        successTimeoutRef.current = null;
      }
      setCaptureSuccess(false);
      setCaptureStatus(null);
      captureInProgressRef.current = false;
      setScanning(false);
      console.log("Capture cleanup complete");
    }
  };

  return (
    <div className="relative w-full max-w-md mx-auto">
      {/* margin note above the viewfinder */}
      <p className="font-hand text-[#B8481E] text-sm mb-2 ml-1 -rotate-1">
        {ready ? "center the label in frame" : "waking up the camera…"}
      </p>

      <motion.div
        animate={
          captureSuccess
            ? { scale: 1.01 }
            : { scale: 1 }
        }
        transition={{ type: "spring", stiffness: 220, damping: 20 }}
        className="relative rounded-sm overflow-hidden border-[3px] border-dashed border-[#1C1A16]/70 bg-[#1C1A16] aspect-[3/4]"
      >
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />

        {/* corner marks, hand-drawn viewfinder feel */}
        <ScannerCorners />

        {displayDetections.map((d, i) => (
          <motion.div
            key={`${d.class}-${i}`}
            layout
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.16 }}
            className="absolute border-2 border-[#B8481E] rounded-sm bg-[#B8481E]/10"
            style={{
              left: `${(d.box[0] / videoSize.width) * 100}%`,
              top: `${(d.box[1] / videoSize.height) * 100}%`,
              width: `${((d.box[2] - d.box[0]) / videoSize.width) * 100}%`,
              height: `${((d.box[3] - d.box[1]) / videoSize.height) * 100}%`,
            }}
          >
            <motion.span
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute -top-6 left-0 bg-[#F7F4EC] text-[#1C1A16] text-[10px] px-1.5 py-0.5 rounded-sm font-hand font-bold tracking-tight border border-[#1C1A16]/40"
            >
              {d.class.replace("GHS_Symbol_", "")} · {Math.round(d.confidence * 100)}%
            </motion.span>
          </motion.div>
        ))}

        <AnimatePresence>
          {captureSuccess && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="absolute inset-0 flex items-center justify-center bg-[#1C1A16]/70 backdrop-blur-[2px]"
            >
              <motion.div
                initial={{ scale: 0.72 }}
                animate={{ scale: [0.72, 1.02, 1] }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className="relative text-center px-5"
              >
                {/* radiating rings behind the checkmark, ink-on-paper style
                    rather than a generic confetti burst */}
                <div className="relative mx-auto mb-4 h-16 w-16">
                  {[0, 1].map((ring) => (
                    <motion.span
                      key={ring}
                      initial={{ scale: 0.9, opacity: 0.5 }}
                      animate={{ scale: 1.9, opacity: 0 }}
                      transition={{
                        duration: 1.1,
                        delay: ring * 0.28,
                        ease: "easeOut",
                        repeat: Infinity,
                        repeatDelay: 0.3,
                      }}
                      className="absolute inset-0 rounded-full border-2 border-[#7CB98E]"
                    />
                  ))}
                  <motion.div
                    initial={{ rotate: -20 }}
                    animate={{ rotate: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.05 }}
                    className="relative flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-[#F7F4EC]/60 bg-[#3D6B4F]/20"
                  >
                    <CheckCircle2 className="text-[#7CB98E]" size={28} />
                  </motion.div>
                </div>
                <p className="font-display text-base font-bold text-[#F7F4EC]">Pictogram detected</p>
                <p className="mt-1 text-sm text-[#F7F4EC]/70 font-hand">{captureStatus}</p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {!ready && !error && (
          <div className="absolute inset-0 flex items-center justify-center text-[#F7F4EC]/80 text-sm gap-2">
            <Loader2 className="animate-spin" size={16} /> Starting camera...
          </div>
        )}
      </motion.div>

      <canvas ref={canvasRef} className="hidden" />

      {error && (
        <p className="text-[#B8481E] text-sm mt-2 font-hand">{error}</p>
      )}

      {modelProgress !== null && !error && (
        <div className="mt-3">
          <p className="text-[#1C1A16]/70 text-xs font-hand mb-1">
            Downloading detection model{modelProgress > 0 ? ` · ${modelProgress}%` : "…"}
          </p>
          <div className="h-1.5 w-full rounded-full bg-[#1C1A16]/10 overflow-hidden">
            <motion.div
              className="h-full bg-[#B8481E]"
              animate={{ width: `${Math.max(modelProgress, 4)}%` }}
              transition={{ ease: "easeOut" }}
            />
          </div>
        </div>
      )}

      <button
        onClick={handleCapture}
        disabled={!ready || scanning || modelProgress !== null}
        className="w-full mt-4 inline-flex items-center justify-center gap-2 rounded-md bg-[#1C1A16] text-[#F7F4EC] px-6 py-3.5 font-medium text-sm hover:bg-[#3A362E] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {scanning ? (
          <>
            <Loader2 className="animate-spin" size={16} /> {captureStatus || "Analyzing..."}
          </>
        ) : modelProgress !== null ? (
          <>
            <Loader2 className="animate-spin" size={16} /> Loading model...
          </>
        ) : (
          <>
            <ScanSearch size={16} /> Scan product
          </>
        )}
      </button>
    </div>
  );
}

/** Hand-drawn corner brackets for the viewfinder, drawn as SVG ink strokes. */
function ScannerCorners() {
  const stroke = "#F7F4EC";
  return (
    <svg
      className="pointer-events-none absolute inset-3 w-[calc(100%-1.5rem)] h-[calc(100%-1.5rem)] opacity-70"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <path d="M2 16 V4 C2 2.5 3 2 4 2 H16" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path d="M84 2 H96 C97.5 2 98 3 98 4 V16" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path d="M98 84 V96 C98 97.5 97 98 96 98 H84" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <path d="M16 98 H4 C2.5 98 2 97 2 96 V84" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}