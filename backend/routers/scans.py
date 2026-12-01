import asyncio
import logging

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from auth import AuthedUser, require_admin
from db import require_db, supabase

logger = logging.getLogger("scans")

router = APIRouter()


class HouseholdScanLog(BaseModel):
    hazard_detected: list[str] = Field(max_length=20)
    ocr_text: str | None = Field(default=None, max_length=5000)
    pubchem_data: dict | None = None
    session_id: str | None = Field(default=None, max_length=100)  # anonymous, no auth required


class WorkplaceScanLog(BaseModel):
    zone_id: str
    hazard_detected: list[str]
    pubchem_data: dict | None = None
    # Accepted for compatibility, ignored: the scanner is the verified admin.
    scanned_by: str | None = None


@router.post("/household")
async def log_household_scan(scan: HouseholdScanLog):
    # Fire-and-forget analytics log from the anonymous household scan flow.
    # The frontend doesn't wait on it, so a missing DB config or a failed
    # write degrades silently instead of surfacing as an error.
    if supabase is None:
        logger.warning("household scan not logged: Supabase not configured")
        return {}
    try:
        result = await asyncio.to_thread(
            lambda: supabase.table("household_scans").insert(scan.model_dump()).execute()
        )
    except Exception as e:
        logger.error("household scan insert failed: %s", e)
        return {}
    return result.data[0] if result.data else {}


@router.post("/workplace")
async def log_workplace_scan(scan: WorkplaceScanLog, admin: AuthedUser = Depends(require_admin)):
    db = require_db()
    zone = await asyncio.to_thread(
        lambda: db.table("zones").select("org_id").eq("id", scan.zone_id).limit(1).execute()
    )
    if not zone.data or zone.data[0].get("org_id") != admin.org_id:
        raise HTTPException(403, "Not allowed for this zone")

    row = scan.model_dump(exclude={"scanned_by"})
    row["scanned_by"] = admin.id
    result = await asyncio.to_thread(lambda: db.table("workplace_scans").insert(row).execute())
    return result.data[0] if result.data else {}
