import os
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from app.agents import agent
from app.integrations import sarvam

load_dotenv()
app = FastAPI(title="DoneFlow")
app.add_middleware(CORSMiddleware, allow_methods=["*"], allow_headers=["*"],
                   allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")])

class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=2000)

@app.get("/api/health")
def health():
    return {"ok": True, "live": sarvam.is_live(), "live_calls": sarvam.live_calls}

@app.post("/api/chat")
async def chat(body: ChatIn):
    try:
        return await agent.run(body.message)
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))
