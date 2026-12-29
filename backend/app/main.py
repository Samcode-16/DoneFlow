from typing import Literal
import os
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from app.agents import agent
from app.api import activity, calendar, documents, email, tasks_read, tasks_write, voice
from app.agents import actions
from app.services.quota import limited_user
from app.api.auth import User, current_user
from app.database import supabase
from app.services.localize import localize
from app.integrations import google_auth, sarvam, tts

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


app.include_router(tasks_read.router)
app.include_router(tasks_write.router)
app.include_router(email.router)
app.include_router(activity.router)
app.include_router(voice.router)
app.include_router(calendar.router)
app.include_router(documents.router)
app.include_router(google_auth.router)


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=2000)


class DocumentIn(BaseModel):
    filename: str = Field(min_length=1, max_length=150)
    text: str = Field(min_length=1, max_length=8000)


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    history: list[Turn] = Field(default_factory=list, max_length=6)
    document: DocumentIn | None = None


@app.get("/api/health")
def health():
    return {
        "ok": True,
        "live": sarvam.is_live(),
        "live_calls": sarvam.live_calls,
        "tts_enabled": tts.is_enabled(),
        "doc_ai_enabled": sarvam.is_live(),
    }


@app.post("/api/chat")
async def chat(body: ChatIn, user: User = Depends(limited_user)):
    # Login is required, so strangers cannot spend credits.
    try:
        rows = await tasks_read.list_tasks(user)
        pending = [t for t in rows if t.get("status") != "completed"]
        meetings = [{"event_id": m["google_id"], "title": m["title"], "starts_at": m["starts_at"]}
                    for m in await calendar.upcoming(user)]
        drafts = [d for d in await email.list_drafts(user) if d.get("status") == "draft"]
        doc = body.document.model_dump() if body.document else None
        result = await agent.run(
            body.message,
            [t.model_dump() for t in body.history],
            pending,
            meetings,
            drafts,
            doc,
        )
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))
    # Do not save a task that is already unfinished with the same title and date.
    seen = {(t["title"].strip().casefold(), t.get("due_date")) for t in pending}
    fresh, skipped = [], []
    for task in result["tasks"]:
        key = (task["title"].strip().casefold(), task.get("due_date"))
        (skipped if key in seen else fresh).append(task)
        seen.add(key)
    if result["tasks"]:
        head, _, _ = result["reply"].partition("Proposed tasks (not saved yet):")
        lines_saved = [f"- {t['title']} (due: {t['due_date'] or 'not set'}, {t['priority']})" for t in fresh]
        if fresh:
            await tasks_read.save(user, fresh)
            lines_saved.insert(0, "Saved tasks:")
        lines_saved += [f"Already on your list: {t['title']}" for t in skipped]
        result["reply"] = head + "\n".join(lines_saved)
        result["tasks"] = fresh
    notes = await calendar.check(user, result["events"], meetings)
    lines, result["deletes"] = await actions.execute(user, result.pop("actions"), pending, drafts)
    result["reply"] = "\n".join(filter(None, [result["reply"], *notes, *lines]))
    result["reply"] = localize(result["reply"], body.message)
    return result
