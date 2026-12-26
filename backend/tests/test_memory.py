import asyncio
from app.agents import agent

def test_pending_tasks_and_history_reach_the_model(monkeypatch):
    seen = []
    async def fake_chat(messages, tools):
        seen.extend(messages)
        return {"content": "You have one task."}
    monkeypatch.setattr(agent.sarvam, "is_live", lambda: True)
    monkeypatch.setattr(agent.sarvam, "chat", fake_chat)
    asyncio.run(agent.run("what is left?", [{"role": "user", "content": "hi"}],
                          [{"title": "Finish proposal", "due_date": "2026-12-26"}]))
    assert "Finish proposal" in seen[0]["content"] and seen[1]["content"] == "hi"
