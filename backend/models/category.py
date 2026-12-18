from sqlalchemy import Column, Integer, String
from sqlalchemy.orm import relationship

from backend.core.database import Base


class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False, unique=True)

    # passive_deletes=True: when a category is deleted, leave the child rows to the
    # database's ON DELETE rules (SET NULL for these three, CASCADE for budgets).
    # Without it, SQLAlchemy tries to null out budgets.category_id itself, which fails
    # because that column is NOT NULL.
    transactions = relationship("Transaction", back_populates="category", passive_deletes=True)
    recurring_transactions = relationship(
        "RecurringTransaction", back_populates="category", passive_deletes=True
    )
    analysis_results = relationship(
        "AnalysisResult", back_populates="category", passive_deletes=True
    )
    budgets = relationship(
        "Budget",
        back_populates="category",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
