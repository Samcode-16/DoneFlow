from fastapi import APIRouter, Depends, HTTPException, Query, Request
from app.services.quota import limited_user
from app.api.auth import User, current_user
from app.integrations import sarvam
from app.services.localize import SUPPORTED_LANGUAGES

router = APIRouter(prefix="/api/voice", tags=["voice"])
MAX_BYTES = 3_000_000
ALLOWED_LANGUAGES = frozenset(SUPPORTED_LANGUAGES)

@router.post("")
async def voice(
    request: Request,
    language: str | None = Query(None, max_length=16),
    user: User = Depends(limited_user),
):
    mime = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if mime not in {"audio/webm", "audio/ogg", "audio/mp4", "audio/wav"}:
        raise HTTPException(415, "Unsupported audio type")
    audio = bytearray()
    async for chunk in request.stream():
        audio += chunk
        if len(audio) > MAX_BYTES:
            raise HTTPException(413, "Recording is too large")
    if not audio:
        raise HTTPException(422, "Recording is empty")
    if not sarvam.is_live():
        return {"text": "[MOCK] Finish my proposal tomorrow", "mock": True}
    hint = language.strip() if language and language.strip() in ALLOWED_LANGUAGES else None
    try:
        text = await sarvam.transcribe(bytes(audio), mime, language=hint)
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))
    if not text.strip():
        raise HTTPException(422, "No speech was detected")
    return {"text": text, "mock": False}
