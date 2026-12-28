import httpx, pytest
from fastapi.testclient import TestClient
from app.api import calendar
from app.api.auth import User, current_user
from app.main import app

RUN = "11111111-1111-1111-1111-111111111111"
EVENT = {"title": "Review", "start": "2027-06-01T11:00", "minutes": 30}

@pytest.fixture
def fake(monkeypatch):
    state = {"status": "awaiting_approval", "google": [], "posted": 0, "events": 0, "busy": [], "note": None}
    async def get(self, url, **kwargs):
        return httpx.Response(200, json={"items": state["busy"]}, request=httpx.Request("GET", url))
    monkeypatch.setattr(httpx.AsyncClient, "get", get)
    async def query(method, table, token, *, params=None, json=None):
        if method == "PATCH" and table == "action_runs":
            if params.get("status") and state["status"] not in ("awaiting_approval", "failed"):
                return []
            state["note"] = json.get("result", state["note"])
            state["status"] = json.get("status", state["status"])
        if method == "GET" and table == "action_runs":
            return [{"id": RUN, "result": state["note"]}]
        if table == "calendar_events":
            state["events"] += 1
        return [{"id": RUN}]
    async def token(_): return "g"
    async def post(self, url, **kwargs):
        state["posted"] += 1
        code = state["google"].pop(0)
        return httpx.Response(code, json={"id": kwargs["json"]["id"]})
    monkeypatch.setattr(calendar.supabase, "query", query)
    monkeypatch.setattr(calendar, "get_access_token", token)
    monkeypatch.setattr(httpx.AsyncClient, "post", post)
    monkeypatch.setitem(app.dependency_overrides, current_user, lambda: User("u", "t"))
    return state

def approve():
    return TestClient(app).post(f"/api/calendar/{RUN}/approve", json=EVENT)

def test_rejected_event_is_never_sent(fake):
    assert TestClient(app).post(f"/api/calendar/{RUN}/reject").status_code == 200
    assert approve().status_code == 409 and fake["posted"] == 0

def test_failure_then_retry_then_no_duplicate(fake):
    fake["google"] = [500, 200]
    approve()
    assert fake["status"] == "failed" and fake["events"] == 0
    approve()
    assert fake["status"] == "completed" and fake["events"] == 1
    assert approve().status_code == 409 and fake["posted"] == 2

def test_reschedule_patches_the_same_event(fake, monkeypatch):
    patched = []
    async def patch(self, url, **kwargs):
        patched.append(url)
        return httpx.Response(200, json={"id": kwargs["json"]["id"]})
    monkeypatch.setattr(httpx.AsyncClient, "patch", patch)
    r = TestClient(app).post(f"/api/calendar/{RUN}/approve", json={**EVENT, "event_id": "a" * 32})
    assert "updated" in r.json()["message"] and patched[0].endswith("a" * 32) and fake["posted"] == 0

def test_clash_needs_a_second_approval(fake):
    fake["busy"] = [{"id": "x", "summary": "Standup", "start": {"dateTime": "2027-06-01T11:00:00+05:30"}}]
    fake["google"] = [200]
    first = approve()
    assert first.status_code == 409 and "Standup" in first.json()["detail"] and fake["posted"] == 0
    assert approve().status_code == 200 and fake["posted"] == 1
