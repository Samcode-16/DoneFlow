from uuid import UUID
import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from app.api.auth import User, current_user
from app.database import supabase
from app.integrations import gmail, sarvam, translate
from app.services import approvals

router = APIRouter(prefix="/api/email", tags=["email"])


class Draft(BaseModel):
    recipient: str = Field(pattern=r"^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$")
    subject: str = Field(min_length=1, max_length=200, pattern=r"^[^\r\n]+$")
    body: str = Field(min_length=1, max_length=1000)  # translation model limit
    translate_to_english: bool = False

    @field_validator("subject", "body")
    @classmethod
    def non_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned


async def google_token(user: User = Depends(current_user)) -> str:
    # Teammate provides this in app/integrations/google_auth.py
    try:
        from app.integrations.google_auth import get_access_token
    except ModuleNotFoundError:
        raise HTTPException(503, "Google authentication is not configured yet")
    return await get_access_token(user.id)


@router.get("/drafts")
async def list_drafts(user: User = Depends(current_user)):
    return await supabase.query(
        "GET",
        "email_drafts",
        user.token,
        params={"order": "created_at.desc", "limit": "50"},
    )


@router.get("/drafts/{draft_id}")
async def get_draft(draft_id: UUID, user: User = Depends(current_user)):
    rows = await supabase.query("GET", "email_drafts", user.token, params={"id": f"eq.{draft_id}"})
    if not rows:
        raise HTTPException(404, "Draft not found")
    return rows[0]


async def translate_content(subject: str, body: str) -> tuple[str, str]:
    translated_subject = await translate.to_english(subject)
    clean_subject = " ".join(translated_subject.split())[:200] or subject
    translated_body = await translate.to_english(body)
    return clean_subject, translated_body


async def translate_existing_draft(draft_id: UUID | str, user: User, google: str) -> dict:
    rows = await supabase.query(
        "GET",
        "email_drafts",
        user.token,
        params={"id": f"eq.{draft_id}", "status": "eq.draft"},
    )
    if not rows:
        raise HTTPException(404, "Pending draft not found")
    d = rows[0]
    try:
        subject, body = await translate_content(d["subject"], d["body"])
    except sarvam.SarvamError as error:
        raise HTTPException(error.status, str(error))
    try:
        await gmail.update_draft(google, d["gmail_id"], d["recipient"], subject, body)
    except httpx.HTTPStatusError as error:
        status = 502 if error.response.status_code >= 500 else error.response.status_code
        raise HTTPException(status, "Gmail rejected the updated draft")
    except httpx.HTTPError:
        raise HTTPException(503, "Gmail is temporarily unavailable")
    updated = await supabase.query(
        "PATCH",
        "email_drafts",
        user.token,
        params={"id": f"eq.{draft_id}", "status": "eq.draft"},
        json={"subject": subject, "body": body},
    )
    if not updated:
        raise HTTPException(409, "Draft was already handled")
    return updated[0]


@router.post("/drafts")
async def create(draft: Draft, user: User = Depends(current_user), google: str = Depends(google_token)):
    try:
        if draft.translate_to_english:
            subject, body = await translate_content(draft.subject, draft.body)
        else:
            subject, body = draft.subject, draft.body
    except sarvam.SarvamError as error:
        raise HTTPException(error.status, str(error))
    try:
        gmail_id = await gmail.create_draft(google, draft.recipient, subject, body)
    except httpx.HTTPStatusError as error:
        status = 502 if error.response.status_code >= 500 else error.response.status_code
        raise HTTPException(status, "Gmail rejected the draft")
    except httpx.HTTPError:
        raise HTTPException(503, "Gmail is temporarily unavailable")
    rows = await supabase.query(
        "POST",
        "email_drafts",
        user.token,
        json={"gmail_id": gmail_id, "recipient": draft.recipient, "subject": subject, "body": body},
    )
    return rows[0]  # the user reviews this exact text before approving


@router.post("/drafts/{draft_id}/approve-and-send")
async def send(draft_id: UUID, user: User = Depends(current_user), google: str = Depends(google_token)):
    # Claim the draft in one update, so a double click cannot send it twice.
    rows = await supabase.query(
        "PATCH",
        "email_drafts",
        user.token,
        params={"id": f"eq.{draft_id}", "status": "eq.draft"},
        json={"status": "sending"},
    )
    if not rows:
        raise HTTPException(409, "Draft not found or already handled")
    d = rows[0]
    run = await approvals.start_approved_action(
        user.token,
        "send_email",
        {"to": d["recipient"], "subject": d["subject"]},
        decision="approved",
    )

    status, result = "uncertain", "Check Gmail's Sent folder before trying again"
    try:
        await gmail.send_draft(google, d["gmail_id"], d["recipient"], d["subject"], d["body"])
        status, result = "sent", "Email sent"
    except httpx.HTTPStatusError as error:
        if error.response.status_code < 500:
            status, result = "failed", "Gmail rejected the email"
    except httpx.HTTPError:
        pass  # network problem: we cannot know whether it was sent

    await supabase.query("PATCH", "email_drafts", user.token, params={"id": f"eq.{draft_id}"}, json={"status": status})
    await approvals.finish_action(user.token, run["id"], completed=(status == "sent"), result=result)
    return {"status": status, "message": result}


@router.post("/drafts/{draft_id}/reject")
async def reject(draft_id: UUID, user: User = Depends(current_user)):
    # Claim the draft in one update, so it cannot be rejected and sent concurrently.
    rows = await supabase.query(
        "PATCH",
        "email_drafts",
        user.token,
        params={"id": f"eq.{draft_id}", "status": "eq.draft"},
        json={"status": "rejected"},
    )
    if not rows:
        raise HTTPException(409, "Draft not found or already handled")
    d = rows[0]
    await approvals.record_rejected_action(
        user.token,
        "send_email",
        {"to": d["recipient"], "subject": d["subject"]},
        reason="Rejected by user",
    )
    return {"status": "rejected", "message": "Draft rejected. Email was not sent"}
