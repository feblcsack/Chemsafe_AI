"""
Real-time PPE compliance detection over WebSocket.

Client sends JPEG frames as binary messages; server runs inference and
sends back JSON detection results. Frame rate is throttled server-side
as a safety net against overload on a shared CPU.

Browsers cannot set headers on a WebSocket, so the Supabase access token is
passed as `?token=`. A worker may only stream for themselves; an admin may
stream for any worker.
"""
import asyncio
import os
import time

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect

from auth import user_from_token
from db import supabase
from ppe_engine import ppe_engine

router = APIRouter()

MIN_FRAME_INTERVAL_S = float(os.getenv("PPE_MIN_FRAME_INTERVAL_S", "0.5"))  # ~2 fps
MAX_FRAME_BYTES = int(os.getenv("MAX_FRAME_BYTES", str(5 * 1024 * 1024)))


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
    last_processed = 0.0
    last_compliance_status: bool | None = None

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
        while True:
            frame_bytes = await websocket.receive_bytes()
            if len(frame_bytes) > MAX_FRAME_BYTES:
                continue

            now = time.monotonic()
            if now - last_processed < MIN_FRAME_INTERVAL_S:
                continue  # drop: client is sending faster than we process
            last_processed = now

            try:
                result = await asyncio.to_thread(ppe_engine.detect, frame_bytes, 0.4, zone_required_ppe)
            except Exception:
                continue  # undecodable frame; keep the stream alive

            await websocket.send_json(result)

            # Write only on a compliant <-> violation transition.
            if result["compliant"] != last_compliance_status and supabase:
                last_compliance_status = result["compliant"]
                row = {
                    "worker_id": worker_id,
                    "zone_id": zone_id,
                    "detected_ppe": result["detections"],
                    "compliance_status": "compliant" if result["compliant"] else "violation",
                }
                try:
                    await asyncio.to_thread(lambda: supabase.table("ppe_events").insert(row).execute())
                except Exception:
                    pass  # a DB hiccup shouldn't kill the live stream

    except WebSocketDisconnect:
        pass
