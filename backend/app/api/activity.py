from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.services.quota import limited_user
from app.api.auth import User, current_user
from app.database import supabase
from app.integrations import tts

router = APIRouter(prefix="/api", tags=["activity"])


class Speech(BaseModel):
    text: str = Field(min_length=1, max_length=500)  # short replies save credits
    language: str = Field(default="en-IN", pattern=r"^[a-z]{2}-[A-Z]{2}$")


@router.get("/activity")
async def activity(user: User = Depends(current_user)):
    return await supabase.query("GET", "action_runs", user.token, params={"order": "created_at.desc", "limit": "50"})


@router.post("/speech")
async def speech(request: Speech, user: User = Depends(limited_user)):
    try:
        return {"audio": await tts.speak(request.text, request.language)}
    except tts.TTSError as error:
        raise HTTPException(error.status, str(error))
