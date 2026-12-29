import asyncio
from app.agents import agent

def test_claim_without_tool_call_is_corrected(monkeypatch):
    async def fake_chat(messages, tools): return {"content": "Your reminder is set."}
    monkeypatch.setattr(agent.sarvam, "is_live", lambda: True)
    monkeypatch.setattr(agent.sarvam, "chat", fake_chat)
    reply = asyncio.run(agent.run("Remind me tomorrow at 9 am"))["reply"]
    assert "nothing has been scheduled" in reply
