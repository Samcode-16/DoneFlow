from fastapi.testclient import TestClient
from app import main
from app.api.auth import User

def test_chat_saves_tasks_when_logged_in(monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "false")
    saved = []
    async def fake_user(_): return User(id="u1", token="t")
    async def fake_save(user, tasks): saved.extend(tasks)
    monkeypatch.setattr(main, "current_user", fake_user)
    monkeypatch.setattr(main.tasks_read, "save", fake_save)
    r = TestClient(main.app).post("/api/chat", json={"message": "hi"},
                                  headers={"Authorization": "Bearer t"})
    assert "Saved tasks" in r.json()["reply"] and len(saved) == 1
