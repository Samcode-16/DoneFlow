from fastapi.testclient import TestClient
from app import main
from app.api.auth import User

def test_same_task_is_not_saved_twice(monkeypatch):
    saved = []
    task = {"title": "Finish proposal", "due_date": "2026-12-28", "priority": "medium"}
    async def run(*args):
        return {"reply": "Proposed tasks (not saved yet):\n- x", "tasks": [task, dict(task)],
                "events": [], "actions": [], "mock": True}
    async def pending(_): return [{"id": "1", "status": "pending", **task}]
    async def none(_): return []
    async def save(user, tasks): saved.extend(tasks)
    monkeypatch.setitem(main.app.dependency_overrides, main.current_user, lambda: User("u", "t"))
    monkeypatch.setattr(main.agent, "run", run)
    monkeypatch.setattr(main.tasks_read, "list_tasks", pending)
    monkeypatch.setattr(main.tasks_read, "save", save)
    monkeypatch.setattr(main.calendar, "upcoming", none)
    monkeypatch.setattr(main.email, "list_drafts", none)
    r = TestClient(main.app).post("/api/chat", json={"message": "again"})
    assert saved == [] and "Already on your list" in r.json()["reply"]
