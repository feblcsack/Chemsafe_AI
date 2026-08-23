"""
Run this ONCE, offline, to convert the GHS model (best.onnx) into OpenVINO
IR (.xml/.bin). Output goes into this same folder and is read by
routers/openvino_infer.py.

Usage:
    pip install openvino
    python convert_model.py /path/to/best.onnx

NOTE: this previously used `from openvino.tools import mo`, which was
removed in OpenVINO >= 2023.1 (this repo pins openvino==2024.4.0 in
requirements.txt). That import raises ImportError immediately — this
script would never have run. Fixed to use the current ov.convert_model /
ov.save_model API, verified working against this repo's GHS model.
"""
import sys
import os
import openvino as ov


def main():
    if len(sys.argv) < 2:
        print("Usage: python convert_model.py /path/to/best.onnx")
        sys.exit(1)

    onnx_path = sys.argv[1]
    out_dir = os.path.dirname(__file__)
    out_path = os.path.join(out_dir, "best.xml")

    ov_model = ov.convert_model(onnx_path)
    ov.save_model(ov_model, out_path, compress_to_fp16=True)
    print(f"Converted. Output: {out_path} (+ .bin)")


if __name__ == "__main__":
    main()
