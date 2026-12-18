# backend/models/budget.py
from sqlalchemy import (
    DECIMAL,
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from backend.core.database import Base


class Budget(Base):
    __tablename__ = "budgets"
    # DB-level backstop against duplicates (e.g. two POSTs racing each other).
    # Overlapping ranges with different start dates are caught in the router.
    __table_args__ = (
        UniqueConstraint(
            "user_id", "category_id", "start_date", name="uq_budget_user_category_start"
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    # NOT NULL, so SET NULL isn't possible here. CASCADE removes a category's budgets
    # when the category is deleted; use RESTRICT instead if that should be blocked.
    category_id = Column(
        Integer, ForeignKey("categories.id", ondelete="CASCADE"), nullable=False, index=True
    )
    amount = Column(DECIMAL(10, 2), nullable=False)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    created_at = Column(DateTime, server_default=func.now())
    warn_at_percent = Column("Warn_at_percent", Integer, nullable=True)  # e.g. 80
    alert_sent = Column(Boolean, nullable=False, server_default="0")
    user = relationship("User", back_populates="budgets")
    category = relationship("Category", back_populates="budgets")
