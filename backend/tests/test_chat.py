from fastapi.testclient import TestClient
from app.main import app

def test_mock_chat(monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "false")
    r = TestClient(app).post("/api/chat", json={"message": "hi"})
    assert r.json()["mock"] is True
