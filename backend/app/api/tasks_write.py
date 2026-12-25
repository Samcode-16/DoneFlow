from datetime import date
from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.api.auth import User, current_user
from app.database import supabase

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


class TaskEdit(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(None, min_length=1, max_length=200)
    priority: Literal["low", "medium", "high"] | None = None
    due_date: date | None = None

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Title cannot be blank")
        return cleaned


async def change(method: str, task_id: UUID, user: User, data: dict | None = None) -> dict:
    rows = await supabase.query(method, "tasks", user.token, params={"id": f"eq.{task_id}"}, json=data)
    if not rows:
        raise HTTPException(404, "Task not found")
    return rows[0]


@router.patch("/{task_id}")
async def edit_task(task_id: UUID, edit: TaskEdit, user: User = Depends(current_user)):
    data = edit.model_dump(mode="json", exclude_unset=True)
    if not data or ("title" in data and data["title"] is None) or ("priority" in data and data["priority"] is None):
        raise HTTPException(422, "Nothing valid to change")
    return await change("PATCH", task_id, user, data)


@router.post("/{task_id}/complete")
async def complete_task(task_id: UUID, user: User = Depends(current_user)):
    return await change("PATCH", task_id, user, {"status": "completed"})


@router.delete("/{task_id}")
async def delete_task(task_id: UUID, confirm: bool = False, user: User = Depends(current_user)):
    if not confirm:
        raise HTTPException(409, "Confirm deletion first")
    return await change("DELETE", task_id, user)
