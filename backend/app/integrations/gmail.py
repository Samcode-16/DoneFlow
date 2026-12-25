import base64
from email.message import EmailMessage
import httpx

DRAFTS = "https://gmail.googleapis.com/gmail/v1/users/me/drafts"


def encode(recipient: str, subject: str, body: str) -> dict:
    message = EmailMessage()
    message["To"], message["Subject"] = recipient, subject
    message.set_content(body)
    return {"raw": base64.urlsafe_b64encode(message.as_bytes()).decode()}


async def post(url: str, access_token: str, payload: dict) -> dict:
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(url, headers={"Authorization": f"Bearer {access_token}"}, json=payload)
    response.raise_for_status()
    return response.json()


async def create_draft(access_token: str, recipient: str, subject: str, body: str) -> str:
    return (await post(DRAFTS, access_token, {"message": encode(recipient, subject, body)}))["id"]


async def send_draft(access_token: str, draft_id: str, recipient: str, subject: str, body: str) -> None:
    # Send the approved text, even if the draft was changed inside Gmail afterwards.
    await post(f"{DRAFTS}/send", access_token, {"id": draft_id, "message": encode(recipient, subject, body)})
