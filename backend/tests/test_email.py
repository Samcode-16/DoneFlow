import asyncio
import base64
import sys
import httpx
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from app.api import email
from app.api.auth import User, current_user
from app.integrations import gmail, sarvam, translate
from app.main import app

DRAFT_ID = "00000000-0000-0000-0000-000000000000"


@pytest.fixture
def client():
    app.dependency_overrides[current_user] = lambda: User("u", "t")
    app.dependency_overrides[email.google_token] = lambda: "google-tok"
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_handled_draft_is_never_sent_again(monkeypatch):
    async def no_rows(*args, **kwargs):
        return []

    monkeypatch.setattr(email.supabase, "query", no_rows)
    with pytest.raises(HTTPException) as error:
        asyncio.run(email.send(DRAFT_ID, User("u", "t"), "google"))
    assert error.value.status_code == 409


def test_create_draft_saves_exact_text(client, monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "false")
    recorded = []

    async def fake_create(google_tok, recipient, subject, body):
        assert google_tok == "google-tok"
        return "gmail-123"

    async def fake_query(method, table, token, *, params=None, json=None):
        recorded.append((method, table, json))
        return [{"id": DRAFT_ID, "status": "draft", **json}]

    monkeypatch.setattr(email.gmail, "create_draft", fake_create)
    monkeypatch.setattr(email.supabase, "query", fake_query)

    r = client.post(
        "/api/email/drafts",
        json={
            "recipient": "teammate@example.com",
            "subject": "Status update",
            "body": "Hello team",
            "translate_to_english": True,
        },
    )
    assert r.status_code == 200
    assert r.json()["gmail_id"] == "gmail-123"
    assert recorded == [
        (
            "POST",
            "email_drafts",
            {"gmail_id": "gmail-123", "recipient": "teammate@example.com", "subject": "Status update", "body": "Hello team"},
        )
    ]


def test_create_draft_rejects_header_injection_and_blank_body(client):
    bad_subject = {"recipient": "a@example.com", "subject": "Hi\r\nBcc: evil@example.com", "body": "Ok"}
    bad_recipient = {"recipient": "a@example.com, b@example.com", "subject": "Hi", "body": "Ok"}
    blank_body = {"recipient": "a@example.com", "subject": "Hi", "body": "   "}
    assert client.post("/api/email/drafts", json=bad_subject).status_code == 422
    assert client.post("/api/email/drafts", json=bad_recipient).status_code == 422
    assert client.post("/api/email/drafts", json=blank_body).status_code == 422


def test_list_and_get_drafts(client, monkeypatch):
    async def fake_query(method, table, token, *, params=None, json=None):
        assert method == "GET" and table == "email_drafts"
        if params and "id" in params:
            return [] if params["id"].endswith("999999999999") else [{"id": DRAFT_ID, "status": "draft"}]
        return [{"id": DRAFT_ID, "status": "draft"}]

    monkeypatch.setattr(email.supabase, "query", fake_query)
    assert client.get("/api/email/drafts").status_code == 200
    assert client.get(f"/api/email/drafts/{DRAFT_ID}").status_code == 200
    assert client.get("/api/email/drafts/00000000-0000-0000-0000-999999999999").status_code == 404


def test_approve_and_send_records_approval_and_marks_sent(client, monkeypatch):
    log = []

    async def fake_query(method, table, token, *, params=None, json=None):
        log.append((method, table, params, json))
        if method == "PATCH" and table == "email_drafts" and json == {"status": "sending"}:
            return [
                {
                    "id": DRAFT_ID,
                    "gmail_id": "gmail-123",
                    "recipient": "a@example.com",
                    "subject": "Hi",
                    "body": "Approved text",
                }
            ]
        if method == "POST" and table == "action_runs":
            return [{"id": "run-1"}]
        return [{"id": "ok"}]

    sent_payload = {}

    async def fake_send(tok, draft_id, recipient, subject, body):
        sent_payload.update(tok=tok, draft_id=draft_id, recipient=recipient, subject=subject, body=body)

    monkeypatch.setattr(email.supabase, "query", fake_query)
    monkeypatch.setattr(email.gmail, "send_draft", fake_send)

    r = client.post(f"/api/email/drafts/{DRAFT_ID}/approve-and-send")
    assert r.status_code == 200
    assert r.json() == {"status": "sent", "message": "Email sent"}
    assert sent_payload["body"] == "Approved text"
    assert ("POST", "approvals", None, {"action_id": "run-1", "decision": "approved"}) in log
    assert ("PATCH", "email_drafts", {"id": f"eq.{DRAFT_ID}"}, {"status": "sent"}) in log
    assert ("PATCH", "action_runs", {"id": "eq.run-1"}, {"status": "completed", "result": "Email sent"}) in log


@pytest.mark.parametrize(
    ("error", "expected_status"),
    [
        (
            httpx.HTTPStatusError(
                "bad request",
                request=httpx.Request("POST", "https://gmail.googleapis.com"),
                response=httpx.Response(400),
            ),
            "failed",
        ),
        (
            httpx.HTTPStatusError(
                "server error",
                request=httpx.Request("POST", "https://gmail.googleapis.com"),
                response=httpx.Response(503),
            ),
            "uncertain",
        ),
        (httpx.ReadTimeout("timeout"), "uncertain"),
    ],
)
def test_approve_and_send_handles_gmail_failures_safely(client, monkeypatch, error, expected_status):
    updates = []

    async def fake_query(method, table, token, *, params=None, json=None):
        updates.append((method, table, json))
        if method == "PATCH" and table == "email_drafts" and json == {"status": "sending"}:
            return [
                {"id": DRAFT_ID, "gmail_id": "g1", "recipient": "a@example.com", "subject": "Hi", "body": "Body"}
            ]
        if method == "POST" and table == "action_runs":
            return [{"id": "run-1"}]
        return [{"id": "ok"}]

    async def fail_send(*args):
        raise error

    monkeypatch.setattr(email.supabase, "query", fake_query)
    monkeypatch.setattr(email.gmail, "send_draft", fail_send)

    r = client.post(f"/api/email/drafts/{DRAFT_ID}/approve-and-send")
    assert r.status_code == 200
    assert r.json()["status"] == expected_status
    assert ("PATCH", "email_drafts", {"status": expected_status}) in updates
    assert any(t == "action_runs" and j.get("status") == "failed" for m, t, j in updates if m == "PATCH")


def test_gmail_encode_sets_headers_and_body():
    encoded = gmail.encode("to@example.com", "Subject", "Body text")
    raw = base64.urlsafe_b64decode(encoded["raw"]).decode()
    assert "To: to@example.com" in raw
    assert "Subject: Subject" in raw
    assert "Body text" in raw


def test_translate_mock_uses_sarvam_enabled(monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "false")
    assert asyncio.run(translate.to_english("Namaste")) == "Namaste"


def test_missing_google_auth_returns_503(monkeypatch):
    monkeypatch.delenv("SUPABASE_SECRET_KEY", raising=False)
    app.dependency_overrides[current_user] = lambda: User("u", "t")
    try:
        r = TestClient(app).post(f"/api/email/drafts/{DRAFT_ID}/approve-and-send")
        assert r.status_code == 503
        assert "not configured" in r.json()["detail"]
    finally:
        app.dependency_overrides.clear()


def test_reject_draft_marks_rejected_and_records_rejection(monkeypatch):
    log = []

    async def fake_query(method, table, token, *, params=None, json=None):
        log.append((method, table, params, json))
        if method == "PATCH" and table == "email_drafts":
            return [{"id": DRAFT_ID, "recipient": "a@example.com", "subject": "Hi"}]
        if method == "POST" and table == "action_runs":
            return [{"id": "run-1"}]
        return [{"id": "ok"}]

    monkeypatch.setattr(email.supabase, "query", fake_query)
    app.dependency_overrides[current_user] = lambda: User("u", "t")
    try:
        r = TestClient(app).post(f"/api/email/drafts/{DRAFT_ID}/reject")
    finally:
        app.dependency_overrides.clear()

    assert r.status_code == 200
    assert r.json() == {"status": "rejected", "message": "Draft rejected. Email was not sent"}
    assert (
        "PATCH",
        "email_drafts",
        {"id": f"eq.{DRAFT_ID}", "status": "eq.draft"},
        {"status": "rejected"},
    ) in log
    assert (
        "POST",
        "action_runs",
        None,
        {
            "tool": "send_email",
            "status": "rejected",
            "input": {"to": "a@example.com", "subject": "Hi"},
            "result": "Rejected by user",
        },
    ) in log
    assert ("POST", "approvals", None, {"action_id": "run-1", "decision": "rejected"}) in log


def test_reject_handled_draft_returns_409(client, monkeypatch):
    async def no_rows(*args, **kwargs):
        return []

    monkeypatch.setattr(email.supabase, "query", no_rows)
    r = client.post(f"/api/email/drafts/{DRAFT_ID}/reject")
    assert r.status_code == 409
    assert r.json()["detail"] == "Draft not found or already handled"


def test_rejected_draft_cannot_be_sent(client, monkeypatch):
    state = {"status": "draft"}
    sent = []

    async def fake_query(method, table, token, *, params=None, json=None):
        if method == "PATCH" and table == "email_drafts":
            if params and params.get("status") == "eq.draft" and state["status"] != "draft":
                return []
            state["status"] = json["status"]
            return [{"id": DRAFT_ID, "recipient": "a@example.com", "subject": "Hi", "body": "Text", "gmail_id": "g1"}]
        if method == "POST" and table == "action_runs":
            return [{"id": "run-1"}]
        return [{"id": "ok"}]

    async def fake_send(*args):
        sent.append(args)

    monkeypatch.setattr(email.supabase, "query", fake_query)
    monkeypatch.setattr(email.gmail, "send_draft", fake_send)

    assert client.post(f"/api/email/drafts/{DRAFT_ID}/reject").status_code == 200
    assert client.post(f"/api/email/drafts/{DRAFT_ID}/approve-and-send").status_code == 409
    assert sent == []


def test_create_translated_draft_saves_and_sends_english_to_gmail(client, monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "true")
    monkeypatch.setenv("SARVAM_API_KEY", "test-key")
    monkeypatch.setenv("MAX_LIVE_CALLS", "50")
    monkeypatch.setattr(sarvam, "live_calls", 0)
    captured = {"translate_inputs": []}
    responses = {
        "ರಜೆ ಕೋರಿ ಮನವಿ": "Request for\nleave",
        "Namaste, kal report bhej dijiye.": "Hello, please send the report tomorrow.",
    }

    class FakeResponse:
        def __init__(self, text):
            self._text = text

        def raise_for_status(self):
            pass

        def json(self):
            return {"translated_text": self._text}

    class FakeAsyncClient:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def post(self, url, headers=None, json=None):
            captured["translate_url"] = url
            captured["translate_json"] = json
            captured["translate_inputs"].append(json["input"])
            return FakeResponse(responses[json["input"]])

    async def fake_create(google_tok, recipient, subject, body):
        captured["gmail_subject"] = subject
        captured["gmail_body"] = body
        return "gmail-tr-1"

    async def fake_query(method, table, token, *, params=None, json=None):
        captured["db_json"] = json
        return [{"id": DRAFT_ID, "status": "draft", **json}]

    monkeypatch.setattr(translate.httpx, "AsyncClient", FakeAsyncClient)
    monkeypatch.setattr(email.gmail, "create_draft", fake_create)
    monkeypatch.setattr(email.supabase, "query", fake_query)

    r = client.post(
        "/api/email/drafts",
        json={
            "recipient": "teammate@example.com",
            "subject": "ರಜೆ ಕೋರಿ ಮನವಿ",
            "body": "Namaste, kal report bhej dijiye.",
            "translate_to_english": True,
        },
    )
    assert r.status_code == 200
    assert captured["translate_url"] == "https://api.sarvam.ai/translate"
    assert captured["translate_json"]["model"] == "mayura:v1"
    assert captured["translate_json"]["target_language_code"] == "en-IN"
    assert captured["translate_inputs"] == ["ರಜೆ ಕೋರಿ ಮನವಿ", "Namaste, kal report bhej dijiye."]
    assert captured["gmail_subject"] == "Request for leave"
    assert captured["db_json"]["subject"] == "Request for leave"
    assert captured["gmail_body"] == "Hello, please send the report tomorrow."
    assert captured["db_json"]["body"] == "Hello, please send the report tomorrow."
    assert sarvam.live_calls == 2


def test_create_draft_without_translation_leaves_subject_and_body_unchanged(client, monkeypatch):
    called = []

    async def fail_translate(text):
        called.append(text)
        return "should not happen"

    async def fake_create(google_tok, recipient, subject, body):
        assert subject == "ರಜೆ ಕೋರಿ ಮನವಿ"
        assert body == "Original text"
        return "gmail-raw-1"

    async def fake_query(method, table, token, *, params=None, json=None):
        return [{"id": DRAFT_ID, "status": "draft", **json}]

    monkeypatch.setattr(email.translate, "to_english", fail_translate)
    monkeypatch.setattr(email.gmail, "create_draft", fake_create)
    monkeypatch.setattr(email.supabase, "query", fake_query)

    r = client.post(
        "/api/email/drafts",
        json={
            "recipient": "teammate@example.com",
            "subject": "ರಜೆ ಕೋರಿ ಮನವಿ",
            "body": "Original text",
            "translate_to_english": False,
        },
    )
    assert r.status_code == 200
    assert called == []
    assert r.json()["subject"] == "ರಜೆ ಕೋರಿ ಮನವಿ"
    assert r.json()["body"] == "Original text"


def test_translate_existing_draft_updates_gmail_and_db(monkeypatch):
    calls = []
    sample_att = [("leave.pdf", "application/pdf", b"%PDF-1.4")]

    async def fake_translate(text):
        return "Leave\nrequest" if text == "ರಜೆ ಮನವಿ" else "Please grant me leave."

    async def fake_get_attachments(google_tok, gmail_id):
        return sample_att

    async def fake_update(google_tok, gmail_id, recipient, subject, body, attachments=None):
        calls.append(("gmail_update", google_tok, gmail_id, recipient, subject, body, attachments))
        return gmail_id

    async def fake_query(method, table, token, *, params=None, json=None):
        calls.append(("db", method, table, params, json))
        if method == "GET":
            return [{
                "id": DRAFT_ID,
                "gmail_id": "g-1",
                "recipient": "prof@example.com",
                "subject": "ರಜೆ ಮನವಿ",
                "body": "ನನಗೆ ರಜೆ ನೀಡಿ.",
                "status": "draft",
            }]
        return [{
            "id": DRAFT_ID,
            "gmail_id": "g-1",
            "recipient": "prof@example.com",
            "status": "draft",
            **json,
        }]

    monkeypatch.setattr(email.translate, "to_english", fake_translate)
    monkeypatch.setattr(email.gmail, "get_draft_attachments", fake_get_attachments)
    monkeypatch.setattr(email.gmail, "update_draft", fake_update)
    monkeypatch.setattr(email.supabase, "query", fake_query)

    updated = asyncio.run(email.translate_existing_draft(DRAFT_ID, User("u", "t"), "google-tok"))
    assert updated["subject"] == "Leave request"
    assert updated["body"] == "Please grant me leave."
    assert (
        "gmail_update",
        "google-tok",
        "g-1",
        "prof@example.com",
        "Leave request",
        "Please grant me leave.",
        sample_att,
    ) in calls
    assert (
        "db",
        "PATCH",
        "email_drafts",
        {"id": f"eq.{DRAFT_ID}", "status": "eq.draft"},
        {"subject": "Leave request", "body": "Please grant me leave."},
    ) in calls


def test_gmail_update_draft_uses_put(monkeypatch):
    captured = {}

    async def fake_request(method, url, access_token, payload=None, params=None):
        captured.update(method=method, url=url, token=access_token, payload=payload)
        return {"id": "g-99"}

    monkeypatch.setattr(gmail, "send_request", fake_request)
    draft_id = asyncio.run(gmail.update_draft("tok", "g-99", "a@example.com", "Hello", "World"))
    assert draft_id == "g-99"
    assert captured["method"] == "PUT"
    assert captured["url"] == f"{gmail.DRAFTS}/g-99"
    assert captured["payload"]["id"] == "g-99"
    raw = base64.urlsafe_b64decode(captured["payload"]["message"]["raw"]).decode()
    assert "Subject: Hello" in raw and "World" in raw


def test_gmail_encode_and_extract_attachments():
    atts = [
        ("report.pdf", "application/pdf", b"%PDF-1.4 sample"),
        ("notes.txt", "text/plain", b"Hello notes"),
    ]
    encoded = gmail.encode("to@example.com", "With files", "See attached.", atts)
    raw = base64.urlsafe_b64decode(encoded["raw"])
    extracted = gmail.extract_attachments(raw)
    assert extracted == atts


def test_gmail_send_draft_preserves_existing_attachments(monkeypatch):
    atts = [("invite.pdf", "application/pdf", b"%PDF-1.4")]
    sent = {}

    async def fake_get_attachments(tok, draft_id):
        assert tok == "tok" and draft_id == "g-1"
        return atts

    async def fake_post(url, access_token, payload):
        sent.update(url=url, payload=payload)
        return {"id": "sent-1"}

    monkeypatch.setattr(gmail, "get_draft_attachments", fake_get_attachments)
    monkeypatch.setattr(gmail, "post", fake_post)
    asyncio.run(gmail.send_draft("tok", "g-1", "a@example.com", "Approved Subject", "Approved Body"))

    raw = base64.urlsafe_b64decode(sent["payload"]["message"]["raw"])
    assert b"Approved Subject" in raw and b"Approved Body" in raw
    assert gmail.extract_attachments(raw) == atts


def test_add_list_and_remove_draft_attachments(client, monkeypatch):
    store = {"atts": []}

    async def fake_query(method, table, token, *, params=None, json=None):
        return [{"id": DRAFT_ID, "gmail_id": "g-att", "recipient": "a@example.com", "subject": "Hi", "body": "Body", "status": "draft"}]

    async def fake_get(tok, gmail_id):
        return list(store["atts"])

    async def fake_update(tok, gmail_id, recipient, subject, body, attachments=None):
        store["atts"] = list(attachments or [])
        return gmail_id

    monkeypatch.setattr(email.supabase, "query", fake_query)
    monkeypatch.setattr(email.gmail, "get_draft_attachments", fake_get)
    monkeypatch.setattr(email.gmail, "update_draft", fake_update)

    # Reject unsupported type
    bad_type = client.post(
        f"/api/email/drafts/{DRAFT_ID}/attachments?filename=bad.exe",
        content=b"mz",
        headers={"Content-Type": "application/octet-stream"},
    )
    assert bad_type.status_code == 415

    # Reject > 10 MB
    too_big = client.post(
        f"/api/email/drafts/{DRAFT_ID}/attachments?filename=huge.pdf",
        content=b"x" * (email.MAX_ATTACHMENT_BYTES + 1),
        headers={"Content-Type": "application/pdf"},
    )
    assert too_big.status_code == 413

    # Upload valid PDF
    added = client.post(
        f"/api/email/drafts/{DRAFT_ID}/attachments?filename=../../notes.pdf",
        content=b"%PDF-1.4 hello",
        headers={"Content-Type": "application/pdf"},
    )
    assert added.status_code == 200
    assert added.json() == [{"filename": "notes.pdf", "mime_type": "application/pdf", "size": 14}]

    # List attachments
    listed = client.get(f"/api/email/drafts/{DRAFT_ID}/attachments")
    assert listed.status_code == 200 and len(listed.json()) == 1

    # Remove attachment
    removed = client.delete(f"/api/email/drafts/{DRAFT_ID}/attachments?filename=notes.pdf")
    assert removed.status_code == 200 and removed.json() == []
