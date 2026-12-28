import asyncio
from fastapi.testclient import TestClient
from app.api.auth import User, current_user
from app.integrations import sarvam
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


def test_explicit_hindi_uses_codemix(monkeypatch):
    monkeypatch.setenv("SARVAM_STT_MODEL", "saaras:v4")
    calls = []

    async def fake_call(audio, mime, model, mode, language_code=None):
        calls.append((model, mode, language_code))
        return "कल morning meeting schedule करो", "hi-IN"

    monkeypatch.setattr(sarvam, "_call_stt", fake_call)
    text = asyncio.run(sarvam.transcribe(b"abc", "audio/webm", language="hi-IN"))
    assert text == "कल morning meeting schedule करो"
    assert calls == [("saaras:v4", "codemix", "hi-IN")]


def test_explicit_kannada_and_english_stay_transcribe(monkeypatch):
    monkeypatch.setenv("SARVAM_STT_MODEL", "saaras:v4")
    calls = []

    async def fake_call(audio, mime, model, mode, language_code=None):
        calls.append((model, mode, language_code))
        return "ok", language_code

    monkeypatch.setattr(sarvam, "_call_stt", fake_call)
    asyncio.run(sarvam.transcribe(b"abc", "audio/webm", language="kn-IN"))
    asyncio.run(sarvam.transcribe(b"abc", "audio/webm", language="en-IN"))
    assert calls == [
        ("saaras:v4", "transcribe", "kn-IN"),
        ("saaras:v4", "transcribe", "en-IN"),
    ]


def test_auto_retries_codemix_only_when_hindi_detected(monkeypatch):
    monkeypatch.setenv("SARVAM_STT_MODEL", "saaras:v4")
    calls = []

    async def fake_hindi(audio, mime, model, mode, language_code=None):
        calls.append((mode, language_code))
        if mode == "transcribe":
            return "कल मॉर्निंग मीटिंग शेड्यूल करो", "hi-IN"
        return "कल morning meeting schedule करो", "hi-IN"

    monkeypatch.setattr(sarvam, "_call_stt", fake_hindi)
    out = asyncio.run(sarvam.transcribe(b"abc", "audio/webm", language=None))
    assert out == "कल morning meeting schedule करो"
    assert calls == [("transcribe", "unknown"), ("codemix", "hi-IN")]

    # Kannada & English stay single-call transcribe
    for detected_lang, sample in [("kn-IN", "ನಾಳೆ ಸಭೆ ಇದೆ"), ("en-IN", "Book meeting tomorrow")]:
        calls.clear()

        async def fake_other(audio, mime, model, mode, language_code=None, d=detected_lang, s=sample):
            calls.append((mode, language_code))
            return s, d

        monkeypatch.setattr(sarvam, "_call_stt", fake_other)
        out = asyncio.run(sarvam.transcribe(b"abc", "audio/webm", language=None))
        assert out == sample
        assert calls == [("transcribe", "unknown")]


def test_auto_codemix_failure_falls_back_to_transcribe(monkeypatch):
    monkeypatch.setenv("SARVAM_STT_MODEL", "saaras:v4")

    async def fake_call(audio, mime, model, mode, language_code=None):
        if mode == "codemix":
            raise sarvam.SarvamError("Live call cap reached", 429)
        return "कल मीटिंग रखो", "hi-IN"

    monkeypatch.setattr(sarvam, "_call_stt", fake_call)
    out = asyncio.run(sarvam.transcribe(b"abc", "audio/webm", language="auto"))
    assert out == "कल मीटिंग रखो"


def test_old_model_skips_codemix(monkeypatch):
    monkeypatch.setenv("SARVAM_STT_MODEL", "saaras:v2.5")
    calls = []

    async def fake_call(audio, mime, model, mode, language_code=None):
        calls.append((model, mode, language_code))
        return "कल मीटिंग रखो", "hi-IN"

    monkeypatch.setattr(sarvam, "_call_stt", fake_call)
    asyncio.run(sarvam.transcribe(b"abc", "audio/webm", language="hi-IN"))
    assert calls == [("saaras:v2.5", "transcribe", "hi-IN")]


def test_voice_route_forwards_valid_language_only(monkeypatch):
    monkeypatch.setenv("SARVAM_ENABLED", "true")
    monkeypatch.setitem(app.dependency_overrides, current_user, lambda: User("u", "t"))
    seen = []

    async def fake_transcribe(audio, mime, language=None):
        seen.append(language)
        return "test"

    monkeypatch.setattr(sarvam, "transcribe", fake_transcribe)
    client = TestClient(app)
    client.post("/api/voice?language=hi-IN", content=b"x", headers={"Content-Type": "audio/webm"})
    client.post("/api/voice?language=kn-IN", content=b"x", headers={"Content-Type": "audio/webm"})
    client.post("/api/voice?language=bogus", content=b"x", headers={"Content-Type": "audio/webm"})
    assert seen == ["hi-IN", "kn-IN", None]
