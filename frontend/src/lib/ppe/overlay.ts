/**
 * Canvas overlay for live PPE detections, shared by every camera view.
 *
 * - Boxes are matched to the previous result by class + IoU, so a moving
 *   person keeps the same box (it glides) instead of a new one popping in.
 *   The old grid key (`box / 50`) gave a new identity, and a jump, every
 *   time an object crossed a 25-50 px cell.
 * - Motion is time-based (exponential ease), so it looks the same at 30,
 *   60 or 120 Hz and whatever rate results arrive at.
 * - The canvas backing store follows a ResizeObserver: no layout reads in
 *   the animation loop.
 * - The animation loop only runs while something is moving or fading, so a
 *   static scene costs nothing between results.
 */
import type { Box, PPEDetectionBox, PPEResult } from "./types";

interface Track {
  cls: string;
  confidence: number;
  current: Box;
  target: Box;
  opacity: number;
  missed: number;
}

export interface PPEOverlayOptions {
  /** Size of the frame the boxes refer to, when a result doesn't carry frame_w/h. */
  fallbackFrameSize?: () => { w: number; h: number } | null;
}

export interface PPEOverlay {
  update(result: PPEResult): void;
  clear(): void;
  destroy(): void;
}

const MATCH_IOU = 0.3;
const MAX_MISSED = 1; // a box survives one frame where the model misses it
const EASE_MS = 90; // time constant of the glide toward the newest box
const FADE_MS = 160;

function iou(a: Box, b: Box): number {
  const x1 = Math.max(a[0], b[0]);
  const y1 = Math.max(a[1], b[1]);
  const x2 = Math.min(a[2], b[2]);
  const y2 = Math.min(a[3], b[3]);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter;
  return union > 0 ? inter / union : 0;
}

function readToken(name: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

export function createPPEOverlay(canvas: HTMLCanvasElement, options: PPEOverlayOptions = {}): PPEOverlay {
  const ctx = canvas.getContext("2d");
  // The three theme colours: paper boxes for PPE/people, rust for violations,
  // ink text on paper labels.
  const PAPER = readToken("--color-canvas", "#faf8f5");
  const INK = readToken("--color-ok", "#1c1917");
  const RUST = readToken("--color-danger", "#b54d17");

  let tracks: Track[] = [];
  let frame = { w: 1, h: 1 };
  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let raf: number | null = null;
  let lastTick = 0;
  let destroyed = false;

  const ro = new ResizeObserver((entries) => {
    const rect = entries[0]?.contentRect;
    if (!rect) return;
    cssW = rect.width;
    cssH = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    draw(); // resizing clears the canvas
  });
  ro.observe(canvas);

  function kick() {
    if (raf === null && !destroyed) {
      lastTick = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  function tick(now: number) {
    raf = null;
    const dt = Math.min(now - lastTick, 100);
    lastTick = now;
    const k = 1 - Math.exp(-dt / EASE_MS);
    const fade = dt / FADE_MS;
    let moving = false;

    for (const t of tracks) {
      for (let i = 0; i < 4; i++) {
        const d = t.target[i] - t.current[i];
        if (Math.abs(d) > 0.5) {
          t.current[i] += d * k;
          moving = true;
        } else {
          t.current[i] = t.target[i];
        }
      }
      const goal = t.missed > MAX_MISSED ? 0 : 1;
      if (t.opacity !== goal) {
        t.opacity = goal > t.opacity ? Math.min(1, t.opacity + fade) : Math.max(0, t.opacity - fade);
        moving = true;
      }
    }
    tracks = tracks.filter((t) => t.opacity > 0 || t.missed <= MAX_MISSED);
    draw();
    if (moving) kick();
  }

  function draw() {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    if (!tracks.length || !cssW || !cssH) return;

    // object-cover geometry of the video/img underneath
    const scale = Math.max(cssW / frame.w, cssH / frame.h);
    const offX = (cssW - frame.w * scale) / 2;
    const offY = (cssH - frame.h * scale) / 2;
    ctx.font = "600 11px ui-sans-serif, system-ui, sans-serif";
    ctx.lineWidth = 2.5;

    for (const t of tracks) {
      if (t.opacity <= 0) continue;
      const [x1, y1, x2, y2] = t.current;
      const left = offX + x1 * scale;
      const top = offY + y1 * scale;
      const bw = (x2 - x1) * scale;
      const bh = (y2 - y1) * scale;
      const violation = t.cls.startsWith("no_");
      const color = violation ? RUST : PAPER;

      ctx.globalAlpha = t.opacity;
      ctx.strokeStyle = color;
      const c = Math.min(18, bw * 0.2, bh * 0.2);
      ctx.beginPath();
      ctx.moveTo(left, top + c); ctx.lineTo(left, top); ctx.lineTo(left + c, top);
      ctx.moveTo(left + bw - c, top); ctx.lineTo(left + bw, top); ctx.lineTo(left + bw, top + c);
      ctx.moveTo(left + bw, top + bh - c); ctx.lineTo(left + bw, top + bh); ctx.lineTo(left + bw - c, top + bh);
      ctx.moveTo(left + c, top + bh); ctx.lineTo(left, top + bh); ctx.lineTo(left, top + bh - c);
      ctx.stroke();

      const label = `${t.cls.replace(/_/g, " ")} ${Math.round(t.confidence * 100)}%`;
      const tw = ctx.measureText(label).width;
      const lh = 17;
      const ly = top - lh - 3 > 0 ? top - lh - 3 : top + 3;
      ctx.fillStyle = color;
      ctx.fillRect(left, ly, tw + 10, lh);
      ctx.fillStyle = violation ? PAPER : INK;
      ctx.fillText(label, left + 5, ly + 12.5);
    }
    ctx.globalAlpha = 1;
  }

  function update(result: PPEResult) {
    if (result.frame_w && result.frame_h) {
      frame = { w: result.frame_w, h: result.frame_h };
    } else {
      const fb = options.fallbackFrameSize?.();
      if (fb && fb.w && fb.h) frame = fb;
    }

    const unmatched = new Set(tracks);
    const next: Track[] = [];
    // Highest-confidence detections claim their track first.
    const dets: PPEDetectionBox[] = [...result.detections].sort((a, b) => b.confidence - a.confidence);
    for (const det of dets) {
      let best: Track | null = null;
      let bestIou = MATCH_IOU;
      for (const t of unmatched) {
        if (t.cls !== det.class) continue;
        const score = iou(t.target, det.box);
        if (score > bestIou) {
          best = t;
          bestIou = score;
        }
      }
      if (best) {
        unmatched.delete(best);
        best.target = [...det.box] as Box;
        best.confidence = det.confidence;
        best.missed = 0;
        next.push(best);
      } else {
        next.push({ cls: det.class, confidence: det.confidence, current: [...det.box] as Box, target: [...det.box] as Box, opacity: 0, missed: 0 });
      }
    }
    for (const t of unmatched) {
      t.missed += 1;
      if (t.missed <= MAX_MISSED + 1) next.push(t); // keep while it fades out
    }
    tracks = next;
    kick();
  }

  return {
    update,
    clear() {
      tracks = [];
      draw();
    },
    destroy() {
      destroyed = true;
      ro.disconnect();
      if (raf !== null) cancelAnimationFrame(raf);
    },
  };
}
