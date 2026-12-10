"""
Server-side PPE detection engine.

This runs on the FastAPI backend (unlike GHS detection, which runs
client-side via onnxruntime-web). The model is loaded once and reused across
every frame/request.

Backend selection (env PPE_ENGINE):
  auto      OpenVINO when it is installed and openvino_assets/ppe.xml exists,
            otherwise ONNX Runtime. Default.
  openvino  OpenVINO IR (openvino_assets/ppe.xml).
  onnx      ONNX Runtime.

ONNX Runtime uses the full-precision models/ppe-detector.onnx by default.
models/ppe-detector.quant.onnx is ORT *dynamic* quantization (ConvInteger):
smaller on disk but slower on CPU for a conv net, so it is only used when
PPE_ONNX_MODEL=quant. Run tools/bench_ppe.py to compare on a given machine.

Concurrency: every inference goes through one small dedicated thread pool
(PPE_INFER_WORKERS, default 1). Several cameras/streams therefore queue for
the CPU instead of oversubscribing it, which on a shared Railway CPU made
every stream slower. Callers drop stale frames themselves (keep-latest), so
this queue never grows beyond one frame per stream.
"""
import asyncio
import logging
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor

import numpy as np

from ppe_postprocess import INPUT_SIZE, decode, letterbox_blob, postprocess

logger = logging.getLogger(__name__)

_HERE = os.path.dirname(os.path.abspath(__file__))
ONNX_FP32_PATH = os.path.join(_HERE, "models", "ppe-detector.onnx")
ONNX_QUANT_PATH = os.path.join(_HERE, "models", "ppe-detector.quant.onnx")
OPENVINO_XML_PATH = os.path.join(_HERE, "openvino_assets", "ppe.xml")

INFER_WORKERS = max(1, int(os.getenv("PPE_INFER_WORKERS", "1")))


class OrtBackend:
    name = "onnxruntime"

    def __init__(self, model_path: str):
        import onnxruntime as ort

        so = ort.SessionOptions()
        so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        so.intra_op_num_threads = int(os.getenv("ORT_INTRA_OP_THREADS", "2"))
        so.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
        self.session = ort.InferenceSession(model_path, sess_options=so, providers=["CPUExecutionProvider"])
        self.input_name = self.session.get_inputs()[0].name
        self.output_name = self.session.get_outputs()[0].name
        self.model_path = model_path

    def infer(self, blob: np.ndarray) -> np.ndarray:
        # InferenceSession.run is thread-safe.
        return self.session.run([self.output_name], {self.input_name: blob})[0]


def _onnx_model_path() -> str:
    if os.getenv("PPE_ONNX_MODEL", "fp32").lower() == "quant" and os.path.exists(ONNX_QUANT_PATH):
        return ONNX_QUANT_PATH
    return ONNX_FP32_PATH if os.path.exists(ONNX_FP32_PATH) else ONNX_QUANT_PATH


def _build_backend():
    choice = os.getenv("PPE_ENGINE", "auto").lower()
    if choice in ("auto", "openvino") and os.path.exists(OPENVINO_XML_PATH):
        try:
            from ppe_engine_openvino import OpenVINOBackend

            return OpenVINOBackend(OPENVINO_XML_PATH)
        except Exception as e:  # openvino missing or the IR fails to compile
            if choice == "openvino":
                raise
            logger.warning("OpenVINO unavailable (%s); falling back to ONNX Runtime", e)
    return OrtBackend(_onnx_model_path())


class PPEEngine:
    """Lazily builds the backend once (thread-safe) and runs one frame
    through preprocess -> model -> postprocess."""

    def __init__(self):
        self._backend = None
        self._lock = threading.Lock()

    @property
    def backend(self):
        if self._backend is None:
            with self._lock:
                if self._backend is None:
                    t0 = time.perf_counter()
                    self._backend = _build_backend()
                    logger.info(
                        "PPE engine ready: %s (%.0f ms)",
                        getattr(self._backend, "describe", self._backend.name),
                        (time.perf_counter() - t0) * 1000,
                    )
        return self._backend

    @property
    def name(self) -> str | None:
        return self._backend.name if self._backend else None

    def detect(self, frame, confidence: float = 0.4, required_ppe: list[str] | None = None) -> dict:
        """frame: JPEG bytes or a BGR ndarray (IP camera)."""
        backend = self.backend
        t0 = time.perf_counter()
        img = decode(frame)
        blob, scale, pad_x, pad_y = letterbox_blob(img, INPUT_SIZE)
        raw = backend.infer(blob)
        h, w = img.shape[:2]
        return postprocess(
            raw, scale, pad_x, pad_y, confidence, required_ppe,
            elapsed_ms=(time.perf_counter() - t0) * 1000,
            frame_size=(w, h),
        )

    def warmup(self) -> None:
        """Build the backend and run one dummy frame, so the first real
        frame doesn't pay model load + first-run graph compilation."""
        self.detect(np.full((480, 640, 3), 114, np.uint8))


# Created once at import time, shared across all streams.
ppe_engine = PPEEngine()

_executor = ThreadPoolExecutor(max_workers=INFER_WORKERS, thread_name_prefix="ppe-infer")


async def detect_async(frame, confidence: float = 0.4, required_ppe: list[str] | None = None) -> dict:
    """Run detection on the dedicated inference pool without blocking the event loop."""
    loop = asyncio.get_running_loop()
    return await loop.run_in_executor(_executor, ppe_engine.detect, frame, confidence, required_ppe)


async def warmup_async() -> None:
    try:
        await asyncio.get_running_loop().run_in_executor(_executor, ppe_engine.warmup)
    except Exception as e:  # never block startup on this
        logger.error("PPE engine warm-up failed: %s", e)
