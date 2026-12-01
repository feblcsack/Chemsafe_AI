import asyncio
from collections import Counter

from fastapi import APIRouter, Depends

from auth import AuthedUser, ensure_org_access, require_admin
from db import require_db

router = APIRouter()


def _count(db, zone_ids: list[str], status: str | None = None) -> int:
    """Row count via PostgREST's Content-Range header — one row fetched,
    instead of downloading every ppe_events row just to count them."""
    q = db.table("ppe_events").select("id", count="exact").in_("zone_id", zone_ids)
    if status:
        q = q.eq("compliance_status", status)
    return q.limit(1).execute().count or 0


@router.get("/org/{org_id}")
async def get_org_analytics(org_id: str, admin: AuthedUser = Depends(require_admin)):
    ensure_org_access(admin, org_id)
    db = require_db()

    zones = await asyncio.to_thread(
        lambda: db.table("zones").select("id").eq("org_id", org_id).execute().data
    )
    zone_ids = [z["id"] for z in zones]

    if not zone_ids:
        return {
            "total_zones": 0,
            "total_scans": 0,
            "most_common_hazard": None,
            "hazard_breakdown": {},
            "ppe_compliance_rate": None,
            "total_violations": 0,
        }

    # Independent queries: run them concurrently instead of one after another.
    scans, total_events, compliant, violations = await asyncio.gather(
        asyncio.to_thread(
            lambda: db.table("workplace_scans")
            .select("hazard_detected")
            .in_("zone_id", zone_ids)
            .execute()
            .data
        ),
        asyncio.to_thread(_count, db, zone_ids),
        asyncio.to_thread(_count, db, zone_ids, "compliant"),
        asyncio.to_thread(_count, db, zone_ids, "violation"),
    )

    hazard_counter: Counter = Counter()
    for s in scans:
        for h in s.get("hazard_detected") or []:
            hazard_counter[h] += 1

    # ppe_events only gets a row on a compliant<->violation TRANSITION (see
    # camera_monitor.py / ppe_stream.py), so `violations` is the number of
    # distinct violation incidents, not a frame count.
    compliance_rate = round(compliant / total_events * 100, 1) if total_events else None

    return {
        "total_zones": len(zone_ids),
        "total_scans": len(scans),
        "most_common_hazard": hazard_counter.most_common(1)[0][0] if hazard_counter else None,
        "hazard_breakdown": dict(hazard_counter),
        "ppe_compliance_rate": compliance_rate,
        "total_violations": violations,
    }


@router.get("/household/summary")
async def get_household_summary():
    # Anonymous aggregate counts only; no per-user data.
    db = require_db()
    scans = await asyncio.to_thread(
        lambda: db.table("household_scans").select("hazard_detected").execute().data
    )
    hazard_counter: Counter = Counter()
    for s in scans:
        for h in s.get("hazard_detected") or []:
            hazard_counter[h] += 1
    return {
        "total_scans": len(scans),
        "hazard_breakdown": dict(hazard_counter),
    }
