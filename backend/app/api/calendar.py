from datetime import datetime, timedelta, timezone
from uuid import UUID
import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from app.api.auth import User, current_user
from app.database import supabase
from app.integrations.google_auth import get_access_token

router = APIRouter(prefix="/api/calendar", tags=["calendar"])
EVENTS = "https://www.googleapis.com/calendar/v3/calendars/primary/events"
TOOL = "schedule_calendar_event"
IST = timezone(timedelta(hours=5, minutes=30))

class Event(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    start: datetime
    minutes: int = Field(30, ge=5, le=480)
    event_id: str | None = Field(None, pattern=r"^[0-9a-f]{32}$")  # set when rescheduling

async def propose(user: User, event: dict):
    await supabase.query("POST", "action_runs", user.token,
                         json={"tool": TOOL, "input": event, "status": "awaiting_approval"})

@router.get("/upcoming")
async def upcoming(user: User = Depends(current_user)):
    """Events created through DoneFlow that have not started yet."""
    return await supabase.query("GET", "calendar_events", user.token, params={
        "starts_at": f"gte.{datetime.now(IST).isoformat()}", "order": "starts_at.asc", "limit": "20"})

@router.get("/pending")
async def pending(user: User = Depends(current_user)):
    return await supabase.query("GET", "action_runs", user.token, params={
        "tool": f"eq.{TOOL}", "status": "in.(awaiting_approval,failed)", "order": "created_at.desc"})

async def move(user: User, run_id: UUID, data: dict):
    # One conditional update, so a double click cannot run the action twice.
    rows = await supabase.query("PATCH", "action_runs", user.token, json=data, params={
        "id": f"eq.{run_id}", "tool": f"eq.{TOOL}", "status": "in.(awaiting_approval,failed)"})
    if not rows:
        raise HTTPException(409, "Already handled")

@router.post("/{run_id}/reject")
async def reject(run_id: UUID, user: User = Depends(current_user)):
    await move(user, run_id, {"status": "rejected", "result": "Rejected by user"})
    return {"message": "Rejected. Nothing was added"}

@router.post("/{run_id}/approve")
async def approve(run_id: UUID, event: Event, user: User = Depends(current_user)):
    google = await get_access_token(user.id)
    start = event.start if event.start.tzinfo else event.start.replace(tzinfo=IST)
    if start <= datetime.now(IST):
        raise HTTPException(422, "That time has already passed. Pick a later time")
    if event.event_id and not await supabase.query("GET", "calendar_events", user.token,
                                                   params={"google_id": f"eq.{event.event_id}"}):
        raise HTTPException(404, "That meeting was not created through DoneFlow")
    await move(user, run_id, {"status": "running", "input": event.model_dump(mode="json")})
    try:
        await supabase.query("POST", "approvals", user.token, json={"action_id": str(run_id), "decision": "approved"})
    except supabase.SupabaseError as e:
        if e.status != 409:  # 409 means this is a retry
            raise
    target = event.event_id or run_id.hex
    body = {"id": target, "summary": event.title, "start": {"dateTime": start.isoformat()},
            "end": {"dateTime": (start + timedelta(minutes=event.minutes)).isoformat()}}
    ok, message = False, "Calendar request failed. You can retry"
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            headers = {"Authorization": f"Bearer {google}"}
            if event.event_id:
                r = await client.patch(f"{EVENTS}/{target}", headers=headers, json=body)
            else:
                r = await client.post(EVENTS, headers=headers, json=body)
        if r.status_code == 409:  # our fixed ID already exists, so no duplicate is made
            ok, message = True, "This event was already created. Check its details in your calendar"
        elif r.is_success and r.json().get("id") == target:
            ok, message = True, ("Meeting updated in Google Calendar" if event.event_id
                                 else "Event added to Google Calendar")
    except (httpx.HTTPError, ValueError):
        pass
    await supabase.query("PATCH", "action_runs", user.token, params={"id": f"eq.{run_id}"},
                         json={"status": "completed" if ok else "failed", "result": message})
    if ok:
        row = {"title": event.title, "starts_at": start.isoformat()}
        if event.event_id:
            await supabase.query("PATCH", "calendar_events", user.token, json=row,
                                 params={"google_id": f"eq.{target}"})
        else:
            await supabase.query("POST", "calendar_events", user.token, json={"google_id": target, **row})
    return {"message": message}
