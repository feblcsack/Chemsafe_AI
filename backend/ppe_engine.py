"""
Server-side PPE detection engine.

This runs on the FastAPI backend (unlike GHS detection, which runs
client-side via onnxruntime-web). Kept as a standalone module so the
inference session is created once and reused across every frame/request,
instead of reloading the model per call — that reload cost is the single
biggest latency killer in naive real-time video pipelines.

Engine selection: set PPE_ENGINE=openvino in the environment to use the
OpenVINO-accelerated path (ppe_engine_openvino.py) instead of this
ONNXRuntime one. Both share identical pre/post-processing via
ppe_postprocess.py, so switching the env var changes ONLY which runtime
executes the model — detection results are computed the same way either
side. Requires openvino_assets/ppe.xml to exist (see
openvino_assets/convert_ppe_int8.py) — falls back to this ONNXRuntime
engine automatically if that file is missing, even if PPE_ENGINE=openvino
is set, so a misconfigured env var can't silently take PPE detection down.
"""
import onnxruntime as ort
import os
import time

from ppe_postprocess import preprocess, postprocess, INPUT_SIZE  # noqa: F401 (INPUT_SIZE re-exported)

_QUANT_PATH = os.path.join(os.path.dirname(__file__), "models", "ppe-detector.quant.onnx")
_FULL_PATH = os.path.join(os.path.dirname(__file__), "models", "ppe-detector.onnx")
# Prefer the INT8-quantized model (smaller, faster CPU inference — see
# openvino_assets/../models/README for the conversion command). Falls back
# to the full-precision model if quantization hasn't been run yet.
MODEL_PATH = _QUANT_PATH if os.path.exists(_QUANT_PATH) else _FULL_PATH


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

        arr, scale, pad_x, pad_y = preprocess(image_bytes)
        result = self.session.run([self.output_name], {self.input_name: arr})[0]

        elapsed_ms = (time.perf_counter() - t0) * 1000
        return postprocess(result, scale, pad_x, pad_y, confidence, required_ppe, elapsed_ms)


def _build_engine():
    """
    Returns the OpenVINO engine if PPE_ENGINE=openvino AND the converted
    IR file actually exists on disk; otherwise always falls back to the
    ONNXRuntime engine above. This fallback is deliberate — flipping an
    env var should never be able to take PPE detection down completely.
    """
    if os.getenv("PPE_ENGINE", "onnxruntime").lower() == "openvino":
        ov_xml = os.path.join(os.path.dirname(__file__), "openvino_assets", "ppe.xml")
        if os.path.exists(ov_xml):
            from ppe_engine_openvino import PPEEngineOpenVINO
            return PPEEngineOpenVINO(ov_xml)
        import logging
        logging.getLogger(__name__).warning(
            "PPE_ENGINE=openvino but %s not found — falling back to ONNXRuntime. "
            "Run openvino_assets/convert_ppe_int8.py first.", ov_xml
        )
    return PPEEngine()


# Created once at import time, shared across all WebSocket connections
ppe_engine = _build_engine()
