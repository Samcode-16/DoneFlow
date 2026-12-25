"""Shared helpers for recording action runs and explicit user approvals."""
from typing import Literal
from app.database import supabase

Decision = Literal["approved", "rejected"]


async def start_approved_action(
    user_token: str,
    tool: str,
    action_input: dict,
    decision: Decision = "approved",
) -> dict:
    """Create a running action_run and its matching approval record."""
    runs = await supabase.query(
        "POST",
        "action_runs",
        user_token,
        json={"tool": tool, "status": "running", "input": action_input},
    )
    run = runs[0]
    await supabase.query(
        "POST",
        "approvals",
        user_token,
        json={"action_id": run["id"], "decision": decision},
    )
    return run


async def finish_action(
    user_token: str,
    action_id: str,
    *,
    completed: bool,
    result: str,
) -> dict:
    """Mark an action_run completed or failed with its outcome message."""
    rows = await supabase.query(
        "PATCH",
        "action_runs",
        user_token,
        params={"id": f"eq.{action_id}"},
        json={"status": "completed" if completed else "failed", "result": result},
    )
    return rows[0] if rows else {}


async def record_rejected_action(
    user_token: str,
    tool: str,
    action_input: dict,
    reason: str = "Rejected by user",
) -> dict:
    """Log an action that the user explicitly declined before execution."""
    runs = await supabase.query(
        "POST",
        "action_runs",
        user_token,
        json={"tool": tool, "status": "rejected", "input": action_input, "result": reason},
    )
    run = runs[0]
    await supabase.query(
        "POST",
        "approvals",
        user_token,
        json={"action_id": run["id"], "decision": "rejected"},
    )
    return run
