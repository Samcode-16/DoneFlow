"""Sarvam Document AI (/doc-ai/v1) integration for parsing PDFs and images."""
import asyncio
import io
import logging
import os
import time
import zipfile
import httpx
from app.integrations import sarvam

log = logging.getLogger("uvicorn.error")

BASE_URL = "https://api.sarvam.ai/doc-ai/v1"
MAX_TEXT_CHARS = 8000
POLL_INTERVAL_SECONDS = 2.0
MAX_WAIT_SECONDS = 45.0


def _extract_from_json(payload: object) -> str:
    if isinstance(payload, str):
        return payload
    if isinstance(payload, list):
        parts = [_extract_from_json(item) for item in payload]
        return "\n\n".join(p for p in parts if p.strip())
    if isinstance(payload, dict):
        for key in ("markdown", "md", "text", "content", "output"):
            val = payload.get(key)
            if isinstance(val, str) and val.strip():
                return val
        for key in ("pages", "results", "data", "blocks", "documents"):
            val = payload.get(key)
            if isinstance(val, (list, dict)):
                extracted = _extract_from_json(val)
                if extracted.strip():
                    return extracted
    return ""


def _extract_from_zip(raw: bytes) -> str:
    chunks: list[str] = []
    with zipfile.ZipFile(io.BytesIO(raw)) as zf:
        names = sorted(
            n for n in zf.namelist()
            if not n.endswith("/") and n.lower().endswith((".md", ".txt"))
        )
        for name in names:
            chunks.append(zf.read(name).decode("utf-8", errors="replace"))
    return "\n\n".join(c.strip() for c in chunks if c.strip())


def _extract_result_text(response: httpx.Response) -> str:
    content_type = response.headers.get("content-type", "").split(";")[0].strip().lower()
    if content_type in {"application/zip", "application/x-zip-compressed"} or response.content[:2] == b"PK":
        return _extract_from_zip(response.content)
    if "json" in content_type:
        return _extract_from_json(response.json())
    return response.text


async def parse_document(
    content: bytes,
    filename: str,
    mime_type: str,
    language: str | None = None,
) -> tuple[str, bool, bool]:
    """Parse a PDF or image with Sarvam Document AI.

    Returns (text, truncated, is_mock).
    """
    if not sarvam.is_live():
        return (
            f"[MOCK] Parsed text from {filename}. "
            "Enable SARVAM_ENABLED=true to extract real content with Sarvam Document AI.",
            False,
            True,
        )

    api_key = os.getenv("SARVAM_API_KEY", "").strip()
    if not api_key:
        raise sarvam.SarvamError("Document AI is not configured", status=503)

    sarvam.claim_live_call()
    headers = {"api-subscription-key": api_key}
    form_data: dict[str, str] = {"output_format": "md"}
    if language:
        form_data["language"] = language

    start = time.perf_counter()
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            submit = await client.post(
                f"{BASE_URL}/job/parse",
                headers=headers,
                files={"file": (filename, content, mime_type)},
                data=form_data,
            )
            submit.raise_for_status()
            job_id = submit.json().get("job_id")
            if not job_id:
                raise sarvam.SarvamError("Document AI did not return a job ID")

            deadline = time.monotonic() + MAX_WAIT_SECONDS
            while True:
                status_res = await client.get(f"{BASE_URL}/job/{job_id}/status", headers=headers)
                status_res.raise_for_status()
                state = str(status_res.json().get("job_state", "")).strip().lower()
                if state in {"completed", "done", "succeeded"}:
                    break
                if state in {"failed", "cancelled", "canceled", "error"}:
                    raise sarvam.SarvamError("Document AI could not read this file")
                if time.monotonic() >= deadline:
                    raise sarvam.SarvamError(
                        "Document reading timed out. Try a smaller or clearer file.",
                        status=504,
                    )
                await asyncio.sleep(POLL_INTERVAL_SECONDS)

            result_res = await client.get(
                f"{BASE_URL}/job/{job_id}/results",
                headers=headers,
                params={"format": "md"},
            )
            result_res.raise_for_status()
            text = _extract_result_text(result_res).strip()
    except sarvam.SarvamError:
        raise
    except (httpx.HTTPError, ValueError, KeyError, zipfile.BadZipFile) as error:
        log.warning("sarvam doc-ai failed: %s", type(error).__name__)
        raise sarvam.SarvamError("Could not process the document") from error

    if not text:
        raise sarvam.SarvamError("No readable text was found in this file", status=422)

    truncated = len(text) > MAX_TEXT_CHARS
    if truncated:
        text = text[:MAX_TEXT_CHARS]
    log.info(
        "sarvam doc-ai %.1fs file=%s chars=%d truncated=%s",
        time.perf_counter() - start,
        filename,
        len(text),
        truncated,
    )
    return text, truncated, False
