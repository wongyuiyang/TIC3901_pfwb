# backend/routers/analysis_results.py
# Read-only for clients: rows are written by the backend/ML pipeline (a future service),
# so there are no POST or PATCH endpoints here.
from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.core.database import get_db
from backend.models.analysis_result import AnalysisResult
from backend.routers.helpers import get_or_404
from backend.schemas.analysis_result import AnalysisResultOut
from backend.schemas.common import AnalysisType

router = APIRouter(prefix="/analysis-results", tags=["analysis results"])


@router.get("/", response_model=list[AnalysisResultOut])
def list_analysis_results(
    user_id: int | None = None,
    analysis_type: AnalysisType | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    stmt = select(AnalysisResult)
    if user_id is not None:
        stmt = stmt.where(AnalysisResult.user_id == user_id)
    if analysis_type is not None:
        stmt = stmt.where(AnalysisResult.analysis_type == analysis_type)

    stmt = stmt.order_by(AnalysisResult.created_at.desc()).offset(skip).limit(limit)
    return db.execute(stmt).scalars().all()


@router.get("/{result_id}", response_model=AnalysisResultOut)
def get_analysis_result(result_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, AnalysisResult, result_id)


@router.delete("/{result_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_analysis_result(result_id: int, db: Session = Depends(get_db)):
    result = get_or_404(db, AnalysisResult, result_id)
    db.delete(result)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
