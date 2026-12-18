# backend/schemas/analysis_result.py
# Analysis results are produced by the backend/ML pipeline, never sent by the client,
# so there's no Update schema. AnalysisResultCreate is for internal (service) use.
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from backend.schemas.common import AnalysisType


class AnalysisResultBase(BaseModel):
    category_id: int | None = None
    analysis_type: AnalysisType
    result: str | None = None  # serialized output, e.g. a JSON string


class AnalysisResultCreate(AnalysisResultBase):
    """POST request body."""

    user_id: int


class AnalysisResultOut(AnalysisResultBase):
    """GET response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    created_at: datetime | None
