import os
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from app.agents import agent
from app.api import activity, email, tasks_write
from app.database import supabase
from app.integrations import sarvam, tts

load_dotenv()
app = FastAPI(title="DoneFlow")
app.add_middleware(
    CORSMiddleware,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")],
)


@app.exception_handler(supabase.SupabaseError)
async def supabase_error_handler(_request: Request, error: supabase.SupabaseError):
    return JSONResponse(status_code=error.status, content={"detail": str(error)})


app.include_router(tasks_write.router)
app.include_router(email.router)
app.include_router(activity.router)


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


@app.get("/api/health")
def health():
    return {"ok": True, "live": sarvam.is_live(), "live_calls": sarvam.live_calls, "tts_enabled": tts.is_enabled()}


@app.post("/api/chat")
async def chat(body: ChatIn):
    try:
        return await agent.run(body.message)
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))
