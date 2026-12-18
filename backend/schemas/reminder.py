# backend/schemas/reminder.py
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

ReminderType = Literal["bill_due", "budget"]


class ReminderOut(BaseModel):
    """GET response. Reminders are created by the backend, never by the client."""

    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    type: ReminderType
    ref_id: int | None
    due_date: date | None
    message: str
    is_read: bool
    created_at: datetime | None


class UnreadCount(BaseModel):
    unread: int
