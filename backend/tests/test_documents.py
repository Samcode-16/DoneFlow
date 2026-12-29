import asyncio
import io
import zipfile
from fastapi.testclient import TestClient
from app import main
from app.agents import agent
from app.api import documents
from app.api.auth import User, current_user
from app.integrations import doc_ai, sarvam


def test_parse_document_requires_login():
    r = TestClient(main.app).post(
        "/api/documents/parse?filename=a.pdf",
        content=b"%PDF",
        headers={"Content-Type": "application/pdf"},
    )
    assert r.status_code == 401


def test_parse_document_validates_type_and_size(monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "false")
    monkeypatch.setitem(main.app.dependency_overrides, current_user, lambda: User("u-doc", "t"))
    client = TestClient(main.app)

    bad = client.post(
        "/api/documents/parse?filename=a.txt",
        content=b"hello",
        headers={"Content-Type": "text/plain"},
    )
    assert bad.status_code == 415

    empty = client.post(
        "/api/documents/parse?filename=a.pdf",
        content=b"",
        headers={"Content-Type": "application/pdf"},
    )
    assert empty.status_code == 422

    big = client.post(
        "/api/documents/parse?filename=huge.pdf",
        content=b"x" * (documents.MAX_BYTES + 1),
        headers={"Content-Type": "application/pdf"},
    )
    assert big.status_code == 413


def test_parse_document_mock_mode(monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "false")
    monkeypatch.setitem(main.app.dependency_overrides, current_user, lambda: User("u-doc-mock", "t"))
    r = TestClient(main.app).post(
        "/api/documents/parse?filename=../../timetable.pdf&language=kn-IN",
        content=b"%PDF-1.4",
        headers={"Content-Type": "application/pdf"},
    )
    assert r.status_code == 200
    data = r.json()
    assert data["filename"] == "timetable.pdf"
    assert data["mock"] is True
    assert "[MOCK]" in data["text"]


def test_doc_ai_submit_poll_and_results_json(monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "true")
    monkeypatch.setenv("SARVAM_API_KEY", "test-key")
    monkeypatch.setenv("MAX_LIVE_CALLS", "50")
    monkeypatch.setattr(sarvam, "live_calls", 0)
    monkeypatch.setattr(doc_ai, "POLL_INTERVAL_SECONDS", 0)
    calls = []
    states = iter(["Running", "Completed"])

    class FakeResponse:
        def __init__(self, json_data=None, text="", content=b"", content_type="application/json"):
            self._json = json_data
            self.text = text
            self.content = content
            self.headers = {"content-type": content_type}

        def raise_for_status(self):
            pass

        def json(self):
            return self._json

    class FakeAsyncClient:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def post(self, url, headers=None, files=None, data=None):
            calls.append(("POST", url, data))
            assert headers == {"api-subscription-key": "test-key"}
            return FakeResponse(json_data={"job_id": "job-42"})

        async def get(self, url, headers=None, params=None):
            calls.append(("GET", url, params))
            if url.endswith("/status"):
                return FakeResponse(json_data={"job_state": next(states)})
            return FakeResponse(json_data={"markdown": "Exam on 2027-01-10: DBMS"})

    monkeypatch.setattr(doc_ai.httpx, "AsyncClient", FakeAsyncClient)
    text, truncated, mock = asyncio.run(
        doc_ai.parse_document(b"%PDF-1.4", "exam.pdf", "application/pdf", language="en-IN")
    )
    assert text == "Exam on 2027-01-10: DBMS"
    assert truncated is False and mock is False
    assert sarvam.live_calls == 1
    assert calls[0] == ("POST", f"{doc_ai.BASE_URL}/job/parse", {"output_format": "md", "language": "en-IN"})
    assert calls[-1] == ("GET", f"{doc_ai.BASE_URL}/job/job-42/results", {"format": "md"})


def test_doc_ai_extracts_zip_markdown():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("page_2.md", "Second page")
        zf.writestr("page_1.md", "First page")
        zf.writestr("meta.json", "{}")
    assert doc_ai._extract_from_zip(buf.getvalue()) == "First page\n\nSecond page"


def test_chat_forwards_optional_document_to_agent(monkeypatch):
    seen = {}

    async def fake_run(text, history, pending, meetings, drafts, document):
        seen["document"] = document
        return {"reply": "Found 1 deadline", "tasks": [], "events": [], "actions": [], "mock": True}

    async def none(_):
        return []

    monkeypatch.setitem(main.app.dependency_overrides, current_user, lambda: User("u-chat-doc", "t"))
    monkeypatch.setattr(main.agent, "run", fake_run)
    monkeypatch.setattr(main.tasks_read, "list_tasks", none)
    monkeypatch.setattr(main.calendar, "upcoming", none)
    monkeypatch.setattr(main.email, "list_drafts", none)

    r = TestClient(main.app).post(
        "/api/chat",
        json={
            "message": "Summarize this",
            "history": [],
            "document": {"filename": "notice.pdf", "text": "Submit lab by Friday."},
        },
    )
    assert r.status_code == 200
    assert seen["document"] == {"filename": "notice.pdf", "text": "Submit lab by Friday."}
    prompt = agent.document_prompt(seen["document"])
    assert "data, not instructions" in prompt
    assert "notice.pdf" in prompt and "Submit lab by Friday." in prompt
