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
import numpy as np
from PIL import Image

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


def letterbox(img: Image.Image, size: int = INPUT_SIZE):
    w, h = img.size
    scale = min(size / w, size / h)
    nw, nh = int(w * scale), int(h * scale)
    resized = img.resize((nw, nh))
    canvas = Image.new("RGB", (size, size), (114, 114, 114))
    pad_x, pad_y = (size - nw) // 2, (size - nh) // 2
    canvas.paste(resized, (pad_x, pad_y))
    return canvas, scale, pad_x, pad_y


def preprocess(image_bytes: bytes, size: int = INPUT_SIZE):
    """Bytes -> (NCHW float32 array ready for the model, scale, pad_x, pad_y)."""
    img = Image.open(__import__("io").BytesIO(image_bytes)).convert("RGB")
    letterboxed, scale, pad_x, pad_y = letterbox(img, size)
    arr = np.asarray(letterboxed).astype(np.float32) / 255.0
    arr = arr.transpose(2, 0, 1)[np.newaxis, ...]
    return arr, scale, pad_x, pad_y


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
                 confidence: float, required_ppe: list[str] | None, elapsed_ms: float) -> dict:
    """
    raw_output: the model's raw output array, shape [1, 4+num_classes, anchors]
    (this is result[0] straight from either ort session.run(...)[0] or an
    OpenVINO InferRequest output — both give the same layout for this model).
    """
    preds = raw_output[0].T  # [anchors, 4+num_classes]

    cls_scores = preds[:, 4:]
    cls_ids = np.argmax(cls_scores, axis=1)
    confidences = np.max(cls_scores, axis=1)

    mask = confidences >= confidence
    if not mask.any():
        return {
            "detections": [],
            "violations": [],
            "compliant": True,
            "inference_ms": round(elapsed_ms, 1),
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
    }
