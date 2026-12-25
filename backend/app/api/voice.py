from fastapi import APIRouter, Depends, HTTPException, Request
from app.api.auth import User, current_user
from app.integrations import sarvam

router = APIRouter(prefix="/api/voice", tags=["voice"])
MAX_BYTES = 3_000_000

@router.post("")
async def voice(request: Request, user: User = Depends(current_user)):
    mime = request.headers.get("content-type", "").split(";")[0]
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
    try:
        text = await sarvam.transcribe(bytes(audio), mime)
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))
    if not text.strip():
        raise HTTPException(422, "No speech was detected")
    return {"text": text, "mock": False}
