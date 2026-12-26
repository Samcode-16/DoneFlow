from fastapi.testclient import TestClient
from app import main
from app.api.auth import User

def test_chat_saves_tasks_when_logged_in(monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "false")
    saved = []
    async def fake_user(_): return User(id="u1", token="t")
    async def fake_save(user, tasks): saved.extend(tasks)
    monkeypatch.setattr(main, "current_user", fake_user)
    async def fake_list(user): return []
    monkeypatch.setattr(main.tasks_read, "save", fake_save)
    monkeypatch.setattr(main.tasks_read, "list_tasks", fake_list)
    r = TestClient(main.app).post("/api/chat", json={"message": "hi"},
                                  headers={"Authorization": "Bearer t"})
    assert "Saved tasks" in r.json()["reply"] and len(saved) == 1
