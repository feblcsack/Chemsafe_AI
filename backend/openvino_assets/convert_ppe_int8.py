"""
Convert the PPE detector to an OpenVINO INT8 IR (ppe.xml / ppe.bin), used by
ppe_engine_openvino.py when PPE_ENGINE=openvino.

IMPORTANT — read this before running:

This script needs models/ppe-detector.onnx — the ORIGINAL FULL-PRECISION
export (straight from `yolo export format=onnx`, or whatever produced it
before quantization). It will NOT work on models/ppe-detector.quant.onnx.

That file was verified (in this session) to contain ConvInteger and
DynamicQuantizeLinear nodes — this is ONNXRuntime's *dynamic* quantization
format. It is fundamentally different from the QuantizeLinear/
DequantizeLinear (QDQ) format OpenVINO's ONNX importer expects, and trying
to convert it directly crashes the OpenVINO CPU plugin at compile_model()
time (reproduced: SIGSEGV, not a Python exception you can catch). This is
not a config issue — it needs the float model as the starting point.
If you don't have ppe-detector.onnx anymore, re-export it from your
original training run/checkpoint (e.g. `yolo export model=best.pt
format=onnx` if this came from Ultralytics).

Also needs calibration images: put ~150-300 representative JPEGs (real
frames from your actual camera — different lighting, angles, with/without
PPE) into openvino_assets/calibration/. More frames = more accurate INT8
ranges, but NNCF only needs a couple hundred, not thousands.

Usage:
    pip install openvino nncf
    mkdir -p openvino_assets/calibration   # then drop your JPEGs in there
    python convert_ppe_int8.py
"""
import os
import glob
import sys

import numpy as np
from PIL import Image
import openvino as ov
import nncf

HERE = os.path.dirname(__file__)
ONNX_PATH = os.path.join(HERE, "..", "models", "ppe-detector.onnx")
CALIB_DIR = os.path.join(HERE, "calibration")
OUT_XML = os.path.join(HERE, "ppe.xml")
INPUT_SIZE = 640


def _letterbox(img: Image.Image, size: int = INPUT_SIZE):
    w, h = img.size
    scale = min(size / w, size / h)
    nw, nh = int(w * scale), int(h * scale)
    resized = img.resize((nw, nh))
    canvas = Image.new("RGB", (size, size), (114, 114, 114))
    canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2))
    return canvas


def _load_calibration_frames():
    paths = sorted(
        glob.glob(os.path.join(CALIB_DIR, "*.jpg"))
        + glob.glob(os.path.join(CALIB_DIR, "*.jpeg"))
        + glob.glob(os.path.join(CALIB_DIR, "*.png"))
    )
    if not paths:
        print(f"ERROR: no calibration images found in {CALIB_DIR}")
        print("Drop ~150-300 representative JPEGs from your actual camera in there first.")
        sys.exit(1)

    frames = []
    for p in paths:
        img = Image.open(p).convert("RGB")
        arr = np.asarray(_letterbox(img)).astype(np.float32) / 255.0
        arr = arr.transpose(2, 0, 1)[np.newaxis, ...]
        frames.append(arr)
    print(f"Loaded {len(frames)} calibration frames from {CALIB_DIR}")
    return frames


def main():
    if not os.path.exists(ONNX_PATH):
        print(f"ERROR: {ONNX_PATH} not found.")
        print("This script needs the full-precision ONNX export, not ppe-detector.quant.onnx.")
        print("See the module docstring at the top of this file.")
        sys.exit(1)

    print(f"Converting {ONNX_PATH} to OpenVINO IR...")
    ov_model = ov.convert_model(ONNX_PATH)

    frames = _load_calibration_frames()
    calib_dataset = nncf.Dataset(frames)

    print("Running NNCF INT8 post-training quantization (this can take a few minutes)...")
    quantized_model = nncf.quantize(ov_model, calib_dataset, subset_size=len(frames))

    ov.save_model(quantized_model, OUT_XML)
    print(f"Done. Wrote {OUT_XML} (+ .bin)")
    print("Set PPE_ENGINE=openvino in your Railway env vars to start using it.")


if __name__ == "__main__":
    main()
