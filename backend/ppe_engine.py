"""
Server-side PPE detection engine.

This runs on the FastAPI backend (unlike GHS detection, which runs
client-side via onnxruntime-web). Kept as a standalone module so the
inference session is created once and reused across every frame/request,
instead of reloading the model per call — that reload cost is the single
biggest latency killer in naive real-time video pipelines.
"""
import os
import time
import logging

import onnxruntime as ort

from ppe_postprocess import preprocess, postprocess, CLASS_NAMES, VIOLATION_CLASSES

logger = logging.getLogger(__name__)

_QUANT_PATH = os.path.join(os.path.dirname(__file__), "models", "ppe-detector.quant.onnx")
_FULL_PATH = os.path.join(os.path.dirname(__file__), "models", "ppe-detector.onnx")
# Prefer the INT8-quantized model (smaller, faster CPU inference — see
# openvino_assets/../models/README for the conversion command). Falls back
# to the full-precision model if quantization hasn't been run yet.
MODEL_PATH = _QUANT_PATH if os.path.exists(_QUANT_PATH) else _FULL_PATH
INPUT_SIZE = 640


class PPEEngine:
    """Singleton-style wrapper around the ONNX Runtime session.
    Instantiate ONCE at app startup and reuse for every frame."""

    def __init__(self):
        self.session = None
        self.input_name = None
        self.output_name = None

    def _ensure_session(self):
        if self.session is not None:
            return

        so = ort.SessionOptions()
        so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        # Cap intra-op threads — on Railway's shared CPU, oversubscribing
        # threads across concurrent WebSocket connections causes contention
        # and *increases* latency rather than reducing it.
        so.intra_op_num_threads = int(os.getenv("ORT_INTRA_OP_THREADS", "2"))
        so.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL

        self.session = ort.InferenceSession(
            MODEL_PATH, sess_options=so, providers=["CPUExecutionProvider"]
        )
        self.input_name = self.session.get_inputs()[0].name
        self.output_name = self.session.get_outputs()[0].name

    def detect(self, image_bytes: bytes, confidence: float = 0.4, required_ppe: list[str] = None) -> dict:
        t0 = time.perf_counter()
        self._ensure_session()

        arr, scale, pad_x, pad_y = preprocess(image_bytes, INPUT_SIZE)
        result = self.session.run([self.output_name], {self.input_name: arr})[0]

        return postprocess(
            result, scale, pad_x, pad_y, confidence, required_ppe,
            elapsed_ms=(time.perf_counter() - t0) * 1000,
        )


# Created once at import time, shared across all WebSocket connections
ppe_engine = PPEEngine()