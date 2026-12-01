"""
Safety alert delivery endpoint.

Inserts with the service-role key so the write is never silently dropped by
client-side RLS. `sent_by` comes from the verified admin session, and the
target worker must be checked into a zone of the admin's own organization.
"""
import asyncio
import logging
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from auth import AuthedUser, require_admin
from db import require_db

router = APIRouter()
logger = logging.getLogger("alerts")


class AlertPayload(BaseModel):
    worker_id: str
    zone_id: str | None = None
    message: str = Field(max_length=1000)
    alert_type: Literal["info", "warning", "danger"] = "warning"


@router.post("")
async def send_alert(payload: AlertPayload, admin: AuthedUser = Depends(require_admin)):
    db = require_db()

    if not payload.worker_id or not payload.message.strip():
        raise HTTPException(status_code=400, detail="worker_id and message are required")

    def _insert():
        # The worker must currently be checked into one of this admin's zones.
        checkin = (
            db.table("worker_zone_map")
            .select("zone_id, zones!inner(org_id)")
            .eq("worker_id", payload.worker_id)
            .eq("zones.org_id", admin.org_id)
            .limit(1)
            .execute()
        )
        if not checkin.data:
            raise HTTPException(status_code=403, detail="Worker is not in your organization's zones")

        return db.table("worker_alerts").insert({
            "worker_id":  payload.worker_id,
            "zone_id":    payload.zone_id,
            "message":    payload.message.strip(),
            "alert_type": payload.alert_type,
            "sent_by":    admin.id,
        }).execute()

    try:
        result = await asyncio.to_thread(_insert)
    except HTTPException:
        raise
    except Exception as e:
        logger.error("worker_alerts insert failed: %s", e)
        raise HTTPException(status_code=500, detail="Alert could not be saved")

    if not result.data:
        raise HTTPException(status_code=500, detail="Alert could not be saved")

    return {"success": True, "alert": result.data[0]}
