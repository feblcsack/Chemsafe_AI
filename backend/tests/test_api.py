"""
Backend smoke tests. Run from backend/:  python -m pytest -q

They run without Supabase credentials: protected routes must reject
anonymous callers before touching the database, and the PPE engine is
exercised against the real ONNX model on a synthetic frame.
"""
import io
import os
import sys

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# Set to empty rather than removed: main.py fills missing keys from
# backend/.env, which would point the tests at the real database.
os.environ["SUPABASE_URL"] = ""
os.environ["SUPABASE_SERVICE_KEY"] = ""

import main  # noqa: E402
from auth import AuthedUser, require_admin, require_user  # noqa: E402
from routers import camera_monitor  # noqa: E402

client = TestClient(main.app)


def _jpeg(w=320, h=240) -> bytes:
    buf = io.BytesIO()
    Image.fromarray(np.full((h, w, 3), 127, np.uint8)).save(buf, "JPEG")
    return buf.getvalue()


def test_health():
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


@pytest.mark.parametrize(
    "method,path",
    [
        ("post", "/zones"),
        ("get", "/zones/abc"),
        ("get", "/zones/org/org-1"),
        ("get", "/admin/analytics/org/org-1"),
        ("post", "/scans/workplace"),
        ("post", "/camera/start-monitoring"),
        ("post", "/camera/stop-monitoring"),
        ("post", "/camera/restart-station/s1"),
        ("get", "/camera/monitoring-status"),
        ("get", "/camera/station/s1/latest"),
        ("post", "/alerts"),
    ],
)
def test_protected_routes_reject_anonymous(method, path):
    r = client.post(path, json={}) if method == "post" else client.get(path)
    # 401 = no token; 503 = auth backend not configured (no Supabase in CI).
    # Either way the request never reaches the handler.
    assert r.status_code in (401, 422, 503), (path, r.status_code)
    assert r.status_code != 200


def test_mjpeg_requires_token():
    r = client.get("/camera/station/s1/mjpeg")
    assert r.status_code in (401, 503)


def test_household_scan_stays_public():
    r = client.post("/scans/household", json={"hazard_detected": ["GHS_Symbol_FLAME"]})
    assert r.status_code == 200


def test_pubchem_static_lookup_is_public():
    r = client.post("/pubchem/lookup", json={"ghs_classes": ["GHS_Symbol_FLAME"]})
    assert r.status_code == 200
    body = r.json()
    assert body["source"] == "static_only"
    assert body["hazards"][0]["label"] == "Flammable"


@pytest.fixture
def as_admin():
    admin = AuthedUser(id="u1", email=None, role="admin", org_id="org-1")
    main.app.dependency_overrides[require_admin] = lambda: admin
    main.app.dependency_overrides[require_user] = lambda: admin
    yield admin
    main.app.dependency_overrides.clear()


def test_worker_cannot_use_admin_routes():
    worker = AuthedUser(id="w1", email=None, role="worker", org_id="org-1")
    main.app.dependency_overrides[require_user] = lambda: worker
    try:
        # require_admin is not overridden: it re-verifies the header itself.
        assert client.post("/camera/start-monitoring").status_code in (401, 503)
    finally:
        main.app.dependency_overrides.clear()


def test_org_scoping(as_admin):
    assert client.get("/zones/org/another-org").status_code == 403
    assert client.get("/admin/analytics/org/another-org").status_code == 403


def test_monitoring_status_only_shows_own_org(as_admin):
    camera_monitor._active_monitors["mine"] = {
        "station_name": "A", "started_at": "t", "org_id": "org-1", "last_detection": None,
    }
    camera_monitor._active_monitors["theirs"] = {
        "station_name": "B", "started_at": "t", "org_id": "org-2", "last_detection": None,
    }
    try:
        body = client.get("/camera/monitoring-status").json()
        assert list(body["monitors"]) == ["mine"]
        assert client.get("/camera/station/theirs/latest").status_code == 404
    finally:
        camera_monitor._active_monitors.clear()


def test_detect_frame_runs_real_model(as_admin):
    r = client.post(
        "/camera/detect-frame",
        files={"image": ("f.jpg", _jpeg(), "image/jpeg")},
        data={"station_id": "s1", "required_ppe": '["helmet"]'},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert set(body) >= {"compliant", "violations", "detections", "inference_ms"}
    # A flat grey frame has no person in it. postprocess() treats an empty
    # scene as compliant (no one present = no one violating) - existing
    # model behaviour, asserted here so a change to it is noticed.
    assert body["detections"] == [] and body["compliant"] is True


def test_detect_frame_rejects_bad_input(as_admin):
    bad_json = client.post(
        "/camera/detect-frame",
        files={"image": ("f.jpg", _jpeg(), "image/jpeg")},
        data={"station_id": "s1", "required_ppe": "not json"},
    )
    assert bad_json.status_code == 400
    not_image = client.post(
        "/camera/detect-frame",
        files={"image": ("f.jpg", b"nope", "image/jpeg")},
        data={"station_id": "s1"},
    )
    assert not_image.status_code == 422


# ── Performance pipeline ────────────────────────────────────────────────────

def test_cv2_preprocess_matches_original_pil_path():
    """The OpenCV letterbox must feed the model the same tensor as the old
    PIL implementation (geometry identical; resampling may differ slightly)."""
    from ppe_postprocess import preprocess

    rng = np.random.default_rng(1)
    buf = io.BytesIO()
    Image.fromarray(rng.integers(0, 255, (480, 853, 3), dtype=np.uint8)).save(buf, "JPEG")
    jpeg = buf.getvalue()

    img = Image.open(io.BytesIO(jpeg)).convert("RGB")
    scale = min(640 / 853, 640 / 480)
    nw, nh = int(853 * scale), int(480 * scale)
    canvas = Image.new("RGB", (640, 640), (114, 114, 114))
    pad_x, pad_y = (640 - nw) // 2, (640 - nh) // 2
    canvas.paste(img.resize((nw, nh)), (pad_x, pad_y))
    ref = (np.asarray(canvas).astype(np.float32) / 255.0).transpose(2, 0, 1)[None]

    arr, s, px, py = preprocess(jpeg)
    assert arr.shape == (1, 3, 640, 640) and arr.dtype == np.float32
    assert (s, px, py) == (scale, pad_x, pad_y)
    assert np.abs(arr - ref).mean() < 0.02  # same picture, same channel order


def test_preprocess_rejects_garbage():
    from ppe_postprocess import preprocess

    with pytest.raises(ValueError):
        preprocess(b"not an image")


def test_violation_debouncer_needs_majority_and_reports_transitions():
    from ppe_postprocess import ViolationDebouncer

    d = ViolationDebouncer(window=3, min_hits=2)
    assert d.update([]) == (True, [], True)               # first status is a change
    assert d.update(["no_helmet"]) == (True, [], False)   # one blip is ignored
    assert d.update(["no_helmet"]) == (False, ["no_helmet"], True)
    assert d.update(["no_helmet"])[2] is False            # steady state: no new row
    d.update([])
    assert d.update([]) == (True, [], True)


def test_engine_selection(monkeypatch):
    import ppe_engine

    monkeypatch.setenv("PPE_ENGINE", "onnx")
    monkeypatch.delenv("PPE_ONNX_MODEL", raising=False)
    backend = ppe_engine._build_backend()
    assert backend.name == "onnxruntime" and backend.model_path == ppe_engine.ONNX_FP32_PATH

    monkeypatch.setenv("PPE_ONNX_MODEL", "quant")
    assert ppe_engine._build_backend().model_path == ppe_engine.ONNX_QUANT_PATH

    monkeypatch.setenv("PPE_ENGINE", "auto")
    assert ppe_engine._build_backend().name in ("openvino", "onnxruntime")


def test_detect_returns_frame_size_for_ndarray_and_bytes():
    from ppe_engine import ppe_engine

    by_array = ppe_engine.detect(np.full((240, 320, 3), 127, np.uint8))
    by_bytes = ppe_engine.detect(_jpeg(320, 240))
    for r in (by_array, by_bytes):
        assert (r["frame_w"], r["frame_h"]) == (320, 240)


def test_detect_frame_logs_only_on_transition(as_admin, monkeypatch):
    station = {"id": "s9", "zone_id": "z1", "org_id": "org-1", "required_ppe": []}
    monkeypatch.setattr(camera_monitor, "supabase", object())
    monkeypatch.setattr(camera_monitor, "_station_with_org", lambda _id: station)
    logged = []
    monkeypatch.setattr(camera_monitor, "_log_ppe_events", lambda *a: logged.append(a))
    camera_monitor._frame_debouncers.pop("s9", None)

    for _ in range(4):
        r = client.post(
            "/camera/detect-frame",
            files={"image": ("f.jpg", _jpeg(), "image/jpeg")},
            data={"station_id": "s9"},
        )
        assert r.status_code == 200, r.text
    assert len(logged) == 1  # the first status only, not one row per frame


def test_station_ws_requires_token():
    from starlette.websockets import WebSocketDisconnect

    with pytest.raises(WebSocketDisconnect) as exc:
        with client.websocket_connect("/camera/station/s1/ws") as ws:
            ws.receive_json()
    assert exc.value.code == 1008


def test_station_ws_rejects_other_org(monkeypatch):
    from starlette.websockets import WebSocketDisconnect

    async def fake_user(_token):
        return AuthedUser(id="u1", email=None, role="admin", org_id="org-1")

    monkeypatch.setattr(camera_monitor, "user_from_token", fake_user)
    monkeypatch.setattr(camera_monitor, "supabase", object())
    monkeypatch.setattr(camera_monitor, "_station_with_org", lambda _id: {"org_id": "org-2"})
    with pytest.raises(WebSocketDisconnect) as exc:
        with client.websocket_connect("/camera/station/s1/ws?token=t") as ws:
            ws.receive_json()
    assert exc.value.code == 1008


def test_station_ws_streams_results(monkeypatch):
    async def fake_user(_token):
        return AuthedUser(id="u1", email=None, role="admin", org_id="org-1")

    monkeypatch.setattr(camera_monitor, "user_from_token", fake_user)
    with client.websocket_connect("/camera/station/s1/ws?token=t") as ws:
        ws.send_bytes(_jpeg())
        body = ws.receive_json()
        assert {"compliant", "detections", "inference_ms", "frame_w", "frame_h"} <= set(body)
        ws.send_bytes(b"garbage")
        assert ws.receive_json() == {"error": "undecodable_frame"}


def test_sse_requires_token():
    r = client.get("/camera/station/s1/events")
    assert r.status_code in (401, 503)


# ── Camera bridge (private-network cameras behind a cloud backend) ──────────

@pytest.mark.parametrize(
    "url,private",
    [
        ("rtsp://admin:pw@192.168.1.64:554/Streaming/Channels/101", True),
        ("http://10.0.0.5/video.mjpg", True),
        ("http://172.20.1.9:8080/video", True),
        ("http://ipcam.local/stream", True),
        ("http://localhost:8080/video", True),
        ("http://camera/stream", True),
        ("https://abc.ngrok-free.app/video", False),
        ("rtsp://8.8.8.8/live", False),
        ("not a url", False),
    ],
)
def test_private_camera_detection(url, private):
    assert camera_monitor.is_private_camera_url(url) is private


def test_needs_bridge_modes(monkeypatch):
    lan = "rtsp://192.168.1.64/live"
    monkeypatch.setattr(camera_monitor, "CAMERA_RELAY_MODE", "auto")
    monkeypatch.setattr(camera_monitor, "_IN_CLOUD", False)
    assert camera_monitor.needs_bridge(lan) is False          # local dev reads it directly
    monkeypatch.setattr(camera_monitor, "_IN_CLOUD", True)
    assert camera_monitor.needs_bridge(lan) is True           # Railway cannot reach the LAN
    assert camera_monitor.needs_bridge("https://cam.example.com/v") is False
    monkeypatch.setattr(camera_monitor, "CAMERA_RELAY_MODE", "never")
    assert camera_monitor.needs_bridge(lan) is False


def test_bridge_endpoints_require_key(monkeypatch):
    from starlette.websockets import WebSocketDisconnect

    monkeypatch.setattr(camera_monitor, "CAMERA_BRIDGE_KEY", "secret")
    assert client.get("/camera/bridge/stations").status_code == 401
    assert client.get("/camera/bridge/stations", headers={"X-Bridge-Key": "wrong"}).status_code == 401
    with pytest.raises(WebSocketDisconnect) as exc:
        with client.websocket_connect("/camera/bridge/s1/ws", headers={"X-Bridge-Key": "wrong"}) as ws:
            ws.receive_json()
    assert exc.value.code == 1008

    monkeypatch.setattr(camera_monitor, "CAMERA_BRIDGE_KEY", "")  # unset = bridge disabled
    assert client.get("/camera/bridge/stations", headers={"X-Bridge-Key": ""}).status_code == 401


def test_bridge_frames_drive_the_monitor(monkeypatch, as_admin):
    """A LAN camera in the cloud: the monitor waits for the bridge, then runs
    detection on pushed frames and reports them like a direct camera."""
    import time as _time

    monkeypatch.setattr(camera_monitor, "CAMERA_BRIDGE_KEY", "secret")
    monkeypatch.setattr(camera_monitor, "CAMERA_RELAY_MODE", "always")
    camera_monitor._bridges.pop("lan1", None)
    station = {"id": "lan1", "camera_url": "rtsp://192.168.1.64/live", "zone_id": "z1"}

    async def start():
        camera_monitor._start_monitor(station, "org-1")

    with TestClient(main.app) as c:
        c.portal.call(start)
        try:
            status = c.get("/camera/monitoring-status").json()["monitors"]["lan1"]
            assert status["source"] == "waiting_for_bridge" and status["camera_connected"] is False

            with c.websocket_connect("/camera/bridge/lan1/ws", headers={"X-Bridge-Key": "secret"}) as ws:
                deadline = _time.monotonic() + 30
                while True:
                    ws.send_bytes(_jpeg())
                    assert ws.receive_json() == {"active": True}
                    status = c.get("/camera/monitoring-status").json()["monitors"]["lan1"]
                    if status["last_detection"] or _time.monotonic() > deadline:
                        break
                    _time.sleep(0.1)
                assert status["source"] == "bridge" and status["camera_connected"] is True
                assert status["last_detection"]["frame_w"] == 320
                r = c.get("/camera/station/lan1/latest")
                assert r.status_code == 200
        finally:
            c.portal.call(camera_monitor.stop_all_monitors)
            camera_monitor._bridges.pop("lan1", None)
