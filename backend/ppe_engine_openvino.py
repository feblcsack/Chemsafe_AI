"""
OpenVINO backend for the PPE engine (selected by ppe_engine._build_backend()
when PPE_ENGINE is auto or openvino and openvino_assets/ppe.xml exists).

Only model loading and the raw inference call live here; pre/post-processing
is shared with the ONNX Runtime backend (ppe_postprocess.py), so the two can
never numerically drift apart.

Tuning (env):
  OV_NUM_THREADS   CPU threads for one inference (default: OpenVINO decides)
  OV_CACHE_DIR     compiled-model cache, makes restarts faster
                   (default: openvino_assets/.cache; set to "" to disable)
"""
import os
import threading

import numpy as np

_DEFAULT_CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "openvino_assets", ".cache")


class OpenVINOBackend:
    name = "openvino"

    def __init__(self, model_xml_path: str):
        # Imported lazily so the app still boots where openvino isn't installed.
        import openvino as ov

        core = ov.Core()
        cache_dir = os.getenv("OV_CACHE_DIR", _DEFAULT_CACHE)
        if cache_dir:
            try:
                os.makedirs(cache_dir, exist_ok=True)
                core.set_property({"CACHE_DIR": cache_dir})
            except Exception:
                pass  # read-only filesystem: compile without a cache

        config = {"PERFORMANCE_HINT": "LATENCY"}
        threads = os.getenv("OV_NUM_THREADS")
        if threads:
            config["INFERENCE_NUM_THREADS"] = int(threads)

        self._compiled = core.compile_model(core.read_model(model_xml_path), "CPU", config)
        # An InferRequest is not thread-safe: one per inference thread.
        self._local = threading.local()
        self.describe = f"openvino ({os.path.basename(model_xml_path)}, {config})"

    def infer(self, blob: np.ndarray) -> np.ndarray:
        req = getattr(self._local, "req", None)
        if req is None:
            req = self._local.req = self._compiled.create_infer_request()
        req.infer({0: blob})
        # Copy: the output tensor's memory is reused by the next infer().
        return req.get_output_tensor(0).data.copy()
