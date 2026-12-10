"""
Keep-latest frame intake for detection WebSockets.

Clients send JPEG frames as binary messages and, normally, wait for the
result of one frame before sending the next. If a client sends faster than
the model runs anyway, frames must not queue up (every queued frame adds its
inference time to the delay of everything behind it): a background task keeps
reading the socket and only the NEWEST frame is handed to the caller.
"""
import asyncio
from typing import AsyncIterator

from fastapi import WebSocket


async def iter_latest_frames(websocket: WebSocket, max_bytes: int) -> AsyncIterator[bytes]:
    """Yield the newest received frame each time the caller is ready for one.
    Ends when the client disconnects."""
    slot: list[bytes | None] = [None]
    ready = asyncio.Event()
    closed = False

    async def pump():
        nonlocal closed
        try:
            while True:
                msg = await websocket.receive()
                if msg["type"] == "websocket.disconnect":
                    break
                data = msg.get("bytes")
                if data and len(data) <= max_bytes:
                    slot[0] = data  # overwrite: an unprocessed older frame is dropped
                    ready.set()
        except Exception:
            pass  # connection gone
        finally:
            closed = True
            ready.set()

    task = asyncio.create_task(pump())
    try:
        while True:
            if slot[0] is None:
                if closed:
                    return
                await ready.wait()
                ready.clear()
                continue
            frame, slot[0] = slot[0], None
            yield frame
    finally:
        task.cancel()
