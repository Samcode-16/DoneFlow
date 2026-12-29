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
    rows = await supabase.query("GET", "action_runs", user.token, params={
        "tool": f"eq.{TOOL}", "status": "in.(awaiting_approval,failed)", "order": "created_at.desc"})
    now = datetime.now(IST)
    def upcoming_card(row: dict) -> bool:
        start = datetime.fromisoformat(row["input"]["start"])
        return (start if start.tzinfo else start.replace(tzinfo=IST)) > now
    return [r for r in rows if upcoming_card(r)]  # meetings that already passed are hidden

async def check(user: User, events: list, meetings: list) -> list[str]:
    """Creates approval cards, skipping past or repeated ones and pointing out clashes."""
    def when(value: str) -> datetime:
        t = datetime.fromisoformat(value)
        return t if t.tzinfo else t.replace(tzinfo=IST)
    waiting = [r["input"] for r in await pending(user)] if events else []
    taken = [(m["title"], when(m["starts_at"]), m["event_id"]) for m in meetings]
    taken += [(w["title"], when(w["start"]), None) for w in waiting]
    lines = []
    for event in events:
        start, title = when(event["start"]), event["title"]
        if start <= datetime.now(IST):
            lines.append(f"That time has already passed: {title}")
            continue
        if any(w["title"].casefold() == title.casefold() and when(w["start"]) == start for w in waiting):
            lines.append(f"Already waiting for your approval: {title}")
            continue
        other = next((t for t, s, i in taken if s == start and (not i or i != event.get("event_id"))), None)
        if other:
            lines.append(f"Time clash: “{other}” is also at this time. Approve only if you want both.")
        await propose(user, event)
        taken.append((title, start, None))
    return lines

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

async def clashes(google: str, start: datetime, minutes: int, skip: str | None) -> list[str]:
    """Titles of timed events in the user's Google Calendar that overlap."""
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.get(EVENTS, headers={"Authorization": f"Bearer {google}"}, params={
                "timeMin": start.isoformat(), "timeMax": (start + timedelta(minutes=minutes)).isoformat(),
                "singleEvents": "true", "maxResults": "5"})
        r.raise_for_status()
        return [e.get("summary", "Untitled") for e in r.json().get("items", [])
                if e.get("id") != skip and "dateTime" in e.get("start", {})]
    except (httpx.HTTPError, ValueError):
        raise HTTPException(502, "Could not check your calendar, so nothing was added. Try again")

@router.post("/{run_id}/approve")
async def approve(run_id: UUID, event: Event, user: User = Depends(current_user)):
    google = await get_access_token(user.id)
    start = event.start if event.start.tzinfo else event.start.replace(tzinfo=IST)
    if start <= datetime.now(IST):
        raise HTTPException(422, "That time has already passed. Pick a later time")
    if event.event_id and not await supabase.query("GET", "calendar_events", user.token,
                                                   params={"google_id": f"eq.{event.event_id}"}):
        raise HTTPException(404, "That meeting was not created through DoneFlow")
    found = await clashes(google, start, event.minutes, event.event_id)
    if found:
        warning = (f"You already have “{found[0]}” around {start.astimezone(IST):%d %b, %H:%M}. "
                   "Press Approve again only if you want both")
        rows = await supabase.query("GET", "action_runs", user.token, params={"id": f"eq.{run_id}"})
        if rows and rows[0].get("result") != warning:  # first press warns, second confirms
            await move(user, run_id, {"result": warning})
            raise HTTPException(409, warning)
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
