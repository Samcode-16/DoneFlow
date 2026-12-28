import pytest
from fastapi.testclient import TestClient
from app.api import activity
from app.api.auth import User, current_user
from app.integrations import sarvam, tts
from app.main import app


@pytest.fixture
def client():
    app.dependency_overrides[current_user] = lambda: User("user-1", "tok-1")
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_activity_lists_recent_runs(client, monkeypatch):
    async def fake_query(method, table, token, *, params=None, json=None):
        assert method == "GET" and table == "action_runs" and token == "tok-1"
        assert params == {"order": "created_at.desc", "limit": "50"}
        return [{"id": "run-1", "tool": "send_email", "status": "completed"}]

    monkeypatch.setattr(activity.supabase, "query", fake_query)
    r = client.get("/api/activity")
    assert r.status_code == 200 and r.json()[0]["id"] == "run-1"


def test_speech_returns_503_when_disabled(client, monkeypatch):
    monkeypatch.setenv("SARVAM_TTS_ENABLED", "false")
    r = client.post("/api/speech", json={"text": "Hello", "language": "en-IN"})
    assert r.status_code == 503
    assert "disabled" in r.json()["detail"].lower()


def test_speech_returns_503_when_enabled_but_unconfigured(client, monkeypatch):
    monkeypatch.setenv("SARVAM_TTS_ENABLED", "true")
    monkeypatch.delenv("SARVAM_TTS_URL", raising=False)
    monkeypatch.delenv("SARVAM_TTS_MODEL", raising=False)
    monkeypatch.delenv("SARVAM_TTS_SPEAKER", raising=False)
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    r = client.post("/api/speech", json={"text": "Hello", "language": "en-IN"})
    assert r.status_code == 503
    assert "not configured" in r.json()["detail"].lower()


def test_speech_returns_audio_and_validates_language(client, monkeypatch):
    async def fake_speak(text, language):
        assert text == "Done" and language == "hi-IN"
        return "base64audio=="

    monkeypatch.setattr(tts, "speak", fake_speak)
    r = client.post("/api/speech", json={"text": "Done", "language": "hi-IN"})
    assert r.status_code == 200 and r.json() == {"audio": "base64audio=="}
    assert client.post("/api/speech", json={"text": "Done", "language": "invalid"}).status_code == 422


def test_health_reports_tts_flag(monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "false")
    monkeypatch.setenv("SARVAM_TTS_ENABLED", "false")
    data = TestClient(app).get("/api/health").json()
    assert data["ok"] is True and data["live"] is False and data["tts_enabled"] is False


def test_tts_speak_posts_expected_payload(monkeypatch):
    import asyncio
    captured = {}

    class FakeResponse:
        def raise_for_status(self):
            pass

        def json(self):
            return {"audios": ["UklGRg=="]}

    class FakeAsyncClient:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def post(self, url, headers=None, json=None):
            captured["url"] = url
            captured["headers"] = headers
            captured["json"] = json
            return FakeResponse()

    monkeypatch.setenv("SARVAM_TTS_ENABLED", "true")
    monkeypatch.setenv("SARVAM_TTS_URL", "https://api.sarvam.ai/text-to-speech")
    monkeypatch.setenv("SARVAM_API_KEY", "test-key")
    monkeypatch.setenv("SARVAM_TTS_MODEL", "test-tts-model")
    monkeypatch.setenv("SARVAM_TTS_SPEAKER", "test-speaker")
    monkeypatch.setenv("MAX_LIVE_CALLS", "50")
    monkeypatch.setattr(sarvam, "live_calls", 0)
    monkeypatch.setattr(tts.httpx, "AsyncClient", FakeAsyncClient)

    audio = asyncio.run(tts.speak("Namaste", "hi-IN"))
    assert audio == "UklGRg=="
    assert sarvam.live_calls == 1
    assert captured["url"] == "https://api.sarvam.ai/text-to-speech"
    assert captured["headers"] == {"api-subscription-key": "test-key"}
    assert captured["json"] == {
        "text": "Namaste",
        "target_language_code": "hi-IN",
        "model": "test-tts-model",
        "speaker": "test-speaker",
    }


def test_tts_respects_max_live_calls(monkeypatch):
    import asyncio
    monkeypatch.setenv("SARVAM_TTS_ENABLED", "true")
    monkeypatch.setenv("SARVAM_TTS_URL", "https://api.sarvam.ai/text-to-speech")
    monkeypatch.setenv("SARVAM_API_KEY", "test-key")
    monkeypatch.setenv("SARVAM_TTS_MODEL", "test-tts-model")
    monkeypatch.setenv("SARVAM_TTS_SPEAKER", "test-speaker")
    monkeypatch.setenv("MAX_LIVE_CALLS", "1")
    monkeypatch.setattr(sarvam, "live_calls", 1)

    with pytest.raises(tts.TTSError) as err:
        asyncio.run(tts.speak("Namaste", "hi-IN"))
    assert err.value.status == 429
