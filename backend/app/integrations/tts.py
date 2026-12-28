"""Sarvam text-to-speech. Model and endpoint come from .env and are never committed."""
import logging
import os
import time
import httpx
from app.integrations import sarvam
from app.services.localize import SUPPORTED_LANGUAGES

log = logging.getLogger("uvicorn.error")

SUPPORTED_TTS_LANGUAGES = frozenset(SUPPORTED_LANGUAGES)


class TTSError(Exception):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status


def is_enabled() -> bool:
    return os.getenv("SARVAM_TTS_ENABLED", "false").lower() == "true"


async def speak(text: str, language: str) -> str:
    """Return base64 audio."""
    if not is_enabled():
        raise TTSError("Text-to-speech is disabled", status=503)
    url = os.getenv("SARVAM_TTS_URL", "").strip()
    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    model = os.getenv("SARVAM_TTS_MODEL", "").strip()
    # Optional per-language voice, e.g. SARVAM_TTS_SPEAKER_KN / _BN / _TA / _OD, else the default one.
    speaker = (os.getenv(f"SARVAM_TTS_SPEAKER_{language[:2].upper()}")
               or os.getenv("SARVAM_TTS_SPEAKER", "")).strip()
    if not all((url, api_key, model, speaker)):
        raise TTSError("Text-to-speech is not configured", status=503)
    if language not in SUPPORTED_TTS_LANGUAGES:
        raise TTSError(f"Unsupported language: {language}", status=422)
    try:
        sarvam.claim_live_call()
    except sarvam.SarvamError as error:
        raise TTSError(str(error), status=error.status) from error
    start = time.perf_counter()
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                url,
                headers={"api-subscription-key": api_key},
                json={
                    "text": text,
                    "target_language_code": language,
                    "model": model,
                    "speaker": speaker,
                },
            )
            response.raise_for_status()
        audio = response.json()["audios"][0]
    except (httpx.HTTPError, KeyError, IndexError, ValueError) as error:
        log.warning("sarvam tts failed: %s", type(error).__name__)
        raise TTSError("Text-to-speech request failed") from error
    log.info("sarvam tts %.1fs model=%s lang=%s chars=%d",
             time.perf_counter() - start, model, language, len(text))
    return audio
