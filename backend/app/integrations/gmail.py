import base64
from email import message_from_bytes, policy
from email.message import EmailMessage
import httpx

DRAFTS = "https://gmail.googleapis.com/gmail/v1/users/me/drafts"
Attachment = tuple[str, str, bytes]  # (filename, mime_type, content_bytes)


def _split_mime(mime_type: str) -> tuple[str, str]:
    clean = (mime_type or "").split(";")[0].strip().lower()
    if "/" in clean:
        maintype, subtype = clean.split("/", 1)
        if maintype and subtype:
            return maintype, subtype
    return "application", "octet-stream"


def encode(
    recipient: str,
    subject: str,
    body: str,
    attachments: list[Attachment] | None = None,
) -> dict:
    message = EmailMessage()
    message["To"], message["Subject"] = recipient, subject
    message.set_content(body)
    for filename, mime_type, content in attachments or []:
        maintype, subtype = _split_mime(mime_type)
        message.add_attachment(content, maintype=maintype, subtype=subtype, filename=filename)
    return {"raw": base64.urlsafe_b64encode(message.as_bytes()).decode()}


def extract_attachments(raw_bytes: bytes) -> list[Attachment]:
    msg = message_from_bytes(raw_bytes, policy=policy.default)
    found: list[Attachment] = []
    for part in msg.iter_attachments():
        payload = part.get_payload(decode=True)
        if payload is None:
            continue
        filename = part.get_filename() or "attachment"
        mime_type = part.get_content_type() or "application/octet-stream"
        found.append((filename, mime_type, payload))
    return found


async def send_request(method: str, url: str, access_token: str, payload: dict | None = None, params: dict | None = None) -> dict:
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.request(
            method,
            url,
            headers={"Authorization": f"Bearer {access_token}"},
            json=payload,
            params=params,
        )
    response.raise_for_status()
    return response.json()


async def post(url: str, access_token: str, payload: dict) -> dict:
    return await send_request("POST", url, access_token, payload)


async def get_draft_attachments(access_token: str, draft_id: str) -> list[Attachment]:
    data = await send_request("GET", f"{DRAFTS}/{draft_id}", access_token, params={"format": "raw"})
    raw_b64 = data.get("message", {}).get("raw", "")
    if not raw_b64:
        return []
    padded = raw_b64 + "=" * (-len(raw_b64) % 4)
    return extract_attachments(base64.urlsafe_b64decode(padded))


async def create_draft(
    access_token: str,
    recipient: str,
    subject: str,
    body: str,
    attachments: list[Attachment] | None = None,
) -> str:
    return (await post(DRAFTS, access_token, {"message": encode(recipient, subject, body, attachments)}))["id"]


async def update_draft(
    access_token: str,
    draft_id: str,
    recipient: str,
    subject: str,
    body: str,
    attachments: list[Attachment] | None = None,
) -> str:
    payload = {"id": draft_id, "message": encode(recipient, subject, body, attachments)}
    return (await send_request("PUT", f"{DRAFTS}/{draft_id}", access_token, payload))["id"]


async def send_draft(
    access_token: str,
    draft_id: str,
    recipient: str,
    subject: str,
    body: str,
    attachments: list[Attachment] | None = None,
) -> None:
    # Send the approved text, even if the draft was changed inside Gmail afterwards,
    # while preserving any attachments stored on the draft.
    if attachments is None:
        attachments = await get_draft_attachments(access_token, draft_id)
    await post(
        f"{DRAFTS}/send",
        access_token,
        {"id": draft_id, "message": encode(recipient, subject, body, attachments)},
    )
