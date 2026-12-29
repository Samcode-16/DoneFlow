from fastapi.testclient import TestClient
from app import main
from app.api.auth import User

def test_chat_saves_tasks_when_logged_in(monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "false")
    saved = []
    monkeypatch.setitem(main.app.dependency_overrides, main.current_user, lambda: User("u1", "t"))
    async def fake_save(user, tasks): saved.extend(tasks)
    async def fake_list(user): return []
    monkeypatch.setattr(main.tasks_read, "save", fake_save)
    monkeypatch.setattr(main.tasks_read, "list_tasks", fake_list)
    monkeypatch.setattr(main.calendar, "upcoming", fake_list)
    monkeypatch.setattr(main.email, "list_drafts", fake_list)
    r = TestClient(main.app).post("/api/chat", json={"message": "hi"},
                                  headers={"Authorization": "Bearer t"})
    assert "Saved tasks" in r.json()["reply"] and len(saved) == 1
