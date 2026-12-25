"""Sarvam Translate: write in your own language, send the email in English."""
import os
import httpx
from app.integrations import sarvam


async def to_english(text: str) -> str:
    if not sarvam.is_live():
        return text
    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    if not api_key:
        raise sarvam.SarvamError("Translation service is not configured", status=503)
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                "https://api.sarvam.ai/translate",
                headers={"api-subscription-key": api_key},
                json={
                    "input": text,
                    "source_language_code": "auto",
                    "target_language_code": "en-IN",
                    "model": "mayura:v1",
                    "mode": "formal",
                },
            )
            response.raise_for_status()
        return response.json()["translated_text"]
    except (httpx.HTTPError, KeyError, ValueError) as error:
        raise sarvam.SarvamError("Translation failed") from error
