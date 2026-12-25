import httpx
import pytest
from fastapi.testclient import TestClient
from app.api import auth, tasks_write
from app.api.auth import User, current_user
from app.database import supabase
from app.main import app

TASK_ID = "11111111-1111-1111-1111-111111111111"


@pytest.fixture
def client():
    app.dependency_overrides[current_user] = lambda: User(id="user-1", token="tok-1")
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_edit_task_updates_allowed_fields(client, monkeypatch):
    calls = []

    async def fake_query(method, table, token, *, params=None, json=None):
        calls.append((method, table, token, params, json))
        return [{"id": TASK_ID, **json}]

    monkeypatch.setattr(tasks_write.supabase, "query", fake_query)
    r = client.patch(f"/api/tasks/{TASK_ID}", json={"title": "  Ship PR  ", "priority": "high", "due_date": None})
    assert r.status_code == 200
    assert r.json()["title"] == "Ship PR"
    assert r.json()["due_date"] is None
    assert calls == [
        ("PATCH", "tasks", "tok-1", {"id": f"eq.{TASK_ID}"}, {"title": "Ship PR", "priority": "high", "due_date": None})
    ]


def test_edit_task_rejects_invalid_payloads(client):
    assert client.patch(f"/api/tasks/{TASK_ID}", json={}).status_code == 422
    assert client.patch(f"/api/tasks/{TASK_ID}", json={"title": "   "}).status_code == 422
    assert client.patch(f"/api/tasks/{TASK_ID}", json={"title": None}).status_code == 422
    assert client.patch(f"/api/tasks/{TASK_ID}", json={"priority": None}).status_code == 422
    assert client.patch(f"/api/tasks/{TASK_ID}", json={"user_id": "attacker"}).status_code == 422
    assert client.patch(f"/api/tasks/{TASK_ID}", json={"status": "completed"}).status_code == 422


def test_edit_task_returns_404_when_missing(client, monkeypatch):
    async def no_rows(*args, **kwargs):
        return []

    monkeypatch.setattr(tasks_write.supabase, "query", no_rows)
    assert client.patch(f"/api/tasks/{TASK_ID}", json={"title": "Renamed"}).status_code == 404


def test_complete_task(client, monkeypatch):
    async def fake_query(method, table, token, *, params=None, json=None):
        assert method == "PATCH" and table == "tasks" and json == {"status": "completed"}
        return [{"id": TASK_ID, "status": "completed"}]

    monkeypatch.setattr(tasks_write.supabase, "query", fake_query)
    r = client.post(f"/api/tasks/{TASK_ID}/complete")
    assert r.status_code == 200 and r.json()["status"] == "completed"


def test_delete_task_requires_confirmation(client, monkeypatch):
    called = False

    async def fake_query(*args, **kwargs):
        nonlocal called
        called = True
        return [{"id": TASK_ID}]

    monkeypatch.setattr(tasks_write.supabase, "query", fake_query)
    assert client.delete(f"/api/tasks/{TASK_ID}").status_code == 409
    assert called is False

    r = client.delete(f"/api/tasks/{TASK_ID}?confirm=true")
    assert r.status_code == 200 and called is True


def test_supabase_error_is_mapped_cleanly(client, monkeypatch):
    async def fail_query(*args, **kwargs):
        raise supabase.SupabaseError("Database is temporarily unavailable", status=503)

    monkeypatch.setattr(tasks_write.supabase, "query", fail_query)
    r = client.post(f"/api/tasks/{TASK_ID}/complete")
    assert r.status_code == 503 and "unavailable" in r.json()["detail"].lower()


def test_auth_requires_bearer_token():
    client = TestClient(app)
    assert client.post(f"/api/tasks/{TASK_ID}/complete").status_code == 401
    assert client.post(f"/api/tasks/{TASK_ID}/complete", headers={"Authorization": "Basic abc"}).status_code == 401


def test_auth_unconfigured_returns_503(monkeypatch):
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_ANON_KEY", raising=False)
    r = TestClient(app).post(f"/api/tasks/{TASK_ID}/complete", headers={"Authorization": "Bearer abc"})
    assert r.status_code == 503


def test_auth_validates_token_case_insensitively(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("SUPABASE_ANON_KEY", "anon")

    class FakeClient:
        def __init__(self, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, url, headers):
            assert url == "https://example.supabase.co/auth/v1/user"
            assert headers == {"apikey": "anon", "Authorization": "Bearer tok-xyz"}
            return httpx.Response(200, json={"id": "user-42"})

    monkeypatch.setattr(auth.httpx, "AsyncClient", FakeClient)
    user = TestClient(app)

    async def echo(method, table, token, *, params=None, json=None):
        return [{"id": TASK_ID, "token": token, "status": "completed"}]

    monkeypatch.setattr(tasks_write.supabase, "query", echo)
    r = user.post(f"/api/tasks/{TASK_ID}/complete", headers={"Authorization": "bearer tok-xyz"})
    assert r.status_code == 200 and r.json()["token"] == "tok-xyz"
