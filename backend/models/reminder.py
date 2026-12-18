# backend/models/reminder.py
from sqlalchemy import (
    TIMESTAMP,
    Boolean,
    CheckConstraint,
    Column,
    Date,
    ForeignKey,
    Integer,
    String,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from backend.core.database import Base


class Reminder(Base):
    __tablename__ = "reminders"
    __table_args__ = (CheckConstraint("type in ('bill_due','budget')", name="chk_reminders_type"),)
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    type = Column(String(20), nullable=False)  # "bill_due" or "budget"
    # bill_due -> recurring_transactions.id, budget -> budgets.id (no FK in the DB)
    ref_id = Column(Integer, nullable=True)
    due_date = Column(Date, nullable=True)
    message = Column(String(255), nullable=False)
    is_read = Column(Boolean, server_default="0")
    created_at = Column(TIMESTAMP, server_default=func.now())
    user = relationship("User", back_populates="reminders")
