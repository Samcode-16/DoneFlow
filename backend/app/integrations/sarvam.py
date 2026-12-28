import logging, os, re, time
import httpx

log = logging.getLogger("uvicorn.error")
live_calls = 0  # per server run, not an account spending limit
_CODEMIX_MODEL_RE = re.compile(r"^saaras:v([3-9]|\d{2,})(?:\.|$)")
_HINGLISH_LANG = "hi-IN"


def _supports_codemix(model: str) -> bool:
    """Saaras v3 and v4+ support mode='codemix'; older models do not."""
    return bool(_CODEMIX_MODEL_RE.match(model.strip().lower()))

class SarvamError(Exception):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status

def is_live() -> bool:
    return os.getenv("SARVAM_ENABLED") == "true"

def claim_live_call() -> None:
    global live_calls
    if live_calls >= int(os.getenv("MAX_LIVE_CALLS", "50")):
        raise SarvamError("Live call cap reached", 429)
    live_calls += 1

async def chat(messages: list, tools: list) -> dict:
    """One live call. Returns the assistant message."""
    claim_live_call()
    start = time.perf_counter()
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            r = await client.post(
                "https://api.sarvam.ai/v1/chat/completions",
                headers={"api-subscription-key": os.environ["SARVAM_API_KEY"]},
                json={"model": os.getenv("SARVAM_REASONING_MODEL", "sarvam-105b"),
                      "messages": messages, "tools": tools,
                      "tool_choice": "auto", "max_tokens": 2048,
                      "reasoning_effort": None})
            r.raise_for_status()
        data = r.json()
        message = data["choices"][0]["message"]
    except (httpx.HTTPError, KeyError, IndexError, ValueError) as e:
        log.warning("sarvam failed: %s", type(e).__name__)
        raise SarvamError("The AI service request failed")
    log.info("sarvam %.1fs usage=%s", time.perf_counter() - start, data.get("usage"))
    return message

async def _call_stt(
    audio: bytes,
    mime: str,
    model: str,
    mode: str,
    language_code: str | None = None,
) -> tuple[str, str | None]:
    """Perform one live Saaras STT request and return (transcript, detected_language_code)."""
    claim_live_call()
    start = time.perf_counter()
    data = {"model": model, "mode": mode}
    if language_code:
        data["language_code"] = language_code
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            r = await client.post(
                "https://api.sarvam.ai/speech-to-text",
                headers={"api-subscription-key": os.environ["SARVAM_API_KEY"]},
                data=data,
                files={"file": ("speech." + mime.split("/")[1], audio, mime)},
            )
            r.raise_for_status()
        payload = r.json()
        text = payload["transcript"]
        detected = payload.get("language_code")
    except (httpx.HTTPError, KeyError, ValueError) as e:
        log.warning("sarvam stt failed (mode=%s): %s", mode, type(e).__name__)
        raise SarvamError("Speech recognition failed")
    log.info(
        "sarvam stt %.1fs mode=%s lang=%s detected=%s audio_bytes=%d",
        time.perf_counter() - start,
        mode,
        language_code or "auto",
        detected or "unknown",
        len(audio),
    )
    return text, detected


async def transcribe(audio: bytes, mime: str, language: str | None = None) -> str:
    """One live speech-to-text call (up to 30 seconds).

    Uses Saaras codemix mode for Hindi/Hinglish so English words stay in Latin
    script while Hindi stays in Devanagari. Leaves Kannada, English, and other
    languages in standard transcribe mode.
    """
    model = os.getenv("SARVAM_STT_MODEL", "saaras:v4").strip() or "saaras:v4"
    codemix_ok = _supports_codemix(model)
    hint = (language or "").strip()
    is_auto = not hint or hint.lower() == "auto"

    if not is_auto:
        mode = "codemix" if hint == _HINGLISH_LANG and codemix_ok else "transcribe"
        text, _ = await _call_stt(audio, mime, model, mode=mode, language_code=hint)
        return text

    # Auto mode: keep standard transcribe for all languages (safe for Kannada & English).
    text, detected = await _call_stt(audio, mime, model, mode="transcribe", language_code="unknown")
    if detected == _HINGLISH_LANG and codemix_ok:
        try:
            cm_text, _ = await _call_stt(
                audio, mime, model, mode="codemix", language_code=_HINGLISH_LANG
            )
            if cm_text.strip():
                return cm_text
        except SarvamError as e:
            log.warning("sarvam codemix retry skipped, keeping transcribe output: %s", e)
    return text
