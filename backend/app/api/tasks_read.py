from fastapi import APIRouter, Depends
from app.agents.agent import TaskDraft
from app.api.auth import User, current_user
from app.database import supabase

router = APIRouter(prefix="/api/tasks", tags=["tasks"])

async def save(user: User, tasks: list[dict]) -> list[dict]:
    # One insert, so either all tasks are saved or none. user_id comes from the database.
    return await supabase.query("POST", "tasks", user.token, json=tasks)

@router.get("")
async def list_tasks(user: User = Depends(current_user)):
    return await supabase.query("GET", "tasks", user.token,
                                params={"order": "due_date.asc.nullslast", "limit": "100"})

@router.post("", status_code=201)
async def create_task(task: TaskDraft, user: User = Depends(current_user)):
    return (await save(user, [task.model_dump(mode="json")]))[0]
