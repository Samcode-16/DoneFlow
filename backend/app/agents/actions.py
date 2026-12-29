"""Chat actions on existing tasks and email drafts. Every argument is validated here."""
import json
from fastapi import HTTPException
from app.api import email, tasks_write
from app.api.auth import User
from app.database import supabase
from app.integrations.google_auth import get_access_token

def tool(name: str, description: str, required: list, fields: list) -> dict:
    return {"type": "function", "function": {"name": name, "description": description,
        "parameters": {"type": "object", "required": required,
                       "properties": {f: {"type": "string"} for f in fields}}}}

TOOLS = [
    tool("complete_task", "Mark an existing task done.", ["task_id"], ["task_id"]),
    tool("update_task", "Change an existing task. due_date is YYYY-MM-DD; priority is low, medium or high.",
         ["task_id"], ["task_id", "title", "due_date", "priority"]),
    tool("delete_task", "Ask to delete a task. The user confirms in the app.", ["task_id"], ["task_id"]),
    {
        "type": "function",
        "function": {
            "name": "draft_email",
            "description": (
                "Save a Gmail draft, never send. Only if the user gave the recipient's address. "
                "Keep subject and body in the user's own language and script; set translate_to_english "
                "to true ONLY if the user explicitly asks to translate the email to English."
            ),
            "parameters": {
                "type": "object",
                "required": ["recipient", "subject", "body"],
                "properties": {
                    "recipient": {"type": "string"},
                    "subject": {"type": "string"},
                    "body": {"type": "string"},
                    "translate_to_english": {
                        "type": "boolean",
                        "description": "True only when the user explicitly asks to translate the email to English.",
                    },
                },
            },
        },
    },
    tool(
        "translate_email_draft",
        "Translate an existing pending Gmail draft (subject and body) to English. "
        "Call only when the user asks to translate an email draft.",
        ["draft_id"],
        ["draft_id"],
    ),
]
NAMES = {t["function"]["name"] for t in TOOLS}

def _as_bool(value) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        return value.strip().lower() in {"true", "1", "yes"}
    return False

async def _log_action(user: User, tool_name: str, payload: dict, status: str, result: str) -> None:
    try:
        await supabase.query(
            "POST",
            "action_runs",
            user.token,
            json={"tool": tool_name, "input": payload, "status": status, "result": result},
        )
    except supabase.SupabaseError:
        pass  # Do not fail an already-completed task action if audit logging hiccups


async def execute(user: User, calls: list, pending: list, drafts: list | None = None) -> tuple[list[str], list[dict]]:
    """Returns reply lines and the deletions waiting for confirmation."""
    lines, deletes = [], []
    known = {t["id"]: t["title"] for t in pending}
    known_drafts = {d["id"]: d for d in (drafts or [])}
    done = set()
    for call in calls[:5]:
        name, raw = call["function"]["name"], call["function"].get("arguments", "")
        if (name, raw) in done:
            continue
        done.add((name, raw))
        try:
            args = json.loads(raw)
            if name == "draft_email":
                if "translate_to_english" in args:
                    args["translate_to_english"] = _as_bool(args["translate_to_english"])
                draft = email.Draft(**args)
                saved = await email.create(draft, user, await get_access_token(user.id))
                lines.append(f"Gmail draft saved for {saved['recipient']}: “{saved['subject']}”. It has not been sent.")
                continue
            if name == "translate_email_draft":
                draft_id = args["draft_id"]
                if draft_id not in known_drafts:
                    raise KeyError(draft_id)
                updated = await email.translate_existing_draft(draft_id, user, await get_access_token(user.id))
                await _log_action(
                    user,
                    name,
                    {"draft_id": draft_id, "to": updated["recipient"], "subject": updated["subject"]},
                    "completed",
                    f"Translated draft: {updated['subject']}",
                )
                lines.append(
                    f"Gmail draft translated to English for {updated['recipient']}: “{updated['subject']}”. It has not been sent."
                )
                continue
            task_id = args.pop("task_id")
            title = known[task_id]  # only the user's own unfinished tasks
            if name == "delete_task":
                deletes.append({"id": task_id, "title": title})
                await _log_action(user, name, {"task_id": task_id, "title": title},
                                  "awaiting_approval", "Waiting for user confirmation")
                lines.append(f"Confirm below to delete: {title}")
            elif name == "complete_task":
                await tasks_write.change("PATCH", task_id, user, {"status": "completed"})
                await _log_action(user, name, {"task_id": task_id, "title": title},
                                  "completed", f"Completed: {title}")
                lines.append(f"Completed: {title}")
            else:
                data = tasks_write.TaskEdit(**{k: v for k, v in args.items() if v}).model_dump(
                    mode="json", exclude_unset=True)
                if not data:
                    raise ValueError("nothing to change")
                await tasks_write.change("PATCH", task_id, user, data)
                updated_title = data.get("title", title)
                await _log_action(user, name, {"task_id": task_id, **data},
                                  "completed", f"Updated: {updated_title}")
                lines.append(f"Updated: {updated_title}")
        except HTTPException as e:
            lines.append(f"{name} failed: {e.detail}")
        except (supabase.SupabaseError, KeyError, TypeError, ValueError, AttributeError):
            lines.append(f"{name} failed. Please check the details and try again.")
    return lines, deletes
