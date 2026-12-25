from fastapi.testclient import TestClient
from app.agents.agent import parse_tasks
from app.main import app

def test_mock_chat(monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "false")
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
