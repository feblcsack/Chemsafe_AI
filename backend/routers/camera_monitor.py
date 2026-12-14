"""
IP Camera PPE Monitoring Service

Continuously pulls frames from monitoring station cameras, runs PPE
detection, and logs compliance events. Every control endpoint is scoped to
the caller's organization: an admin can only start, stop, restart or view
the stations whose zone belongs to their org.

Pipeline per IP camera (three independent stages, so none waits on another):
  1. reader thread   - reads the camera continuously and keeps only the
                       newest frame (no stale-frame backlog, no RTSP lag)
  2. detection loop  - runs the model on the newest frame (raw array, no
                       JPEG round-trip) and debounces violations
  3. viewers         - MJPEG (/mjpeg) gets a lazily encoded, downscaled JPEG;
                       detections are pushed over SSE (/events)
Before, reading and inference shared one loop: while the model ran
(~250 ms) no frame was read, which is what froze the MJPEG video.

Browser device cameras stream frames over a WebSocket (/station/{id}/ws)
instead of one HTTP POST per frame; /detect-frame stays as a fallback.

Cameras on a private network (192.168.x.x, 10.x, *.local, ...) cannot be
reached from a cloud deployment. For those, a camera bridge
(camera-bridge/camera_bridge.py) runs on a machine inside the camera's
network, reads the camera there and pushes JPEG frames to
/bridge/{id}/ws. The pushed frames take the place of the reader thread, so
detection, MJPEG, SSE and monitoring-status work exactly as for a camera
the backend reads itself.
"""
import asyncio
import hmac
import ipaddress
import json
import logging
import os
import threading
import time
from datetime import datetime
from typing import Dict, List, Optional
from urllib.parse import urlparse

import cv2
import numpy as np
from fastapi import (APIRouter, Depends, File, Form, Header,
                     HTTPException, Query, UploadFile, WebSocket)
from fastapi.responses import StreamingResponse

from auth import AuthedUser, require_admin, require_user, user_from_token
from db import require_db, supabase
from ppe_engine import detect_async
from ppe_postprocess import ViolationDebouncer
from ws_frames import iter_latest_frames

router = APIRouter()
logger = logging.getLogger(__name__)

# station_id -> monitor info dict. The running task holds a reference to its
# own dict and stops as soon as the registry no longer points at it, so a
# restart can never leave two loops running for one station.
_active_monitors: Dict[str, dict] = {}

# Minimum seconds between two model runs on one IP camera (0 = as fast as
# the engine allows). All cameras share one inference pool, so this caps how
# much of the CPU a single camera can take.
COMPLIANCE_CHECK_INTERVAL_S = float(os.getenv("COMPLIANCE_CHECK_INTERVAL_S", "0.2"))
JPEG_ENCODE_QUALITY = int(os.getenv("JPEG_ENCODE_QUALITY", "75"))
MJPEG_MAX_WIDTH = int(os.getenv("MJPEG_MAX_WIDTH", "960"))
MJPEG_MAX_FPS = float(os.getenv("MJPEG_MAX_FPS", "15"))
DETECTION_CONFIDENCE = 0.4
MAX_FRAME_BYTES = int(os.getenv("MAX_FRAME_BYTES", str(5 * 1024 * 1024)))

VIOLATION_DEBOUNCE_WINDOW = 3
VIOLATION_DEBOUNCE_MIN_HITS = 2

_STATION_CACHE_TTL_S = 60.0
_station_cache: Dict[str, tuple[float, dict]] = {}

# /detect-frame: per-station debounced status, so a ppe_events row is written
# only when a station flips compliant <-> violation, not for every frame.
_frame_debouncers: Dict[str, ViolationDebouncer] = {}

# Fire-and-forget DB writes: keep a reference so they aren't garbage-collected.
_background: set[asyncio.Task] = set()


# ── Camera bridge config ─────────────────────────────────────────────────────
# Shared secret the bridge sends as X-Bridge-Key. Empty = bridge disabled.
CAMERA_BRIDGE_KEY = os.getenv("CAMERA_BRIDGE_KEY", "")
# Optional: restrict the bridge key to one organization's stations.
CAMERA_BRIDGE_ORG_ID = os.getenv("CAMERA_BRIDGE_ORG_ID", "")
# auto   = in the cloud (Railway), private-network cameras wait for a bridge;
#          locally the backend reads them directly
# always = every IP camera waits for a bridge
# never  = the backend always reads cameras itself
CAMERA_RELAY_MODE = os.getenv("CAMERA_RELAY_MODE", "auto").lower()
_IN_CLOUD = bool(os.getenv("RAILWAY_ENVIRONMENT"))

# station_id -> frames pushed by a bridge. Lives as long as the backend, so
# a bridge may connect before or after monitoring starts.
_bridges: Dict[str, "BridgeFrameSource"] = {}


def is_private_camera_url(url: str) -> bool:
    """True when the camera's host is only reachable inside a local network."""
    try:
        host = urlparse(url).hostname or ""
    except ValueError:
        return False
    if not host:
        return False
    if host == "localhost" or host.endswith((".local", ".lan", ".home", ".internal")) or "." not in host:
        return True
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        return False  # a public DNS name
    return ip.is_private or ip.is_loopback or ip.is_link_local


def needs_bridge(url: str) -> bool:
    if CAMERA_RELAY_MODE == "always":
        return True
    if CAMERA_RELAY_MODE == "never":
        return False
    return _IN_CLOUD and is_private_camera_url(url)


class BridgeFrameSource:
    """Newest JPEG pushed by a camera bridge. Offers the same latest()/jpeg()/
    connected interface as CameraStreamReader, so the monitor loop and the
    MJPEG proxy use it unchanged. latest() returns JPEG bytes, which the PPE
    engine decodes like any uploaded frame."""

    STALE_AFTER_S = 5.0

    def __init__(self):
        self._lock = threading.Lock()
        self._jpeg: Optional[bytes] = None
        self._seq = 0
        self._received_at = 0.0
        self.clients = 0

    def push(self, data: bytes) -> None:
        with self._lock:
            self._jpeg = data
            self._seq += 1
            self._received_at = time.monotonic()

    @property
    def connected(self) -> bool:
        return self._jpeg is not None and time.monotonic() - self._received_at < self.STALE_AFTER_S

    def latest(self) -> tuple[int, Optional[bytes]]:
        with self._lock:
            return self._seq, self._jpeg

    def jpeg(self, quality: int) -> tuple[int, Optional[bytes]]:
        # The bridge already sends a downscaled JPEG: pass it through.
        return self.latest()


def _new_debouncer() -> ViolationDebouncer:
    return ViolationDebouncer(VIOLATION_DEBOUNCE_WINDOW, VIOLATION_DEBOUNCE_MIN_HITS)


def _spawn(coro) -> None:
    task = asyncio.create_task(coro)
    _background.add(task)
    task.add_done_callback(_background.discard)


class CameraStreamReader:
    """Reads an IP camera (MJPEG/RTSP/HTTP) on its own daemon thread and keeps
    only the newest frame. cv2 reads block at the camera's frame rate, so
    reading continuously also drains the driver buffer: consumers always get
    a current frame, however slow they are."""

    _OPEN_TIMEOUT_MS = 8000
    _READ_TIMEOUT_MS = 8000

    def __init__(self, camera_url: str):
        self.camera_url = camera_url
        self._cond = threading.Condition()
        self._frame: Optional[np.ndarray] = None
        self._seq = 0
        self._stop = threading.Event()
        self._thread = threading.Thread(target=self._run, name="camera-reader", daemon=True)
        self._jpeg_cache: tuple[int, int, bytes] | None = None  # (seq, quality, data)
        self._jpeg_lock = threading.Lock()
        self.connected = False

    def start(self) -> None:
        self._thread.start()

    def stop(self, timeout: float = 3.0) -> None:
        """Blocking: call via asyncio.to_thread."""
        self._stop.set()
        if self._thread.is_alive():
            self._thread.join(timeout)

    def _open(self) -> Optional[cv2.VideoCapture]:
        try:
            cap = cv2.VideoCapture(
                self.camera_url, cv2.CAP_ANY,
                [cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, self._OPEN_TIMEOUT_MS,
                 cv2.CAP_PROP_READ_TIMEOUT_MSEC, self._READ_TIMEOUT_MS],
            )
            if not cap.isOpened():
                cap.release()
                return None
            cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)  # ignored by backends without it
            return cap
        except Exception as e:
            logger.error("Error connecting to camera: %s", e)
            return None

    def _run(self) -> None:
        cap = None
        backoff = 1.0
        try:
            while not self._stop.is_set():
                if cap is None:
                    cap = self._open()
                    self.connected = cap is not None
                    if cap is None:
                        logger.warning("Camera unreachable, retrying in %.0fs", backoff)
                        self._stop.wait(backoff)
                        backoff = min(backoff * 2, 15.0)
                        continue
                    backoff = 1.0
                ok, frame = cap.read()
                if not ok or frame is None:
                    cap.release()
                    cap = None
                    self.connected = False
                    self._stop.wait(0.5)
                    continue
                with self._cond:
                    self._frame = frame
                    self._seq += 1
                    self._cond.notify_all()
        finally:
            if cap is not None:
                cap.release()
            self.connected = False

    def latest(self) -> tuple[int, Optional[np.ndarray]]:
        with self._cond:
            return self._seq, self._frame

    def jpeg(self, quality: int) -> tuple[int, Optional[bytes]]:
        """Newest frame as a JPEG, downscaled to MJPEG_MAX_WIDTH. Encoded only
        on demand (when someone is watching) and at most once per frame and
        quality, however many viewers there are. Blocking: run in a thread."""
        seq, frame = self.latest()
        if frame is None:
            return seq, None
        with self._jpeg_lock:
            cached = self._jpeg_cache
            if cached and cached[0] == seq and cached[1] == quality:
                return seq, cached[2]
            h, w = frame.shape[:2]
            if w > MJPEG_MAX_WIDTH:
                frame = cv2.resize(frame, (MJPEG_MAX_WIDTH, round(h * MJPEG_MAX_WIDTH / w)),
                                   interpolation=cv2.INTER_AREA)
            ok, buf = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, quality])
            if not ok:
                return seq, None
            data = buf.tobytes()
            self._jpeg_cache = (seq, quality, data)
            return seq, data


# ── Database helpers (sync; always called via asyncio.to_thread) ─────────────

def _org_stations(org_id: str, active_only: bool = True) -> list[dict]:
    q = (
        supabase.table("monitoring_stations")
        .select("id, station_name, camera_url, zone_id, status, zones!inner(org_id)")
        .eq("zones.org_id", org_id)
    )
    if active_only:
        q = q.eq("status", "active")
    return q.execute().data or []


def _station_with_org(station_id: str) -> Optional[dict]:
    now = time.monotonic()
    hit = _station_cache.get(station_id)
    if hit and hit[0] > now:
        return hit[1]
    rows = (
        supabase.table("monitoring_stations")
        .select("id, station_name, camera_url, zone_id, status, zones(org_id, required_ppe)")
        .eq("id", station_id)
        .limit(1)
        .execute()
        .data
    )
    if not rows:
        return None
    station = rows[0]
    zone = station.get("zones") or {}
    station["org_id"] = zone.get("org_id")
    station["required_ppe"] = zone.get("required_ppe") or []
    _station_cache[station_id] = (now + _STATION_CACHE_TTL_S, station)
    return station


def _zone_required_ppe(zone_id: str) -> list[str]:
    rows = supabase.table("zones").select("required_ppe").eq("id", zone_id).limit(1).execute().data
    return (rows[0].get("required_ppe") or []) if rows else []


def _log_ppe_events(zone_id: str, station_id: str, status: str, detections: list):
    """One batched insert of a ppe_events row per worker checked into the zone."""
    if not supabase:
        return
    try:
        workers = supabase.table("worker_zone_map").select("worker_id").eq("zone_id", zone_id).execute().data
        if not workers:
            return
        rows = [
            {
                "worker_id": w["worker_id"],
                "zone_id": zone_id,
                "detected_ppe": detections,
                "compliance_status": status,
                "camera_station_id": station_id,
            }
            for w in workers
        ]
        supabase.table("ppe_events").insert(rows).execute()
    except Exception as e:
        logger.error("Failed to log PPE events for zone %s: %s", zone_id, e)


def _detection_payload(result: dict, compliant: bool, violations: list[str]) -> dict:
    """What clients receive: debounced status (stable, matches what is
    logged) plus this frame's raw boxes and its size for overlay scaling."""
    return {
        "timestamp": datetime.now().isoformat(),
        "compliant": compliant,
        "violations": violations,
        "raw_violations": result["violations"],
        "detections": result["detections"],
        "inference_ms": result["inference_ms"],
        "frame_w": result.get("frame_w"),
        "frame_h": result.get("frame_h"),
    }


def _publish(info: dict, detection: dict) -> None:
    """Store the latest detection and wake every SSE listener."""
    info["last_detection"] = detection
    event = info.get("updated")
    info["updated"] = asyncio.Event()
    if event:
        event.set()


# ── Monitor loop ─────────────────────────────────────────────────────────────

async def monitor_camera_station(station_id: str, info: dict):
    camera_url, zone_id = info["camera_url"], info["zone_id"]
    logger.info("Starting camera monitor for station %s", station_id)

    # A private-network camera in the cloud can only arrive through a bridge;
    # opening it from here would just time out forever.
    local_reader: Optional[CameraStreamReader] = None
    info["needs_bridge"] = needs_bridge(camera_url)
    if not info["needs_bridge"]:
        local_reader = CameraStreamReader(camera_url)
        local_reader.start()
    info["reader"] = local_reader
    debouncer = _new_debouncer()
    last_seq = 0
    last_source = None

    zone_required_ppe: list[str] = []
    if supabase:
        try:
            zone_required_ppe = await asyncio.to_thread(_zone_required_ppe, zone_id)
        except Exception as e:
            logger.error("Failed to fetch zone requirements: %s", e)

    try:
        while _active_monitors.get(station_id) is info:
            # A live bridge wins; otherwise the backend's own reader.
            bridge = _bridges.get(station_id)
            reader = bridge if bridge and (bridge.connected or local_reader is None) else local_reader
            info["reader"] = reader
            if reader is None:
                await asyncio.sleep(0.25)  # waiting for a bridge to connect
                continue
            if reader is not last_source:
                last_source, last_seq = reader, 0
            seq, frame = reader.latest()
            if frame is None or seq == last_seq:
                await asyncio.sleep(0.03)  # no new frame yet
                continue
            last_seq = seq
            started = time.monotonic()

            try:
                result = await detect_async(frame, DETECTION_CONFIDENCE, zone_required_ppe)
            except Exception as e:
                logger.error("Detection failed on station %s: %s", station_id, e)
                await asyncio.sleep(1)
                continue

            compliant, violations, changed = debouncer.update(result["violations"])
            _publish(info, _detection_payload(result, compliant, violations))

            # Log only on a compliant <-> violation transition.
            if changed and supabase:
                _spawn(asyncio.to_thread(
                    _log_ppe_events, zone_id, station_id,
                    "compliant" if compliant else "violation", result["detections"],
                ))

            remaining = COMPLIANCE_CHECK_INTERVAL_S - (time.monotonic() - started)
            if remaining > 0:
                await asyncio.sleep(remaining)

    except asyncio.CancelledError:
        logger.info("Camera monitor for station %s cancelled", station_id)
    except Exception as e:
        logger.error("Error in camera monitor %s: %s", station_id, e)
    finally:
        if local_reader is not None:
            await asyncio.to_thread(local_reader.stop)
        if _active_monitors.get(station_id) is info:
            del _active_monitors[station_id]
        _wake_listeners(info)
        logger.info("Camera monitor for station %s stopped", station_id)


def _wake_listeners(info: dict) -> None:
    event = info.get("updated")
    if event:
        event.set()


def _start_monitor(station: dict, org_id: str) -> bool:
    station_id = station["id"]
    if not station.get("camera_url") or not station.get("zone_id"):
        return False  # device-camera stations stream from the browser instead
    if station_id in _active_monitors:
        return False
    info = {
        "station_name": station.get("station_name"),
        "camera_url": station["camera_url"],
        "zone_id": station["zone_id"],
        "org_id": org_id,
        "started_at": datetime.now().isoformat(),
        "last_detection": None,
        "reader": None,
        "updated": asyncio.Event(),
    }
    _active_monitors[station_id] = info
    info["task"] = asyncio.create_task(monitor_camera_station(station_id, info))
    return True


async def _stop_monitor(station_id: str) -> bool:
    info = _active_monitors.pop(station_id, None)
    if not info:
        return False
    _wake_listeners(info)
    task = info.get("task")
    if task and not task.done():
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass
    return True


async def stop_all_monitors():
    """Called on app shutdown so camera handles are released cleanly."""
    for station_id in list(_active_monitors):
        await _stop_monitor(station_id)


def _monitor_for(station_id: str, user: AuthedUser) -> dict:
    info = _active_monitors.get(station_id)
    if not info or info.get("org_id") != user.org_id:
        raise HTTPException(status_code=404, detail="Station not being monitored")
    return info


# ── Control endpoints ────────────────────────────────────────────────────────

@router.post("/start-monitoring")
async def start_monitoring(admin: AuthedUser = Depends(require_admin)):
    """Start monitoring the active stations of the caller's organization."""
    require_db()
    try:
        stations = await asyncio.to_thread(_org_stations, admin.org_id)
    except Exception as e:
        logger.error("Failed to load stations: %s", e)
        raise HTTPException(status_code=500, detail="Could not load monitoring stations")

    started = [s["id"] for s in stations if _start_monitor(s, admin.org_id)]
    return {
        "message": "Monitoring started" if started else "No new stations to monitor",
        "stations": started,
        "count": len(started),
    }


@router.post("/stop-monitoring")
async def stop_monitoring(admin: AuthedUser = Depends(require_admin)):
    """Stop the caller's organization's camera monitors."""
    stopped = []
    for station_id, info in list(_active_monitors.items()):
        if info.get("org_id") == admin.org_id and await _stop_monitor(station_id):
            stopped.append(station_id)
    return {"message": "Monitoring stopped", "stations": stopped, "count": len(stopped)}


@router.post("/restart-station/{station_id}")
async def restart_station(station_id: str, admin: AuthedUser = Depends(require_admin)):
    """
    Re-read one station from the database after it was created, edited or
    toggled. Monitors cache camera_url in memory, so without this an edited
    URL would only be picked up after a full stop/start. The station is
    (re)started only while monitoring is on for the org and the station is
    active with an IP camera URL; otherwise it is just stopped.
    """
    require_db()
    _station_cache.pop(station_id, None)
    station = await asyncio.to_thread(_station_with_org, station_id)
    if not station or station.get("org_id") != admin.org_id:
        raise HTTPException(status_code=404, detail="Station not found")

    was_running = await _stop_monitor(station_id)
    org_monitoring = was_running or any(
        i.get("org_id") == admin.org_id for i in _active_monitors.values()
    )
    started = False
    if org_monitoring and station.get("status") == "active":
        started = _start_monitor(station, admin.org_id)
    return {"station_id": station_id, "restarted": started}


@router.get("/monitoring-status")
async def get_monitoring_status(admin: AuthedUser = Depends(require_admin)):
    monitors = {
        station_id: {
            "station_name": info["station_name"],
            "started_at": info["started_at"],
            "is_running": bool(info.get("task") and not info["task"].done()),
            "camera_connected": bool(info.get("reader") and info["reader"].connected),
            "source": _source_label(station_id, info),
            "last_detection": info.get("last_detection"),
        }
        for station_id, info in _active_monitors.items()
        if info.get("org_id") == admin.org_id
    }
    return {"active_monitors": len(monitors), "monitors": monitors}


def _source_label(station_id: str, info: dict) -> str:
    reader = info.get("reader")
    if isinstance(reader, BridgeFrameSource):
        return "bridge"
    if reader is None and info.get("needs_bridge"):
        return "waiting_for_bridge"
    return "direct"


# ── Camera bridge ────────────────────────────────────────────────────────────

def _bridge_key_ok(key: Optional[str]) -> bool:
    return bool(CAMERA_BRIDGE_KEY) and hmac.compare_digest(
        (key or "").encode(), CAMERA_BRIDGE_KEY.encode()
    )


def _bridge_station_rows() -> list[dict]:
    q = (
        supabase.table("monitoring_stations")
        .select("id, station_name, camera_url, camera_type, status, zones!inner(org_id)")
        .eq("status", "active")
        .not_.is_("camera_url", "null")
    )
    if CAMERA_BRIDGE_ORG_ID:
        q = q.eq("zones.org_id", CAMERA_BRIDGE_ORG_ID)
    return q.execute().data or []


@router.get("/bridge/stations")
async def bridge_stations(x_bridge_key: Optional[str] = Header(default=None)):
    """Active IP-camera stations, for a camera bridge to decide what to relay.
    Authenticated by the shared CAMERA_BRIDGE_KEY, not a user session, since
    a bridge runs unattended for days and a Supabase token expires hourly."""
    if not _bridge_key_ok(x_bridge_key):
        raise HTTPException(status_code=401, detail="Invalid bridge key")
    require_db()
    rows = await asyncio.to_thread(_bridge_station_rows)
    return {
        "stations": [
            {
                "id": r["id"],
                "station_name": r.get("station_name"),
                "camera_url": r["camera_url"],
                "private": is_private_camera_url(r["camera_url"]),
            }
            for r in rows
            if r.get("camera_url") and r.get("camera_type") != "device"
        ]
    }


@router.websocket("/bridge/{station_id}/ws")
async def bridge_push(websocket: WebSocket, station_id: str):
    """A camera bridge pushes JPEG frames (binary messages) for one station.
    After each frame the server answers {"active": bool}: whether that
    station is being monitored right now, so the bridge sends at full rate
    only when someone needs the frames and idles otherwise."""
    key = websocket.headers.get("x-bridge-key") or websocket.query_params.get("key")
    if not _bridge_key_ok(key):
        await websocket.close(code=1008)
        return
    if supabase:
        try:
            station = await asyncio.to_thread(_station_with_org, station_id)
        except Exception as e:
            logger.warning("Bridge: failed to fetch station %s: %s", station_id, e)
            station = None
        if not station or (CAMERA_BRIDGE_ORG_ID and station.get("org_id") != CAMERA_BRIDGE_ORG_ID):
            await websocket.close(code=1008)
            return

    await websocket.accept()
    source = _bridges.setdefault(station_id, BridgeFrameSource())
    source.clients += 1
    logger.info("Camera bridge connected for station %s", station_id)
    try:
        while True:
            msg = await websocket.receive()
            if msg["type"] == "websocket.disconnect":
                break
            data = msg.get("bytes")
            if data and len(data) <= MAX_FRAME_BYTES:
                source.push(data)
            await websocket.send_json({"active": station_id in _active_monitors})
    except Exception:
        pass  # bridge went away
    finally:
        source.clients -= 1
        logger.info("Camera bridge disconnected for station %s", station_id)


@router.post("/detect-frame")
async def detect_frame(
    image: UploadFile = File(...),
    station_id: str = Form(...),
    required_ppe: str = Form("[]"),
    user: AuthedUser = Depends(require_user),
):
    """PPE detection on one uploaded frame. Fallback for browser device
    cameras; the WebSocket at /station/{id}/ws is the fast path."""
    try:
        required_ppe_list: List[str] = json.loads(required_ppe)
        if not isinstance(required_ppe_list, list):
            raise ValueError
    except (json.JSONDecodeError, ValueError):
        raise HTTPException(status_code=400, detail="Invalid required_ppe JSON")

    image_bytes = await image.read(MAX_FRAME_BYTES + 1)
    if len(image_bytes) > MAX_FRAME_BYTES:
        raise HTTPException(status_code=413, detail="Frame too large")
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Empty frame")

    station = None
    if supabase:
        try:
            station = await asyncio.to_thread(_station_with_org, station_id)
        except Exception as e:
            logger.warning("Failed to fetch station %s: %s", station_id, e)
        if not station or station.get("org_id") != user.org_id:
            raise HTTPException(status_code=404, detail="Station not found")
        # The zone's own requirements win over what the client sent.
        required_ppe_list = station.get("required_ppe") or required_ppe_list

    try:
        result = await detect_async(image_bytes, DETECTION_CONFIDENCE, required_ppe_list)
    except Exception as e:
        logger.error("Error detecting frame: %s", e)
        raise HTTPException(status_code=422, detail="Frame could not be processed")

    # Log only when this station's debounced status flips. This used to
    # insert a row per worker for EVERY frame, which loaded the database and
    # flooded the admin dashboard with realtime events.
    debouncer = _frame_debouncers.setdefault(station_id, _new_debouncer())
    compliant, _, changed = debouncer.update(result["violations"])
    if changed and station and station.get("zone_id"):
        _spawn(asyncio.to_thread(
            _log_ppe_events, station["zone_id"], station_id,
            "compliant" if compliant else "violation", result["detections"],
        ))

    return {
        "timestamp": datetime.now().isoformat(),
        "compliant": result["compliant"],
        "violations": result["violations"],
        "detections": result["detections"],
        "inference_ms": result["inference_ms"],
        "frame_w": result.get("frame_w"),
        "frame_h": result.get("frame_h"),
    }


@router.websocket("/station/{station_id}/ws")
async def station_stream(websocket: WebSocket, station_id: str):
    """
    Device-camera detection stream. The browser sends JPEG frames as binary
    messages and gets one JSON result per processed frame. Clients send the
    next frame after the previous result arrives; if they send faster, only
    the newest waiting frame is processed (no backlog).

    Browsers cannot set headers on a WebSocket, so the Supabase access token
    is passed as `?token=`. Closes with 1008 when the caller may not use the
    station.
    """
    try:
        user = await user_from_token(websocket.query_params.get("token"))
    except HTTPException:
        await websocket.close(code=1008)
        return

    station = None
    required_ppe: list[str] = []
    if supabase:
        try:
            station = await asyncio.to_thread(_station_with_org, station_id)
        except Exception as e:
            logger.warning("Failed to fetch station %s: %s", station_id, e)
        if not station or station.get("org_id") != user.org_id:
            await websocket.close(code=1008)
            return
        required_ppe = station.get("required_ppe") or []

    await websocket.accept()
    debouncer = _new_debouncer()
    zone_id = station.get("zone_id") if station else None

    try:
        async for frame in iter_latest_frames(websocket, MAX_FRAME_BYTES):
            try:
                result = await detect_async(frame, DETECTION_CONFIDENCE, required_ppe)
            except Exception:
                await websocket.send_json({"error": "undecodable_frame"})
                continue  # keep the stream alive

            compliant, violations, changed = debouncer.update(result["violations"])
            await websocket.send_json(_detection_payload(result, compliant, violations))

            if changed and zone_id:
                _spawn(asyncio.to_thread(
                    _log_ppe_events, zone_id, station_id,
                    "compliant" if compliant else "violation", result["detections"],
                ))
    except Exception:
        pass  # client went away mid-send


@router.get("/station/{station_id}/latest")
async def get_latest_detection(station_id: str, user: AuthedUser = Depends(require_user)):
    detection = _monitor_for(station_id, user).get("last_detection")
    if not detection:
        raise HTTPException(status_code=404, detail="No detection data available yet")
    return detection


@router.get("/station/{station_id}/events")
async def stream_detections(
    station_id: str,
    token: str | None = Query(default=None, description="Supabase access token (EventSource cannot send headers)"),
):
    """Server-Sent Events: pushes each new detection of an IP-camera station
    the moment it exists, instead of the client polling /latest."""
    user = await user_from_token(token)
    info = _monitor_for(station_id, user)

    async def generate():
        last = None
        yield "retry: 3000\n\n"
        while _active_monitors.get(station_id) is info:
            event = info.setdefault("updated", asyncio.Event())
            detection = info.get("last_detection")
            if detection is not None and detection is not last:
                last = detection
                yield f"data: {json.dumps(detection)}\n\n"
            try:
                await asyncio.wait_for(event.wait(), timeout=15)
            except asyncio.TimeoutError:
                yield ": keep-alive\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/station/{station_id}/mjpeg")
async def stream_mjpeg(
    station_id: str,
    quality: int = 75,
    token: str | None = Query(default=None, description="Supabase access token (an <img> cannot send headers)"),
):
    """MJPEG proxy stream for IP cameras. `quality` is clamped to 50-95.
    Frames are downscaled to MJPEG_MAX_WIDTH and paced to MJPEG_MAX_FPS."""
    user = await user_from_token(token)
    info = _monitor_for(station_id, user)
    quality = max(50, min(quality, 95))
    min_gap = 1.0 / max(MJPEG_MAX_FPS, 1.0)

    async def generate_mjpeg():
        last_seq = None
        try:
            while _active_monitors.get(station_id) is info:
                started = time.monotonic()
                reader: Optional[CameraStreamReader] = info.get("reader")
                if reader is not None and reader.latest()[0] != last_seq:
                    seq, data = await asyncio.to_thread(reader.jpeg, quality)
                    if data:
                        last_seq = seq
                        yield b"--frame\r\nContent-Type: image/jpeg\r\n\r\n" + data + b"\r\n"
                await asyncio.sleep(max(0.0, min_gap - (time.monotonic() - started)))
        except asyncio.CancelledError:
            pass

    return StreamingResponse(
        generate_mjpeg(),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "Pragma": "no-cache",
            "Expires": "0",
            "X-Accel-Buffering": "no",
        },
    )
