import os
import re
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from app.api.auth import User
from app.integrations import doc_ai, sarvam
from app.services.localize import SUPPORTED_LANGUAGES
from app.services.quota import limited_user

router = APIRouter(prefix="/api/documents", tags=["documents"])

MAX_BYTES = 10 * 1024 * 1024  # 10 MB
ALLOWED_TYPES = frozenset({"application/pdf", "image/png", "image/jpeg"})
ALLOWED_LANGUAGES = frozenset(SUPPORTED_LANGUAGES)
_UNSAFE_NAME_RE = re.compile(r'[\r\n"\\/:*?<>|]+')


def _safe_filename(name: str) -> str:
    base = os.path.basename((name or "").replace("\\", "/")).strip()
    cleaned = _UNSAFE_NAME_RE.sub("_", base).strip(" ._")
    return cleaned[:120] or "document"


@router.post("/parse")
async def parse(
    request: Request,
    filename: str = Query("document", max_length=150),
    language: str | None = Query(None, max_length=16),
    user: User = Depends(limited_user),
):
    mime = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if mime not in ALLOWED_TYPES:
        raise HTTPException(415, "Unsupported document type. Use PDF, PNG, or JPG.")
    content = bytearray()
    async for chunk in request.stream():
        content += chunk
        if len(content) > MAX_BYTES:
            raise HTTPException(413, "Document is too large (max 10 MB).")
    if not content:
        raise HTTPException(422, "Document file is empty.")

    clean_name = _safe_filename(filename)
    lang = language.strip() if language and language.strip() in ALLOWED_LANGUAGES else None
    try:
        text, truncated, mock = await doc_ai.parse_document(bytes(content), clean_name, mime, language=lang)
    except sarvam.SarvamError as error:
        raise HTTPException(error.status, str(error))
    return {"filename": clean_name, "text": text, "truncated": truncated, "mock": mock}
