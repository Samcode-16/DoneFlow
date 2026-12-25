import logging, os, time
import httpx

log = logging.getLogger("uvicorn.error")
live_calls = 0  # per server run, not an account spending limit

class SarvamError(Exception):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status

def is_live() -> bool:
    return os.getenv("SARVAM_ENABLED") == "true"

async def chat(messages: list, tools: list) -> dict:
    """One live call. Returns the assistant message."""
    global live_calls
    if live_calls >= int(os.getenv("MAX_LIVE_CALLS", "50")):
        raise SarvamError("Live call cap reached", 429)
    live_calls += 1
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
