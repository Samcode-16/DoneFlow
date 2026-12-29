import datetime as dt
import os
from collections import Counter
from fastapi import Depends, HTTPException
from app.api.auth import User, current_user

used: Counter = Counter()  # resets when the server restarts

def limited_user(user: User = Depends(current_user)) -> User:
    """Stops one account from spending all the shared AI credits."""
    key = (user.id, dt.date.today())
    if used[key] >= int(os.getenv("MAX_USER_CALLS", "40")):
        raise HTTPException(429, "You have reached today's demo limit")
    used[key] += 1
    return user
