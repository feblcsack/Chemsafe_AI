"""
PPE engine benchmark. Run from backend/:

    venv/bin/python tools/bench_ppe.py                 # synthetic frames
    venv/bin/python tools/bench_ppe.py --images DIR    # your own JPEGs (recommended)

Measures, per candidate engine, the latency of the three stages a live
frame goes through (preprocess, model, postprocess) and checks that every
candidate agrees with the full-precision ONNX model on the same input:
  - raw output: max abs difference of class scores
  - detections: share of reference boxes matched (same class, IoU >= 0.9)

Nothing here is imported by the app.
"""
import argparse
import glob
import io
import os
import statistics
import sys
import time

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)

from ppe_postprocess import postprocess  # noqa: E402

ONNX_FP32 = os.path.join(HERE, "models", "ppe-detector.onnx")
ONNX_QUANT = os.path.join(HERE, "models", "ppe-detector.quant.onnx")
OV_XML = os.path.join(HERE, "openvino_assets", "ppe.xml")


# ── preprocessing variants ──────────────────────────────────────────────────

def pre_pil(jpeg: bytes, size=640):
    """The original PIL path (kept here verbatim for the comparison)."""
    img = Image.open(io.BytesIO(jpeg)).convert("RGB")
    w, h = img.size
    scale = min(size / w, size / h)
    nw, nh = int(w * scale), int(h * scale)
    canvas = Image.new("RGB", (size, size), (114, 114, 114))
    pad_x, pad_y = (size - nw) // 2, (size - nh) // 2
    canvas.paste(img.resize((nw, nh)), (pad_x, pad_y))
    arr = np.asarray(canvas).astype(np.float32) / 255.0
    return arr.transpose(2, 0, 1)[np.newaxis, ...], scale, pad_x, pad_y


def pre_cv2(jpeg: bytes, size=640):
    try:
        from ppe_postprocess import preprocess  # new implementation, once it exists
        return preprocess(jpeg, size)
    except Exception:
        return None


# ── engines ─────────────────────────────────────────────────────────────────

def ort_runner(path, threads):
    import onnxruntime as ort
    so = ort.SessionOptions()
    so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    so.intra_op_num_threads = threads
    s = ort.InferenceSession(path, sess_options=so, providers=["CPUExecutionProvider"])
    i, o = s.get_inputs()[0].name, s.get_outputs()[0].name
    return lambda x: s.run([o], {i: x})[0]


def ov_runner(path, threads):
    import openvino as ov
    core = ov.Core()
    cfg = {"PERFORMANCE_HINT": "LATENCY", "INFERENCE_NUM_THREADS": threads}
    req = core.compile_model(core.read_model(path), "CPU", cfg).create_infer_request()

    def run(x):
        req.infer({0: x})
        return req.get_output_tensor(0).data.copy()
    return run


# ── helpers ─────────────────────────────────────────────────────────────────

def load_frames(images_dir, n):
    if images_dir:
        paths = sorted(glob.glob(os.path.join(images_dir, "*.jp*g")))[:n]
        if not paths:
            sys.exit(f"No JPEGs in {images_dir}")
        return [open(p, "rb").read() for p in paths]
    rng = np.random.default_rng(0)
    frames = []
    for _ in range(n):
        arr = rng.integers(0, 255, (480, 640, 3), dtype=np.uint8)
        buf = io.BytesIO()
        Image.fromarray(arr).save(buf, "JPEG", quality=70)
        frames.append(buf.getvalue())
    return frames


def iou(a, b):
    x1, y1 = max(a[0], b[0]), max(a[1], b[1])
    x2, y2 = min(a[2], b[2]), min(a[3], b[3])
    inter = max(0, x2 - x1) * max(0, y2 - y1)
    union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / union if union > 0 else 0.0


def matched(ref, cand):
    if not ref:
        return 1.0 if not cand else 0.0
    hits = sum(
        any(c["class"] == r["class"] and iou(c["box"], r["box"]) >= 0.9 for c in cand) for r in ref
    )
    return hits / len(ref)


def pct(xs, p):
    xs = sorted(xs)
    return xs[min(len(xs) - 1, int(round(p / 100 * (len(xs) - 1))))]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--images")
    ap.add_argument("-n", type=int, default=30)
    ap.add_argument("--threads", default="1,2,4")
    ap.add_argument("--conf", type=float, default=0.4)
    args = ap.parse_args()

    frames = load_frames(args.images, args.n)
    print(f"{len(frames)} frames ({'real' if args.images else 'synthetic noise'})\n")

    # Preprocess
    print("== preprocess (ms) ==")
    pre_results = {}
    for name, fn in (("PIL (old)", pre_pil), ("cv2 (new)", pre_cv2)):
        if fn(frames[0]) is None:
            print(f"{name:12s} n/a")
            continue
        ts = []
        for f in frames:
            t = time.perf_counter(); fn(f); ts.append((time.perf_counter() - t) * 1000)
        pre_results[name] = fn
        print(f"{name:12s} p50 {statistics.median(ts):6.1f}  p95 {pct(ts, 95):6.1f}")
    if len(pre_results) == 2:
        a, b = pre_pil(frames[0])[0], pre_cv2(frames[0])[0]
        print(f"cv2 vs PIL input mean abs diff: {np.abs(a - b).mean():.4f}")

    inputs = [pre_pil(f) for f in frames]

    candidates = []
    for t in [int(x) for x in args.threads.split(",")]:
        candidates.append((f"ORT fp32  t={t}", lambda t=t: ort_runner(ONNX_FP32, t)))
        candidates.append((f"ORT quant t={t}", lambda t=t: ort_runner(ONNX_QUANT, t)))
        if os.path.exists(OV_XML):
            candidates.append((f"OpenVINO  t={t}", lambda t=t: ov_runner(OV_XML, t)))

    ref_run = ort_runner(ONNX_FP32, 4)
    ref_out = [ref_run(x[0]) for x in inputs]
    ref_det = [postprocess(o, s, px, py, args.conf, None, 0)["detections"]
               for o, (_, s, px, py) in zip(ref_out, inputs)]

    print("\n== model (ms) and agreement with ORT fp32 ==")
    print(f"{'engine':16s} {'p50':>7s} {'p95':>7s} {'max|Δscore|':>12s} {'boxes ok':>9s}")
    post_ts = []
    for name, build in candidates:
        try:
            run = build()
        except Exception as e:  # noqa: BLE001
            print(f"{name:16s} failed: {e}")
            continue
        for x in inputs[:3]:
            run(x[0])  # warm-up
        ts, diffs, agree = [], [], []
        for (x, s, px, py), ro, rd in zip(inputs, ref_out, ref_det):
            t = time.perf_counter(); out = run(x); ts.append((time.perf_counter() - t) * 1000)
            diffs.append(float(np.abs(out[0, 4:] - ro[0, 4:]).max()))
            t = time.perf_counter()
            det = postprocess(out, s, px, py, args.conf, None, 0)["detections"]
            post_ts.append((time.perf_counter() - t) * 1000)
            agree.append(matched(rd, det))
        print(f"{name:16s} {statistics.median(ts):7.1f} {pct(ts, 95):7.1f} "
              f"{max(diffs):12.4f} {100 * statistics.mean(agree):8.0f}%")
    print(f"\npostprocess p50 {statistics.median(post_ts):.2f} ms")


if __name__ == "__main__":
    main()
