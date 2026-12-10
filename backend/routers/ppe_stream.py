"""
Real-time PPE compliance detection over WebSocket (worker self-monitoring).

Client sends JPEG frames as binary messages; server runs inference and sends
back one JSON result per processed frame. Clients send the next frame once
the previous result arrives; if they send faster, only the newest waiting
frame is processed (ws_frames.iter_latest_frames), so latency never builds
up behind a queue. PPE_MIN_FRAME_INTERVAL_S optionally caps the rate.

Browsers cannot set headers on a WebSocket, so the Supabase access token is
passed as `?token=`. A worker may only stream for themselves; an admin may
stream for any worker.
"""
import asyncio
import os
import time

from fastapi import APIRouter, HTTPException, WebSocket

from auth import user_from_token
from db import supabase
from ppe_engine import detect_async
from ppe_postprocess import ViolationDebouncer
from ws_frames import iter_latest_frames

router = APIRouter()

MIN_FRAME_INTERVAL_S = float(os.getenv("PPE_MIN_FRAME_INTERVAL_S", "0"))
MAX_FRAME_BYTES = int(os.getenv("MAX_FRAME_BYTES", str(5 * 1024 * 1024)))

_background: set[asyncio.Task] = set()


def _insert_event(row: dict) -> None:
    try:
        supabase.table("ppe_events").insert(row).execute()
    except Exception:
        pass  # a DB hiccup shouldn't kill the live stream


@router.websocket("/stream/{worker_id}/{zone_id}")
async def ppe_stream(websocket: WebSocket, worker_id: str, zone_id: str):
    try:
        user = await user_from_token(websocket.query_params.get("token"))
    except HTTPException:
        await websocket.close(code=1008)  # policy violation
        return
    if user.id != worker_id and not user.is_admin:
        await websocket.close(code=1008)
        return

    await websocket.accept()
    debouncer = ViolationDebouncer()

    zone_required_ppe: list[str] = []
    if supabase:
        try:
            rows = await asyncio.to_thread(
                lambda: supabase.table("zones").select("required_ppe").eq("id", zone_id).limit(1).execute().data
            )
            if rows:
                zone_required_ppe = rows[0].get("required_ppe") or []
        except Exception:
            pass  # continue without zone requirements if the fetch fails

    try:
        async for frame in iter_latest_frames(websocket, MAX_FRAME_BYTES):
            started = time.monotonic()
            try:
                result = await detect_async(frame, 0.4, zone_required_ppe)
            except Exception:
                await websocket.send_json({"error": "undecodable_frame"})
                continue  # keep the stream alive

            compliant, violations, changed = debouncer.update(result["violations"])
            await websocket.send_json({
                **result,
                "compliant": compliant,
                "violations": violations,
                "raw_violations": result["violations"],
            })

            # Write only on a debounced compliant <-> violation transition.
            if changed and supabase:
                row = {
                    "worker_id": worker_id,
                    "zone_id": zone_id,
                    "detected_ppe": result["detections"],
                    "compliance_status": "compliant" if compliant else "violation",
                }
                task = asyncio.create_task(asyncio.to_thread(_insert_event, row))
                _background.add(task)
                task.add_done_callback(_background.discard)

            remaining = MIN_FRAME_INTERVAL_S - (time.monotonic() - started)
            if remaining > 0:
                await asyncio.sleep(remaining)
    except Exception:
        pass  # client went away mid-send
