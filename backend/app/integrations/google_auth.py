import os, secrets
from urllib.parse import urlencode
import httpx
from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from fastapi.responses import RedirectResponse
from app.api.auth import User, current_user

router = APIRouter(prefix="/api/google", tags=["google"])
SCOPES = ("https://www.googleapis.com/auth/calendar.events "
          "https://www.googleapis.com/auth/gmail.compose")

def env(name: str) -> str:
    value = os.getenv(name, "")
    if not value:
        raise HTTPException(503, f"{name} is not configured")
    return value

def box() -> Fernet:
    return Fernet(env("TOKEN_ENCRYPTION_KEY").encode())

async def token_row(method: str, **kwargs) -> list:
    """The integrations table is reachable only with the backend's secret key."""
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.request(method, env("SUPABASE_URL").rstrip("/") + "/rest/v1/integrations",
            headers={"apikey": env("SUPABASE_SECRET_KEY"), "Prefer": "resolution=merge-duplicates"}, **kwargs)
    if r.is_error:
        raise HTTPException(502, "Could not access the Google connection")
    return r.json() if r.content else []

async def google_token(data: dict) -> dict:
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.post("https://oauth2.googleapis.com/token", data={
            **data, "client_id": env("GOOGLE_CLIENT_ID"), "client_secret": env("GOOGLE_CLIENT_SECRET")})
    if r.is_error:
        raise HTTPException(409, "Google connection failed or expired. Connect Google again")
    return r.json()

async def get_access_token(user_id: str) -> str:
    rows = await token_row("GET", params={"user_id": f"eq.{user_id}"})
    if not rows:
        raise HTTPException(409, "Connect Google first")
    refresh = box().decrypt(rows[0]["encrypted_token"].encode()).decode()
    return (await google_token({"grant_type": "refresh_token", "refresh_token": refresh}))["access_token"]

@router.get("/status")
async def status(user: User = Depends(current_user)):
    return {"connected": bool(await token_row("GET", params={"user_id": f"eq.{user.id}"}))}

@router.post("/connect")
async def connect(response: Response, user: User = Depends(current_user)):
    nonce = secrets.token_urlsafe(16)
    # The cookie ties the callback to the browser that started it.
    response.set_cookie("g_nonce", nonce, max_age=600, httponly=True, samesite="lax")
    query = {"client_id": env("GOOGLE_CLIENT_ID"), "redirect_uri": env("GOOGLE_REDIRECT_URI"),
             "response_type": "code", "scope": SCOPES, "access_type": "offline", "prompt": "consent",
             "state": box().encrypt(f"{user.id}|{nonce}".encode()).decode()}
    return {"url": "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(query)}

@router.get("/callback")
async def callback(state: str = "", code: str = "", g_nonce: str = Cookie(default="")):
    try:
        user_id, nonce = box().decrypt(state.encode(), ttl=600).decode().split("|")
    except (InvalidToken, ValueError):
        raise HTTPException(400, "Sign-in expired. Try again")
    if not code or not g_nonce or nonce != g_nonce:
        raise HTTPException(400, "Google sign-in was not completed")
    tokens = await google_token({"grant_type": "authorization_code", "code": code,
                                 "redirect_uri": env("GOOGLE_REDIRECT_URI")})
    if "refresh_token" not in tokens:
        raise HTTPException(400, "Google did not grant offline access. Try again")
    await token_row("POST", params={"on_conflict": "user_id"}, json={
        "user_id": user_id, "encrypted_token": box().encrypt(tokens["refresh_token"].encode()).decode()})
    return RedirectResponse("/")
