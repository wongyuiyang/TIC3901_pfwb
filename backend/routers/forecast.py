
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.core.database import get_db
from ml.src.train_forecast import get_forecast

router = APIRouter(prefix="/forecast", tags=["forecast"])


@router.get("/")
def get_spending_forecast(
    user_id: int = 1,
    db: Session = Depends(get_db),
):
    try:
        return get_forecast(db, user_id)

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e),
        ) from e

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to generate forecast: {e!s}",
        ) from e
