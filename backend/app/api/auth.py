import os
from dataclasses import dataclass
import httpx
from fastapi import Header, HTTPException


@dataclass
class User:
    id: str
    token: str


async def current_user(authorization: str = Header(default="")) -> User:
    """Ask Supabase who owns this token. Never trust a user ID sent in the request."""
    parts = authorization.strip().split(None, 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise HTTPException(401, "Please log in")
    token = parts[1].strip()
    supabase_url = os.getenv("SUPABASE_URL", "").rstrip("/")
    anon_key = os.getenv("SUPABASE_ANON_KEY", "").strip()
    if not supabase_url or not anon_key:
        raise HTTPException(503, "Authentication service is not configured")
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(
                f"{supabase_url}/auth/v1/user",
                headers={"apikey": anon_key, "Authorization": f"Bearer {token}"},
            )
    except httpx.HTTPError:
        raise HTTPException(503, "Authentication service is unavailable")
        if response.status_code != 200:
            print("AUTH FAIL", response.status_code, response.text[:200], supabase_url, flush=True)
            raise HTTPException(401, "Session expired, please log in again")
    try:
        user_id = response.json()["id"]
    except (ValueError, KeyError, TypeError):
        raise HTTPException(502, "Invalid authentication response")
    return User(id=user_id, token=token)
