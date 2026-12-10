"use client";

/**
 * Streams frames from a <video> to a backend detection WebSocket.
 *
 * Flow control is ack-based: the next frame is captured and sent only after
 * the result for the previous one arrives (one frame in flight), capped at
 * `maxFps`. Detection therefore runs as fast as the server's CPU allows, and
 * never builds a backlog. The old timers (one frame every 1-2 s, with no
 * relation to how fast the server was) are what made detection feel slow.
 *
 * - pauses while the tab is hidden
 * - reconnects with backoff and a fresh access token
 * - after repeated WebSocket failures, falls back to `fallback` (an HTTP
 *   POST per frame), keeping the same one-in-flight flow
 *
 * `onResult` is called for every result (use it for the canvas overlay).
 * React state is only updated with throttled summaries (`fps`, `status`).
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { API_URL, getAccessToken, withToken } from "@/lib/api";
import type { PPEResult } from "./types";

export type StreamStatus = "idle" | "connecting" | "live" | "fallback" | "error";

interface Options {
  videoRef: RefObject<HTMLVideoElement | null>;
  /** Backend WebSocket path, e.g. `/camera/station/{id}/ws`. Null = don't stream. */
  path: string | null;
  enabled: boolean;
  onResult: (result: PPEResult) => void;
  /** HTTP fallback used after the WebSocket fails repeatedly. */
  fallback?: (frame: Blob) => Promise<PPEResult>;
  maxFps?: number;
  maxWidth?: number;
  quality?: number;
}

const MAX_WS_FAILURES = 3;
const REPLY_TIMEOUT_MS = 6000;

export function useDetectionSocket({
  videoRef,
  path,
  enabled,
  onResult,
  fallback,
  maxFps = Number(process.env.NEXT_PUBLIC_PPE_MAX_FPS) || 10,
  maxWidth = 640,
  quality = 0.7,
}: Options) {
  const [status, setStatus] = useState<StreamStatus>("idle");
  const [fps, setFps] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Latest callbacks without restarting the stream when they change.
  const onResultRef = useRef(onResult);
  const fallbackRef = useRef(fallback);
  useEffect(() => {
    onResultRef.current = onResult;
    fallbackRef.current = fallback;
  });

  useEffect(() => {
    if (!enabled || !path || !API_URL) return;

    let disposed = false;
    let ws: WebSocket | null = null;
    let mode: "ws" | "http" = "ws";
    let busy = false;
    let failures = 0;
    let lastSend = 0;
    let pumpTimer: ReturnType<typeof setTimeout> | null = null;
    let replyTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    const canvas = document.createElement("canvas");
    const ctx2d = canvas.getContext("2d");
    const minGap = 1000 / Math.max(1, maxFps);
    const resultTimes: number[] = [];

    const fpsTimer = setInterval(() => {
      const now = performance.now();
      while (resultTimes.length && now - resultTimes[0] > 3000) resultTimes.shift();
      const next = Math.round((resultTimes.length / 3) * 10) / 10;
      setFps((prev) => (prev === next ? prev : next));
    }, 1000);

    function capture(): Promise<Blob | null> {
      const video = videoRef.current;
      if (!video || !ctx2d || video.readyState < 2 || !video.videoWidth) return Promise.resolve(null);
      const w = Math.min(video.videoWidth, maxWidth);
      const h = Math.round((w / video.videoWidth) * video.videoHeight);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx2d.drawImage(video, 0, 0, w, h);
      return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    }

    function schedule(delay = 0) {
      if (disposed || pumpTimer) return;
      pumpTimer = setTimeout(() => {
        pumpTimer = null;
        void pump();
      }, delay);
    }

    function handleResult(result: PPEResult) {
      resultTimes.push(performance.now());
      onResultRef.current(result);
    }

    function done() {
      busy = false;
      if (replyTimer) clearTimeout(replyTimer);
      replyTimer = null;
      schedule(Math.max(0, minGap - (performance.now() - lastSend)));
    }

    async function pump() {
      if (disposed || busy || document.hidden) return;
      if (mode === "ws" && ws?.readyState !== WebSocket.OPEN) return;

      busy = true; // set before any await: no second frame can start
      const frame = await capture();
      if (disposed) return;
      if (!frame) {
        busy = false;
        schedule(100); // video not ready yet
        return;
      }
      lastSend = performance.now();

      if (mode === "ws" && ws?.readyState === WebSocket.OPEN) {
        ws.send(frame);
        // A lost reply must not stall the stream forever.
        replyTimer = setTimeout(done, REPLY_TIMEOUT_MS);
        return;
      }

      const fb = fallbackRef.current;
      if (mode === "http" && fb) {
        try {
          handleResult(await fb(frame));
          setError(null);
        } catch (e) {
          setError(e instanceof Error ? e.message : "Detection unavailable");
        }
        if (!disposed) done();
        return;
      }
      busy = false;
    }

    function startFallback() {
      if (!fallbackRef.current) {
        setStatus("error");
        setError("Can't reach the detection service.");
        reconnectTimer = setTimeout(connect, 10000);
        return;
      }
      mode = "http";
      setStatus("fallback");
      schedule();
    }

    async function connect() {
      if (disposed) return;
      reconnectTimer = null;
      setStatus("connecting");
      const token = await getAccessToken(); // fresh token on every (re)connect
      if (disposed) return;
      const url = withToken(API_URL.replace(/^http/, "ws") + path, token);
      const sock = new WebSocket(url);
      ws = sock;

      sock.onopen = () => {
        failures = 0;
        mode = "ws";
        busy = false;
        setStatus("live");
        setError(null);
        schedule();
      };
      sock.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (!data.error) handleResult(data as PPEResult);
        } catch {
          /* malformed message: ignore */
        }
        done();
      };
      sock.onclose = (ev) => {
        if (disposed || ws !== sock) return;
        ws = null;
        busy = false;
        failures += 1;
        if (ev.code === 1008) setError("Not allowed to stream this camera. Sign in again.");
        if (failures >= MAX_WS_FAILURES) {
          startFallback();
          return;
        }
        setStatus("connecting");
        reconnectTimer = setTimeout(connect, Math.min(1000 * 2 ** failures, 10000));
      };
    }

    const onVisibility = () => {
      if (!document.hidden) schedule();
    };
    document.addEventListener("visibilitychange", onVisibility);
    void connect();

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      clearInterval(fpsTimer);
      if (pumpTimer) clearTimeout(pumpTimer);
      if (replyTimer) clearTimeout(replyTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
      ws = null;
    };
  }, [enabled, path, maxFps, maxWidth, quality, videoRef]);

  const active = enabled && !!path && !!API_URL;
  return { status: active ? status : ("idle" as StreamStatus), fps: active ? fps : 0, error: active ? error : null };
}

/**
 * Pushes a fast-changing value into React state at most every `ms`
 * milliseconds (trailing), so a 10 Hz stream doesn't re-render at 10 Hz.
 */
export function useThrottledState<T>(initial: T, ms = 250) {
  const [value, setValue] = useState<T>(initial);
  const pending = useRef<{ v: T } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const push = useCallback(
    (v: T) => {
      pending.current = { v };
      if (timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        if (pending.current) setValue(pending.current.v);
        pending.current = null;
      }, ms);
    },
    [ms]
  );

  return [value, push] as const;
}
