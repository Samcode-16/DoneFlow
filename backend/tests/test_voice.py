from fastapi.testclient import TestClient
from app.api.auth import User, current_user
from app.main import app

def test_voice_needs_login():
    r = TestClient(app).post("/api/voice", content=b"x", headers={"Content-Type": "audio/webm"})
    assert r.status_code == 401

def test_voice_mock(monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "false")
    monkeypatch.setitem(app.dependency_overrides, current_user, lambda: User("u", "t"))
    client = TestClient(app)
    ok = client.post("/api/voice", content=b"x", headers={"Content-Type": "audio/webm;codecs=opus"})
    bad = client.post("/api/voice", content=b"x", headers={"Content-Type": "text/plain"})
    assert ok.json()["mock"] is True and bad.status_code == 415
