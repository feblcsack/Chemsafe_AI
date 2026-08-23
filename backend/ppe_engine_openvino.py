"""
OpenVINO-accelerated PPE detection engine.

Drop-in replacement for PPEEngine (ppe_engine.py) — same .detect() signature,
same return shape, same pre/post-processing (imported from
ppe_postprocess.py so the two engines can never numerically drift apart).
Only the model-loading and raw-inference call differ.

Requires openvino_assets/ppe.xml (+ .bin) to exist — produced by
openvino_assets/convert_ppe_int8.py. This engine is only instantiated by
ppe_engine.py's _build_engine() when that file is present, so it's safe to
import even before the conversion has been run.
"""
import time
import numpy as np

from ppe_postprocess import preprocess, postprocess


class PPEEngineOpenVINO:
    def __init__(self, model_xml_path: str):
        self._model_xml_path = model_xml_path
        self._compiled_model = None
        self._output_layer = None
        self._infer_request = None

    def _ensure_compiled(self):
        if self._compiled_model is not None:
            return
        # Imported lazily so `openvino` only needs to be installed/loaded
        # when this engine is actually selected (PPE_ENGINE=openvino).
        from openvino.runtime import Core

        core = Core()
        model = core.read_model(self._model_xml_path)
        self._compiled_model = core.compile_model(model, "CPU")
        self._output_layer = self._compiled_model.output(0)
        # Reuse one infer request across calls (like reusing the ORT
        # session) — creating a new one per frame adds avoidable overhead.
        self._infer_request = self._compiled_model.create_infer_request()

    def detect(self, image_bytes: bytes, confidence: float = 0.4, required_ppe: list[str] = None) -> dict:
        t0 = time.perf_counter()
        self._ensure_compiled()

        arr, scale, pad_x, pad_y = preprocess(image_bytes)

        self._infer_request.infer({0: arr})
        result: np.ndarray = self._infer_request.get_output_tensor(0).data

        elapsed_ms = (time.perf_counter() - t0) * 1000
        return postprocess(result, scale, pad_x, pad_y, confidence, required_ppe, elapsed_ms)
