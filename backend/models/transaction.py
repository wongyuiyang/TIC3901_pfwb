from sqlalchemy import DECIMAL, Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from backend.core.database import Base


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    category_id = Column(
        Integer, ForeignKey("categories.id", ondelete="SET NULL"), nullable=True, index=True
    )
    transaction_date = Column(DateTime, nullable=False)
    description = Column(String(255), nullable=True)
    amount = Column(DECIMAL(10, 2), nullable=False)
    transaction_type = Column(String(50), nullable=False)

    # Who assigned the category, e.g. "user" or "ml", and the model's confidence (0.0000-1.0000).
    category_source = Column(String(20), nullable=True)
    category_confidence = Column(DECIMAL(5, 4), nullable=True)

    created_at = Column(DateTime, server_default=func.now())

    user = relationship("User", back_populates="transactions")
    category = relationship("Category", back_populates="transactions")
