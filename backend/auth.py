"""
Auth dependencies for FastAPI routes.

The backend executes every query with the Supabase SERVICE-ROLE key, which
bypasses RLS, so it must never trust identity fields from the request body
(worker_id, sent_by, org_id, created_by, ...). These dependencies verify the
Supabase-issued JWT the frontend gets from `supabase.auth.getSession()` and
resolve the real user, role and org from the `profiles` table.

    from auth import require_admin, require_user, AuthedUser

    @router.post("")
    async def create(..., admin: AuthedUser = Depends(require_admin)):
        ...  # use admin.id / admin.org_id, never the body

Browser contexts that cannot set headers (an <img> MJPEG stream, a
WebSocket) pass the same access token as a `token` query parameter and call
`user_from_token()` directly.

Verification costs two Supabase round-trips (auth.get_user + profile read).
Device cameras post a frame roughly every second, so verified users are
cached briefly, keyed by a hash of the token. The TTL is far shorter than a
Supabase access token's lifetime, so a revoked role takes effect within it.
"""
import asyncio
import hashlib
import time
from dataclasses import dataclass

from fastapi import Header, HTTPException

from db import supabase

_CACHE_TTL_S = 60.0
_CACHE_MAX = 512
_cache: dict[str, tuple[float, "AuthedUser"]] = {}


@dataclass(frozen=True)
class AuthedUser:
    id: str
    email: str | None
    role: str  # "admin" | "worker"
    org_id: str | None

    @property
    def is_admin(self) -> bool:
        return self.role == "admin"


def _extract_bearer(authorization: str | None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    return authorization.split(" ", 1)[1].strip()


def _verify_sync(token: str) -> AuthedUser:
    try:
        auth_response = supabase.auth.get_user(token)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    supa_user = getattr(auth_response, "user", None)
    if not supa_user:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    rows = (
        supabase.table("profiles")
        .select("id, role, org_id")
        .eq("id", supa_user.id)
        .limit(1)
        .execute()
        .data
    )
    if not rows:
        raise HTTPException(status_code=403, detail="No profile associated with this account")
    profile = rows[0]

    return AuthedUser(
        id=supa_user.id,
        email=supa_user.email,
        role=profile.get("role") or "worker",
        org_id=profile.get("org_id"),
    )


async def user_from_token(token: str | None) -> AuthedUser:
    if supabase is None:
        raise HTTPException(status_code=503, detail="Backend is not configured")
    if not token:
        raise HTTPException(status_code=401, detail="Missing bearer token")

    key = hashlib.sha256(token.encode()).hexdigest()
    now = time.monotonic()
    hit = _cache.get(key)
    if hit and hit[0] > now:
        return hit[1]

    # supabase-py is synchronous; keep it off the event loop.
    user = await asyncio.to_thread(_verify_sync, token)

    if len(_cache) >= _CACHE_MAX:
        for k in [k for k, (exp, _) in _cache.items() if exp <= now] or list(_cache)[:64]:
            _cache.pop(k, None)
    _cache[key] = (now + _CACHE_TTL_S, user)
    return user


async def require_user(authorization: str | None = Header(default=None)) -> AuthedUser:
    return await user_from_token(_extract_bearer(authorization))


# Kept for compatibility with existing imports.
get_current_user = require_user


async def require_admin(authorization: str | None = Header(default=None)) -> AuthedUser:
    user = await require_user(authorization)
    if not user.is_admin:
        raise HTTPException(status_code=403, detail="Admin role required")
    return user


def ensure_org_access(user: AuthedUser, org_id: str | None) -> None:
    """Raise 403 unless the resource's org is the caller's org."""
    if not org_id or user.org_id != org_id:
        raise HTTPException(status_code=403, detail="Not allowed for this organization")
