import asyncio
from app.agents import actions
from app.api.auth import User

def test_actions_are_validated_and_delete_waits(monkeypatch):
    changes, logged = [], []
    async def fake_change(method, task_id, user, data=None): changes.append((method, task_id, data))
    async def fake_query(method, table, token, *, params=None, json=None):
        logged.append((method, table, json))
        return [{"id": "run-1"}]
    monkeypatch.setattr(actions.tasks_write, "change", fake_change)
    monkeypatch.setattr(actions.supabase, "query", fake_query)
    def call(name, args): return {"function": {"name": name, "arguments": args}}
    lines, deletes = asyncio.run(actions.execute(User("u", "t"), [
        call("complete_task", '{"task_id": "a"}'), call("delete_task", '{"task_id": "a"}'),
        call("complete_task", '{"task_id": "someone-else"}')], [{"id": "a", "title": "Proposal"}]))
    assert changes == [("PATCH", "a", {"status": "completed"})]
    assert deletes == [{"id": "a", "title": "Proposal"}] and "failed" in lines[-1]
    assert [(t, j["tool"], j["status"]) for _, t, j in logged] == [
        ("action_runs", "complete_task", "completed"),
        ("action_runs", "delete_task", "awaiting_approval"),
    ]
