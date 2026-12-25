"""Tiny Supabase REST client. It uses the user's token, so row security always applies."""
import os
import httpx


class SupabaseError(Exception):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status


def _config() -> tuple[str, str]:
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    anon_key = os.getenv("SUPABASE_ANON_KEY", "").strip()
    if not url or not anon_key:
        raise SupabaseError("Supabase is not configured", status=503)
    return url, anon_key


async def query(method: str, table: str, token: str, *, params=None, json=None) -> list[dict]:
    base_url, anon_key = _config()
    headers = {
        "apikey": anon_key,
        "Authorization": f"Bearer {token}",
        "Prefer": "return=representation",
    }
    url = f"{base_url}/rest/v1/{table}"
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.request(method, url, headers=headers, params=params, json=json)
        response.raise_for_status()
    except httpx.HTTPStatusError as error:
        status = 502 if error.response.status_code >= 500 else error.response.status_code
        raise SupabaseError("Database request failed", status=status) from error
    except httpx.HTTPError as error:
        raise SupabaseError("Database is temporarily unavailable", status=503) from error
    if not response.content:
        return []
    return response.json()
