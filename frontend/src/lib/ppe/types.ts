/** Shapes returned by the backend PPE detectors (WebSocket, SSE, /detect-frame). */

export type Box = [number, number, number, number]; // x1 y1 x2 y2, in frame pixels

export interface PPEDetectionBox {
  class: string;
  confidence: number;
  box: Box;
}

export interface PPEResult {
  timestamp?: string;
  /** Debounced status on the streaming endpoints (stable; matches what is logged). */
  compliant: boolean;
  violations: string[];
  /** This frame's own violations, before debouncing. */
  raw_violations?: string[];
  detections: PPEDetectionBox[];
  inference_ms: number;
  /** Size of the frame the boxes refer to. */
  frame_w?: number;
  frame_h?: number;
}

export const PPE_CLASSES = new Set(["Helmet", "Gloves", "Vest", "Boots", "Goggles", "Mask"]);
export const VIOLATION_CLASSES = new Set(["no_helmet", "no_goggle", "no_gloves", "no_boots"]);
