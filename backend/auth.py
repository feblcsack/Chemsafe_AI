"""
Auth dependency for FastAPI routes.

Nothing in this backend currently verifies who's calling it — every router
(zones, alerts, camera_monitor, ...) trusts whatever the request body says
(worker_id, sent_by, org_id, created_by, ...) and executes it with the
Supabase SERVICE-ROLE key, which bypasses every RLS policy. Concretely that
means, today, anyone who can reach the API can:
  - POST /alerts with any sent_by they like -> a fake "safety alert" that
    looks like it came from a specific admin, delivered to any worker_id
  - POST /zones with any org_id -> write zones into an organization they
    don't belong to
  - POST /camera/start-monitoring, /stop-monitoring -> control someone
    else's camera infrastructure
  - POST /camera/detect-frame repeatedly -> free, unauthenticated CPU load
    against the ONNX model (a compute-cost DoS vector)

This module verifies the Supabase-issued JWT the frontend already gets from
`supabase.auth.getSession()` and resolves the real user + role from the DB,
so routes stop trusting client-supplied identity fields.

Usage in a router:

    from fastapi import Depends
    from auth import require_admin, AuthedUser

    @router.post("")
    async def send_alert(payload: AlertPayload, user: AuthedUser = Depends(require_admin)):
        ...  # use user.id / user.org_id instead of payload.sent_by

Frontend side: attach the token on every backend fetch call, e.g.
    const { data: { session } } = await supabase.auth.getSession();
    fetch(url, { headers: { Authorization: `Bearer ${session?.access_token}` } })
"""
import os
from dataclasses import dataclass

from fastapi import Header, HTTPException
from supabase import create_client, Client

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY")

_admin_client: Client | None = (
    create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
    if SUPABASE_URL and SUPABASE_SERVICE_KEY
    else None
)


@dataclass
class AuthedUser:
    id: str
    email: str | None
    role: str  # "admin" | "worker"
    org_id: str | None


def _extract_bearer(authorization: str | None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    return authorization.split(" ", 1)[1].strip()


async def get_current_user(authorization: str | None = Header(default=None)) -> AuthedUser:
    if _admin_client is None:
        raise HTTPException(status_code=503, detail="Backend is not configured")

    token = _extract_bearer(authorization)

    try:
        auth_response = _admin_client.auth.get_user(token)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    supa_user = getattr(auth_response, "user", None)
    if not supa_user:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    profile = (
        _admin_client.table("profiles")
        .select("id, role, org_id")
        .eq("id", supa_user.id)
        .single()
        .execute()
        .data
    )
    if not profile:
        raise HTTPException(status_code=403, detail="No profile associated with this account")

    return AuthedUser(
        id=supa_user.id,
        email=supa_user.email,
        role=profile.get("role", "worker"),
        org_id=profile.get("org_id"),
    )


async def require_admin(authorization: str | None = Header(default=None)) -> AuthedUser:
    user = await get_current_user(authorization)
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin role required")
    return user
