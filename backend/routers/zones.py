import asyncio

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from auth import AuthedUser, ensure_org_access, require_admin, require_user
from db import require_db

router = APIRouter()


class ZoneCreate(BaseModel):
    name: str
    hazard_types: list[str]       # detected GHS classes from the assessment scan
    required_ppe: list[str]       # derived / admin-confirmed, e.g. ["gloves","goggles"]
    additional_requirements: str | None = None  # extra safety requirements text
    # Still accepted so existing clients keep validating, but ignored: the
    # org and creator come from the verified session, never from the body.
    org_id: str | None = None
    created_by: str | None = None


@router.post("")
async def create_zone(zone: ZoneCreate, admin: AuthedUser = Depends(require_admin)):
    db = require_db()
    if not admin.org_id:
        raise HTTPException(400, "Your account is not linked to an organization yet")
    if not zone.name.strip():
        raise HTTPException(400, "Zone name is required")

    row = zone.model_dump(exclude={"org_id", "created_by"})
    row["name"] = zone.name.strip()
    row["org_id"] = admin.org_id
    row["created_by"] = admin.id

    result = await asyncio.to_thread(lambda: db.table("zones").insert(row).execute())
    if not result.data:
        raise HTTPException(500, "Failed to create zone")
    zone_row = result.data[0]
    # QR payload is just the zone id; the frontend renders it as a QR code
    return {"zone": zone_row, "qr_payload": zone_row["id"]}


@router.get("/org/{org_id}")
async def list_zones(org_id: str, user: AuthedUser = Depends(require_user)):
    ensure_org_access(user, org_id)
    db = require_db()
    result = await asyncio.to_thread(
        lambda: db.table("zones").select("*").eq("org_id", org_id).execute()
    )
    return result.data


@router.get("/{zone_id}")
async def get_zone(zone_id: str, user: AuthedUser = Depends(require_user)):
    # Any signed-in user may read a zone by id: workers join a zone by
    # scanning its QR code, which happens before they belong to that org.
    db = require_db()
    result = await asyncio.to_thread(
        lambda: db.table("zones").select("*").eq("id", zone_id).limit(1).execute()
    )
    if not result.data:
        raise HTTPException(404, "Zone not found")
    return result.data[0]
