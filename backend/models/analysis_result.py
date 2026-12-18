from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from backend.core.database import Base


class AnalysisResult(Base):
    __tablename__ = "analysis_results"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    category_id = Column(
        Integer, ForeignKey("categories.id", ondelete="SET NULL"), nullable=True, index=True
    )
    analysis_type = Column(String(100), nullable=False)  # e.g. "forecast", "anomaly"
    result = Column(Text, nullable=True)  # serialized output, e.g. JSON string
    created_at = Column(DateTime, server_default=func.now())

    user = relationship("User", back_populates="analysis_results")
    category = relationship("Category", back_populates="analysis_results")
