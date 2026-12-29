import os
import re
from uuid import UUID
import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field, field_validator
from app.api.auth import User, current_user
from app.database import supabase
from app.integrations import gmail, sarvam, translate
from app.services import approvals

router = APIRouter(prefix="/api/email", tags=["email"])
MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024  # 10 MB total per draft
ALLOWED_ATTACHMENT_TYPES = frozenset({
    "application/pdf",
    "image/png",
    "image/jpeg",
    "text/plain",
    "text/csv",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
})
_UNSAFE_NAME_RE = re.compile(r'[\r\n"\\/:*?<>|]+')


def _safe_filename(name: str) -> str:
    base = os.path.basename((name or "").replace("\\", "/")).strip()
    cleaned = _UNSAFE_NAME_RE.sub("_", base).strip(" ._")
    return cleaned[:120] or "attachment"


def _format_attachments(items: list[gmail.Attachment]) -> list[dict]:
    return [
        {"filename": fn, "mime_type": mt, "size": len(data)}
        for fn, mt, data in items
    ]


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
        existing_attachments = await gmail.get_draft_attachments(google, d["gmail_id"])
    except httpx.HTTPStatusError as error:
        if error.response.status_code == 404:
            existing_attachments = []
        else:
            status = 502 if error.response.status_code >= 500 else error.response.status_code
            raise HTTPException(status, "Could not read draft attachments")
    except httpx.HTTPError:
        raise HTTPException(503, "Gmail is temporarily unavailable")
    try:
        await gmail.update_draft(google, d["gmail_id"], d["recipient"], subject, body, existing_attachments)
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


@router.get("/drafts/{draft_id}/attachments")
async def list_attachments(draft_id: UUID, user: User = Depends(current_user), google: str = Depends(google_token)):
    rows = await supabase.query("GET", "email_drafts", user.token, params={"id": f"eq.{draft_id}"})
    if not rows:
        raise HTTPException(404, "Draft not found")
    try:
        items = await gmail.get_draft_attachments(google, rows[0]["gmail_id"])
    except httpx.HTTPStatusError as error:
        if error.response.status_code == 404:
            return []
        status = 502 if error.response.status_code >= 500 else error.response.status_code
        raise HTTPException(status, "Could not read draft attachments")
    except httpx.HTTPError:
        raise HTTPException(503, "Gmail is temporarily unavailable")
    return _format_attachments(items)


@router.post("/drafts/{draft_id}/attachments")
async def add_attachment(
    draft_id: UUID,
    request: Request,
    filename: str = Query("attachment", max_length=150),
    user: User = Depends(current_user),
    google: str = Depends(google_token),
):
    rows = await supabase.query(
        "GET",
        "email_drafts",
        user.token,
        params={"id": f"eq.{draft_id}", "status": "eq.draft"},
    )
    if not rows:
        raise HTTPException(404, "Pending draft not found")
    mime = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if mime not in ALLOWED_ATTACHMENT_TYPES:
        raise HTTPException(415, "Unsupported attachment type. Use PDF, PNG, JPG, TXT, CSV, or DOCX.")
    content = bytearray()
    async for chunk in request.stream():
        content += chunk
        if len(content) > MAX_ATTACHMENT_BYTES:
            raise HTTPException(413, "Attachment is too large (max 10 MB).")
    if not content:
        raise HTTPException(422, "Attachment file is empty.")

    d = rows[0]
    clean_name = _safe_filename(filename)
    try:
        existing = await gmail.get_draft_attachments(google, d["gmail_id"])
    except httpx.HTTPStatusError as error:
        if error.response.status_code == 404:
            existing = []
        else:
            status = 502 if error.response.status_code >= 500 else error.response.status_code
            raise HTTPException(status, "Could not read draft attachments")
    except httpx.HTTPError:
        raise HTTPException(503, "Gmail is temporarily unavailable")

    kept = [(fn, mt, data) for fn, mt, data in existing if fn != clean_name]
    total_size = sum(len(data) for _, _, data in kept) + len(content)
    if total_size > MAX_ATTACHMENT_BYTES:
        raise HTTPException(413, "Total attachments exceed the 10 MB limit.")
    updated = kept + [(clean_name, mime, bytes(content))]
    try:
        await gmail.update_draft(google, d["gmail_id"], d["recipient"], d["subject"], d["body"], updated)
    except httpx.HTTPStatusError as error:
        status = 502 if error.response.status_code >= 500 else error.response.status_code
        raise HTTPException(status, "Gmail rejected the attachment")
    except httpx.HTTPError:
        raise HTTPException(503, "Gmail is temporarily unavailable")
    return _format_attachments(updated)


@router.delete("/drafts/{draft_id}/attachments")
async def remove_attachment(
    draft_id: UUID,
    filename: str = Query(..., min_length=1, max_length=150),
    user: User = Depends(current_user),
    google: str = Depends(google_token),
):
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
        existing = await gmail.get_draft_attachments(google, d["gmail_id"])
    except httpx.HTTPStatusError as error:
        status = 502 if error.response.status_code >= 500 else error.response.status_code
        raise HTTPException(status, "Could not read draft attachments")
    except httpx.HTTPError:
        raise HTTPException(503, "Gmail is temporarily unavailable")

    remaining = [(fn, mt, data) for fn, mt, data in existing if fn != filename]
    if len(remaining) == len(existing):
        raise HTTPException(404, "Attachment not found")
    try:
        await gmail.update_draft(google, d["gmail_id"], d["recipient"], d["subject"], d["body"], remaining)
    except httpx.HTTPStatusError as error:
        status = 502 if error.response.status_code >= 500 else error.response.status_code
        raise HTTPException(status, "Gmail rejected the updated draft")
    except httpx.HTTPError:
        raise HTTPException(503, "Gmail is temporarily unavailable")
    return _format_attachments(remaining)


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
