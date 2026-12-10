"""
Shared pre/post-processing for PPE detection — used by BOTH ppe_engine.py
(ONNXRuntime) and ppe_engine_openvino.py (OpenVINO). Pulled out into its own
module on purpose: these two engines must produce numerically identical
results given the same raw model output, and duplicating this logic in two
files is exactly how that guarantee quietly rots over time (someone tweaks
NMS in one file during a bugfix, forgets the other exists). Keep model
loading/session/compiled-model specific code in the two engine files; keep
everything else here.
"""
from collections import deque

import cv2
import numpy as np

INPUT_SIZE = 640

CLASS_NAMES = [
    "Helmet", "Gloves", "Vest", "Boots", "Goggles", "none",
    "Person", "no_helmet", "no_goggle", "no_gloves", "no_boots",
]

VIOLATION_CLASSES = {"no_helmet", "no_goggle", "no_gloves", "no_boots"}

PPE_MAPPING = {
    "helmet": "Helmet",
    "safety_goggles": "Goggles",
    "goggles": "Goggles",
    "gloves": "Gloves",
    "safety_boots": "Boots",
    "boots": "Boots",
    "high_vis_vest": "Vest",
    "vest": "Vest",
}

_PAD_VALUE = (114, 114, 114)


def decode(frame) -> np.ndarray:
    """JPEG/PNG bytes -> BGR uint8 array. An ndarray (an IP-camera frame that
    never went through JPEG) is passed through untouched. Raises ValueError
    on undecodable input so callers can reject the frame."""
    if isinstance(frame, np.ndarray):
        return frame
    img = cv2.imdecode(np.frombuffer(frame, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Undecodable frame")
    return img


def letterbox_blob(img: np.ndarray, size: int = INPUT_SIZE):
    """BGR image -> (NCHW float32 RGB blob in [0,1], scale, pad_x, pad_y).

    Same geometry as the original PIL letterbox (int() sizes, centred grey
    padding), but done in OpenCV: resize, pad and the HWC->NCHW float
    conversion all run in C++ instead of PIL + numpy temporaries."""
    h, w = img.shape[:2]
    scale = min(size / w, size / h)
    nw, nh = int(w * scale), int(h * scale)
    if (nw, nh) != (w, h):
        img = cv2.resize(img, (nw, nh), interpolation=cv2.INTER_LINEAR)
    pad_x, pad_y = (size - nw) // 2, (size - nh) // 2
    img = cv2.copyMakeBorder(
        img, pad_y, size - nh - pad_y, pad_x, size - nw - pad_x,
        cv2.BORDER_CONSTANT, value=_PAD_VALUE,
    )
    blob = cv2.dnn.blobFromImage(img, scalefactor=1 / 255.0, swapRB=True)
    return blob, scale, pad_x, pad_y


def preprocess(frame, size: int = INPUT_SIZE):
    """Bytes or BGR ndarray -> (NCHW float32 array ready for the model, scale, pad_x, pad_y)."""
    return letterbox_blob(decode(frame), size)


def nms(boxes, scores, class_ids, iou_threshold: float = 0.45):
    if not boxes:
        return []
    boxes_arr = np.array(boxes)
    scores_arr = np.array(scores)
    x1, y1, x2, y2 = boxes_arr[:, 0], boxes_arr[:, 1], boxes_arr[:, 2], boxes_arr[:, 3]
    areas = (x2 - x1) * (y2 - y1)
    order = scores_arr.argsort()[::-1]
    keep = []
    while order.size > 0:
        i = order[0]
        keep.append(int(i))
        xx1 = np.maximum(x1[i], x1[order[1:]])
        yy1 = np.maximum(y1[i], y1[order[1:]])
        xx2 = np.minimum(x2[i], x2[order[1:]])
        yy2 = np.minimum(y2[i], y2[order[1:]])
        w = np.maximum(0, xx2 - xx1)
        h = np.maximum(0, yy2 - yy1)
        inter = w * h
        iou = inter / (areas[i] + areas[order[1:]] - inter + 1e-9)
        same_class = class_ids[order[1:]] == class_ids[i]
        order = order[1:][(iou < iou_threshold) | (~same_class)]
    return keep


def postprocess(raw_output: np.ndarray, scale: float, pad_x: int, pad_y: int,
                 confidence: float, required_ppe: list[str] | None, elapsed_ms: float,
                 frame_size: tuple[int, int] | None = None) -> dict:
    """
    raw_output: the model's raw output array, shape [1, 4+num_classes, anchors]
    (this is result[0] straight from either ort session.run(...)[0] or an
    OpenVINO InferRequest output — both give the same layout for this model).
    """
    preds = raw_output[0].T  # [anchors, 4+num_classes]

    cls_scores = preds[:, 4:]
    cls_ids = np.argmax(cls_scores, axis=1)
    confidences = np.max(cls_scores, axis=1)

    # Boxes come back in the coordinate space of the frame that was analysed;
    # clients need that size to place them on a video of a different size.
    size_fields = {"frame_w": frame_size[0], "frame_h": frame_size[1]} if frame_size else {}

    mask = confidences >= confidence
    if not mask.any():
        return {
            "detections": [],
            "violations": [],
            "compliant": True,
            "inference_ms": round(elapsed_ms, 1),
            **size_fields,
        }

    filtered_boxes = preds[mask, :4]
    filtered_cls_ids = cls_ids[mask]
    filtered_confidences = confidences[mask]

    cx, cy, w, h = filtered_boxes[:, 0], filtered_boxes[:, 1], filtered_boxes[:, 2], filtered_boxes[:, 3]
    x1 = (cx - w / 2 - pad_x) / scale
    y1 = (cy - h / 2 - pad_y) / scale
    x2 = (cx + w / 2 - pad_x) / scale
    y2 = (cy + h / 2 - pad_y) / scale

    boxes = np.stack([x1, y1, x2, y2], axis=1).tolist()
    class_ids = filtered_cls_ids.tolist()
    scores = filtered_confidences.tolist()

    keep = nms(boxes, scores, np.array(class_ids)) if class_ids else []

    detections = [
        {
            "class": CLASS_NAMES[class_ids[i]],
            "confidence": round(scores[i], 3),
            "box": [round(v, 1) for v in boxes[i]],
        }
        for i in keep
    ]

    # Class names in the model are singular except goggles: f"no_{expected_class.lower()}"
    # produces "no_goggles" (plural), which never matches CLASS_NAMES ("no_goggle"), so
    # goggle violations were silently dropped whenever this shared module was used
    # (i.e. the OpenVINO engine path). Map explicitly instead of relying on the
    # singular/plural convention holding for every class.
    VIOLATION_NAME_OVERRIDES = {"Goggles": "no_goggle"}

    violations = []
    if required_ppe:
        detected_classes = {d["class"] for d in detections}
        for required in required_ppe:
            expected_class = PPE_MAPPING.get(required.lower())
            if expected_class and expected_class not in detected_classes:
                violation_class = VIOLATION_NAME_OVERRIDES.get(
                    expected_class, f"no_{expected_class.lower()}"
                )
                if violation_class in CLASS_NAMES:
                    violations.append(violation_class)
                elif expected_class == "Vest":
                    # No "no_vest" class exists in this model at all — a missing
                    # vest can never be flagged until the model is retrained with
                    # that class. Not something postprocessing can fix.
                    pass
    else:
        violations = [d["class"] for d in detections if d["class"] in VIOLATION_CLASSES]

    detected_violations = [d["class"] for d in detections if d["class"] in VIOLATION_CLASSES]
    violations.extend(detected_violations)
    violations = list(set(violations))

    return {
        "detections": detections,
        "violations": violations,
        "compliant": len(violations) == 0,
        "inference_ms": round(elapsed_ms, 1),
        **size_fields,
    }


class ViolationDebouncer:
    """Only trust a violation once it shows up in a majority of the last few
    detection cycles, so one frame where the model briefly misses "Gloves"
    (motion blur, hand out of frame) doesn't flip the status - and doesn't
    write a ppe_events row.

    update() returns the debounced (compliant, violations) and whether the
    compliant/violation status changed since the previous call, which is the
    only moment a ppe_events row should be written."""

    def __init__(self, window: int = 3, min_hits: int = 2):
        self._recent: deque[frozenset] = deque(maxlen=window)
        self._min_hits = min_hits
        self.compliant: bool | None = None

    def update(self, raw_violations) -> tuple[bool, list[str], bool]:
        self._recent.append(frozenset(raw_violations))
        votes: dict[str, int] = {}
        for vset in self._recent:
            for v in vset:
                votes[v] = votes.get(v, 0) + 1
        violations = sorted(v for v, hits in votes.items() if hits >= self._min_hits)
        compliant = not violations
        changed = compliant != self.compliant
        self.compliant = compliant
        return compliant, violations, changed
