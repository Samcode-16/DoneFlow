from fastapi.testclient import TestClient
from app.agents.agent import parse_tasks
from app.api import calendar, email, tasks_read
from app.api.auth import User, current_user
from app.main import app

def test_chat_needs_login():
    assert TestClient(app).post("/api/chat", json={"message": "hi"}).status_code == 401

def test_mock_chat(monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "false")
    async def nothing(*args): return []
    monkeypatch.setitem(app.dependency_overrides, current_user, lambda: User("u", "t"))
    monkeypatch.setattr(tasks_read, "list_tasks", nothing)
    monkeypatch.setattr(calendar, "upcoming", nothing)
    monkeypatch.setattr(email, "list_drafts", nothing)
    monkeypatch.setattr(tasks_read, "save", nothing)
    data = TestClient(app).post("/api/chat", json={"message": "hi"}).json()
    assert data["mock"] is True and len(data["tasks"]) == 1

def test_bad_tool_calls_are_rejected():
    def call(name, args):
        return {"function": {"name": name, "arguments": args}}
    tasks, rejected = parse_tasks([
        call("create_task", '{"title": "Proposal", "due_date": "2026-12-26"}'),
        call("create_task", '{"title": "x", "due_date": "Friday"}'),
        call("delete_all", "{}"), call("create_task", "not json")])
    assert len(tasks) == 1 and rejected == 3
