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


def test_draft_email_defaults_to_no_translation(monkeypatch):
    seen = []

    async def fake_token(user_id):
        return "google-tok"

    async def fake_create(draft, user, google):
        seen.append(draft)
        return {"id": "d1", "recipient": draft.recipient, "subject": draft.subject, "body": draft.body}

    monkeypatch.setattr(actions, "get_access_token", fake_token)
    monkeypatch.setattr(actions.email, "create", fake_create)

    def call(args):
        return {"function": {"name": "draft_email", "arguments": args}}

    lines, _ = asyncio.run(actions.execute(User("u", "t"), [
        call('{"recipient": "a@example.com", "subject": "ರಜೆ", "body": "ನಮಸ್ಕಾರ"}'),
        call('{"recipient": "b@example.com", "subject": "ರಜೆ", "body": "ನಮಸ್ಕಾರ", "translate_to_english": true}'),
    ], []))
    assert [d.translate_to_english for d in seen] == [False, True]
    assert "a@example.com" in lines[0] and "b@example.com" in lines[1]


def test_translate_email_draft_validates_ownership_and_logs(monkeypatch):
    translated, logged = [], []

    async def fake_token(user_id):
        return "google-tok"

    async def fake_translate(draft_id, user, google):
        translated.append((draft_id, google))
        return {"id": draft_id, "recipient": "a@example.com", "subject": "Leave request", "body": "Hello"}

    async def fake_query(method, table, token, *, params=None, json=None):
        logged.append((method, table, json))
        return [{"id": "run-1"}]

    monkeypatch.setattr(actions, "get_access_token", fake_token)
    monkeypatch.setattr(actions.email, "translate_existing_draft", fake_translate)
    monkeypatch.setattr(actions.supabase, "query", fake_query)

    def call(draft_id):
        return {"function": {"name": "translate_email_draft", "arguments": f'{{"draft_id": "{draft_id}"}}'}}

    lines, _ = asyncio.run(actions.execute(
        User("u", "t"),
        [call("d1"), call("other-user-draft")],
        [],
        drafts=[{"id": "d1", "recipient": "a@example.com", "subject": "ರಜೆ", "body": "ನಮಸ್ಕಾರ"}],
    ))
    assert translated == [("d1", "google-tok")]
    assert "translated to English" in lines[0]
    assert "Leave request" in lines[0]
    assert "failed" in lines[1]
    assert logged == [(
        "POST",
        "action_runs",
        {
            "tool": "translate_email_draft",
            "input": {"draft_id": "d1", "to": "a@example.com", "subject": "Leave request"},
            "status": "completed",
            "result": "Translated draft: Leave request",
        },
    )]
