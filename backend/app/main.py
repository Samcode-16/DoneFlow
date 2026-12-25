import logging, os, time
import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()
log = logging.getLogger("uvicorn.error")
app = FastAPI(title="DoneFlow")
app.add_middleware(CORSMiddleware, allow_methods=["*"], allow_headers=["*"],
                   allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")])
live_calls = 0  # per process; resets on restart, not an account spending limit
SYSTEM = ("You are DoneFlow. Help plan tasks briefly, in the user's language. "
          "You cannot execute anything yet, so never say an action was done.")

class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=2000)

@app.get("/api/health")
def health():
    return {"ok": True, "live": os.getenv("SARVAM_ENABLED") == "true", "live_calls": live_calls}

@app.post("/api/chat")
async def chat(body: ChatIn):
    global live_calls
    if os.getenv("SARVAM_ENABLED") != "true":
        return {"reply": f"[MOCK] Received: {body.message}", "mock": True}
    if live_calls >= int(os.getenv("MAX_LIVE_CALLS", "50")):
        raise HTTPException(429, "Live call cap reached")
    live_calls += 1
    start = time.perf_counter()
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            r = await client.post(
                "https://api.sarvam.ai/v1/chat/completions",
                headers={"api-subscription-key": os.environ["SARVAM_API_KEY"]},
                json={"model": os.getenv("SARVAM_REASONING_MODEL", "sarvam-105b"),
                      "max_tokens": 2048,
                      "messages": [{"role": "system", "content": SYSTEM},
                                   {"role": "user", "content": body.message}]})
            r.raise_for_status()
        data = r.json()
        reply = data["choices"][0]["message"]["content"]
    except (httpx.HTTPError, KeyError, ValueError) as e:
        log.warning("sarvam failed: %s", type(e).__name__)
        raise HTTPException(502, "The AI service request failed")
    log.info("sarvam %.1fs usage=%s", time.perf_counter() - start, data.get("usage"))
    if not reply:
        raise HTTPException(502, "The AI returned no text")
    return {"reply": reply, "mock": False}
