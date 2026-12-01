"""
IP Camera PPE Monitoring Service

Continuously pulls frames from monitoring station cameras, runs PPE
detection, and logs compliance events. Every control endpoint is scoped to
the caller's organization: an admin can only start, stop, restart or view
the stations whose zone belongs to their org.
"""
import asyncio
import json
import logging
import os
import time
from datetime import datetime
from typing import Dict, List, Optional

import cv2
import numpy as np
from fastapi import (APIRouter, BackgroundTasks, Depends, File, Form,
                     HTTPException, Query, UploadFile)
from fastapi.responses import StreamingResponse

from auth import AuthedUser, require_admin, require_user, user_from_token
from db import require_db, supabase
from ppe_engine import ppe_engine

router = APIRouter()
logger = logging.getLogger(__name__)

# station_id -> monitor info dict. The running task holds a reference to its
# own dict and stops as soon as the registry no longer points at it, so a
# restart can never leave two loops running for one station.
_active_monitors: Dict[str, dict] = {}

COMPLIANCE_CHECK_INTERVAL_S = float(os.getenv("COMPLIANCE_CHECK_INTERVAL_S", "1.2"))
JPEG_ENCODE_QUALITY = int(os.getenv("JPEG_ENCODE_QUALITY", "75"))
DETECTION_CONFIDENCE = 0.4
MAX_FRAME_BYTES = int(os.getenv("MAX_FRAME_BYTES", str(5 * 1024 * 1024)))

VIOLATION_DEBOUNCE_WINDOW = 3
VIOLATION_DEBOUNCE_MIN_HITS = 2

_STATION_CACHE_TTL_S = 60.0
_station_cache: Dict[str, tuple[float, dict]] = {}


class CameraStreamReader:
    """Handles reading frames from IP camera streams (MJPEG/RTSP)"""

    def __init__(self, camera_url: str):
        self.camera_url = camera_url
        self.cap: Optional[cv2.VideoCapture] = None

    def connect(self) -> bool:
        try:
            self.cap = cv2.VideoCapture(self.camera_url)
            if not self.cap.isOpened():
                logger.error("Failed to open camera stream")
                self.cap = None
                return False
            return True
        except Exception as e:
            logger.error("Error connecting to camera: %s", e)
            return False

    def read_jpeg(self) -> Optional[bytes]:
        """Read one frame and JPEG-encode it. Both are blocking, so the
        monitor loop runs this whole method in a worker thread."""
        if not self.cap or not self.cap.isOpened():
            if not self.connect():
                return None
        try:
            ret, frame = self.cap.read()
            if not ret:
                self.disconnect()  # reconnect on the next read
                return None
            ok, buffer = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, JPEG_ENCODE_QUALITY])
            return buffer.tobytes() if ok else None
        except Exception as e:
            logger.error("Error reading frame: %s", e)
            self.disconnect()
            return None

    def disconnect(self):
        if self.cap:
            self.cap.release()
            self.cap = None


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
        .select("id, station_name, camera_url, zone_id, status, zones(org_id)")
        .eq("id", station_id)
        .limit(1)
        .execute()
        .data
    )
    if not rows:
        return None
    station = rows[0]
    station["org_id"] = (station.get("zones") or {}).get("org_id")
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


# ── Monitor loop ─────────────────────────────────────────────────────────────

async def monitor_camera_station(station_id: str, info: dict):
    camera_url, zone_id = info["camera_url"], info["zone_id"]
    logger.info("Starting camera monitor for station %s", station_id)

    reader = CameraStreamReader(camera_url)
    last_compliance_check = 0.0
    last_compliant: Optional[bool] = None
    # Only trust a violation once it shows up in a majority of the last few
    # detection cycles, so one frame where the model briefly misses "Gloves"
    # (motion blur, hand out of frame) doesn't flip the status.
    recent_violation_sets: list[set] = []

    zone_required_ppe: list[str] = []
    if supabase:
        try:
            zone_required_ppe = await asyncio.to_thread(_zone_required_ppe, zone_id)
        except Exception as e:
            logger.error("Failed to fetch zone requirements: %s", e)

    try:
        while _active_monitors.get(station_id) is info:
            frame_bytes = await asyncio.to_thread(reader.read_jpeg)
            if frame_bytes is None:
                await asyncio.sleep(1)
                continue

            now = time.time()
            # Publish every frame to MJPEG viewers right away; only the
            # (expensive) model run below is throttled.
            info["last_frame_bytes"] = frame_bytes
            info["last_frame_time"] = now

            if now - last_compliance_check < COMPLIANCE_CHECK_INTERVAL_S:
                await asyncio.sleep(0.03)
                continue
            last_compliance_check = now

            result = await asyncio.to_thread(
                ppe_engine.detect, frame_bytes, DETECTION_CONFIDENCE, zone_required_ppe
            )

            recent_violation_sets.append(set(result["violations"]))
            if len(recent_violation_sets) > VIOLATION_DEBOUNCE_WINDOW:
                recent_violation_sets.pop(0)
            votes: Dict[str, int] = {}
            for vset in recent_violation_sets:
                for v in vset:
                    votes[v] = votes.get(v, 0) + 1
            violations = [v for v, hits in votes.items() if hits >= VIOLATION_DEBOUNCE_MIN_HITS]
            compliant = len(violations) == 0

            info["last_detection"] = {
                "timestamp": datetime.now().isoformat(),
                "compliant": compliant,
                "violations": violations,
                "detections": result["detections"],
                "inference_ms": result["inference_ms"],
            }

            # Log only on a compliant <-> violation transition. The worker
            # lookup used to run on every cycle (~1/s) even when nothing was
            # written; it now happens only when a row is actually logged.
            if compliant != last_compliant:
                last_compliant = compliant
                if supabase:
                    await asyncio.to_thread(
                        _log_ppe_events, zone_id, station_id,
                        "compliant" if compliant else "violation", result["detections"],
                    )

    except asyncio.CancelledError:
        logger.info("Camera monitor for station %s cancelled", station_id)
    except Exception as e:
        logger.error("Error in camera monitor %s: %s", station_id, e)
    finally:
        await asyncio.to_thread(reader.disconnect)
        if _active_monitors.get(station_id) is info:
            del _active_monitors[station_id]
        logger.info("Camera monitor for station %s stopped", station_id)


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
        "last_frame_bytes": None,
        "last_frame_time": 0,
    }
    _active_monitors[station_id] = info
    info["task"] = asyncio.create_task(monitor_camera_station(station_id, info))
    return True


async def _stop_monitor(station_id: str) -> bool:
    info = _active_monitors.pop(station_id, None)
    if not info:
        return False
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
            "last_detection": info.get("last_detection"),
        }
        for station_id, info in _active_monitors.items()
        if info.get("org_id") == admin.org_id
    }
    return {"active_monitors": len(monitors), "monitors": monitors}


@router.post("/detect-frame")
async def detect_frame(
    background_tasks: BackgroundTasks,
    image: UploadFile = File(...),
    station_id: str = Form(...),
    required_ppe: str = Form("[]"),
    user: AuthedUser = Depends(require_user),
):
    """PPE detection on one uploaded frame (browser device cameras)."""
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

    try:
        result = await asyncio.to_thread(
            ppe_engine.detect, image_bytes, DETECTION_CONFIDENCE, required_ppe_list
        )
    except Exception as e:
        logger.error("Error detecting frame: %s", e)
        raise HTTPException(status_code=422, detail="Frame could not be processed")

    # Logged after the response is sent, as one batched insert.
    if station and station.get("zone_id"):
        status = "compliant" if result["compliant"] else "violation"
        background_tasks.add_task(
            _log_ppe_events, station["zone_id"], station_id, status, result["detections"]
        )

    return {
        "timestamp": datetime.now().isoformat(),
        "compliant": result["compliant"],
        "violations": result["violations"],
        "detections": result["detections"],
        "inference_ms": result["inference_ms"],
    }


@router.get("/station/{station_id}/latest")
async def get_latest_detection(station_id: str, user: AuthedUser = Depends(require_user)):
    detection = _monitor_for(station_id, user).get("last_detection")
    if not detection:
        raise HTTPException(status_code=404, detail="No detection data available yet")
    return detection


def _recompress(frame_data: bytes, quality: int) -> bytes:
    img = cv2.imdecode(np.frombuffer(frame_data, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        return frame_data
    ok, buffer = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, quality])
    return buffer.tobytes() if ok else frame_data


@router.get("/station/{station_id}/mjpeg")
async def stream_mjpeg(
    station_id: str,
    quality: int = 75,
    token: str | None = Query(default=None, description="Supabase access token (an <img> cannot send headers)"),
):
    """MJPEG proxy stream for IP cameras. `quality` is clamped to 50-95."""
    user = await user_from_token(token)
    info = _monitor_for(station_id, user)
    quality = max(50, min(quality, 95))

    async def generate_mjpeg():
        last_sent = None
        try:
            while _active_monitors.get(station_id) is info:
                frame_data = info.get("last_frame_bytes")
                if frame_data and frame_data is not last_sent:
                    last_sent = frame_data
                    if quality < JPEG_ENCODE_QUALITY:
                        frame_data = await asyncio.to_thread(_recompress, frame_data, quality)
                    yield b"--frame\r\nContent-Type: image/jpeg\r\n\r\n" + frame_data + b"\r\n"
                await asyncio.sleep(0.05)  # 20fps max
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
