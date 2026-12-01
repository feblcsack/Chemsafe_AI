"""
Single shared Supabase service-role client.

Every router used to build its own client from the same env vars (eight
identical clients, each with its own HTTP connection pool). They now import
this one. It stays `None` when the env vars are missing so the app still
boots (e.g. a first Railway deploy before variables are set); endpoints that
need the database call `require_db()` and get a clear 503 instead.
"""
import os

from fastapi import HTTPException
from supabase import Client, create_client

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY")

supabase: Client | None = (
    create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
    if SUPABASE_URL and SUPABASE_SERVICE_KEY
    else None
)


def require_db() -> Client:
    if supabase is None:
        raise HTTPException(503, "Backend is not configured")
    return supabase
