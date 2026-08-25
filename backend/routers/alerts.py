"""
Safety alert delivery endpoint.

Inserts directly via the service-role key, bypassing any client-side
RLS policies that might silently reject the INSERT when the admin's
JWT doesn't satisfy the `sent_by` policy check.  The caller still
passes their own user ID for `sent_by`; we just execute it with
elevated credentials so the insert is never silently dropped.
"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
import os
from supabase import create_client, Client

from auth import require_admin, AuthedUser

router = APIRouter()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY")
supabase: Client | None = (
    create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
    if SUPABASE_URL and SUPABASE_SERVICE_KEY
    else None
)


class AlertPayload(BaseModel):
    worker_id: str
    zone_id: str | None = None
    message: str
    alert_type: str = "warning"   # "info" | "warning" | "danger"
    # sent_by is no longer accepted from the client — see require_admin below.


@router.post("")
async def send_alert(payload: AlertPayload, admin: AuthedUser = Depends(require_admin)):
    """
    Insert a safety alert for a worker.

    Uses the Supabase service-role key so the insert succeeds regardless
    of client-side RLS policies on the `worker_alerts` table. `sent_by` is
    taken from the verified admin session, never from the request body —
    previously any caller could set sent_by to any value and the alert
    would look like it came from that admin.
    """
    if not supabase:
        raise HTTPException(status_code=500, detail="Database not configured")

    if not payload.worker_id or not payload.message.strip():
        raise HTTPException(status_code=400, detail="worker_id and message are required")

    valid_types = {"info", "warning", "danger"}
    if payload.alert_type not in valid_types:
        raise HTTPException(
            status_code=400,
            detail=f"alert_type must be one of {sorted(valid_types)}"
        )

    try:
        result = supabase.table("worker_alerts").insert({
            "worker_id":  payload.worker_id,
            "zone_id":    payload.zone_id,
            "message":    payload.message.strip(),
            "alert_type": payload.alert_type,
            "sent_by":    admin.id,
        }).execute()

        if not result.data:
            raise HTTPException(status_code=500, detail="Insert returned no data — check RLS policies")

        return {"success": True, "alert": result.data[0]}

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
