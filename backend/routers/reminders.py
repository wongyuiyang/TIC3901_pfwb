# backend/routers/reminders.py
# The bell icon. Reminders are written by backend/services/reminders.py, never POSTed.
from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from backend.core.database import get_db
from backend.models.reminder import Reminder
from backend.routers.helpers import get_or_404
from backend.schemas.reminder import ReminderOut, UnreadCount

router = APIRouter(prefix="/reminders", tags=["reminders"])


@router.get("/", response_model=list[ReminderOut])
def list_reminders(
    user_id: int,  # TEMPORARY until JWT auth
    unread_only: bool = False,
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    stmt = select(Reminder).where(Reminder.user_id == user_id)
    if unread_only:
        stmt = stmt.where(Reminder.is_read.is_(False))
    stmt = stmt.order_by(Reminder.created_at.desc(), Reminder.id.desc()).offset(skip).limit(limit)
    return db.execute(stmt).scalars().all()


# Declared above /{reminder_id} so "unread-count" is not parsed as an id.
@router.get("/unread-count", response_model=UnreadCount)
def unread_count(user_id: int, db: Session = Depends(get_db)):
    n = db.execute(
        select(func.count()).where(Reminder.user_id == user_id, Reminder.is_read.is_(False))
    ).scalar_one()
    return UnreadCount(unread=n)


@router.post("/read-all", status_code=status.HTTP_204_NO_CONTENT)
def mark_all_read(user_id: int, db: Session = Depends(get_db)):
    db.execute(
        update(Reminder)
        .where(Reminder.user_id == user_id, Reminder.is_read.is_(False))
        .values(is_read=True)
    )
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch("/{reminder_id}/read", response_model=ReminderOut)
def mark_read(reminder_id: int, db: Session = Depends(get_db)):
    reminder = get_or_404(db, Reminder, reminder_id)
    reminder.is_read = True
    db.commit()
    db.refresh(reminder)
    return reminder


@router.delete("/{reminder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_reminder(reminder_id: int, db: Session = Depends(get_db)):
    reminder = get_or_404(db, Reminder, reminder_id)
    db.delete(reminder)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
