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
os.environ.pop("SUPABASE_URL", None)
os.environ.pop("SUPABASE_SERVICE_KEY", None)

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
