# backend/routers/budgets.py
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.core.database import get_db
from backend.models.budget import Budget
from backend.models.category import Category
from backend.models.user import User
from backend.routers.helpers import (
    apply_updates,
    ensure_exists,
    get_or_404,
    reject_nulls,
)
from backend.schemas.budget import BudgetCreate, BudgetOut, BudgetUpdate

router = APIRouter(prefix="/budgets", tags=["budgets"])

DUPLICATE_MESSAGE = "A budget for this category already covers this period. Edit it instead."


def _conflict(existing_id: int | None = None) -> HTTPException:
    detail = {"message": DUPLICATE_MESSAGE}
    if existing_id is not None:
        detail["existing_budget_id"] = existing_id
    return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)


def ensure_no_overlap(
    db: Session,
    user_id: int,
    category_id: int,
    start: date,
    end: date,
    exclude_id: int | None = None,
) -> None:
    """Raise 409 if this user already has a budget for this category whose
    date range overlaps [start, end]. Pass exclude_id when updating."""
    stmt = select(Budget.id).where(
        Budget.user_id == user_id,
        Budget.category_id == category_id,
        Budget.start_date <= end,
        Budget.end_date >= start,
    )
    if exclude_id is not None:
        stmt = stmt.where(Budget.id != exclude_id)
    existing_id = db.execute(stmt.limit(1)).scalar_one_or_none()
    if existing_id is not None:
        raise _conflict(existing_id)


def _commit_or_conflict(db: Session) -> None:
    # Catches the unique constraint if two requests slip past the overlap check together.
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise _conflict() from e


@router.post("/", response_model=BudgetOut, status_code=status.HTTP_201_CREATED)
def create_budget(data: BudgetCreate, db: Session = Depends(get_db)):
    ensure_exists(db, User, data.user_id, "user_id")
    ensure_exists(db, Category, data.category_id, "category_id")
    ensure_no_overlap(db, data.user_id, data.category_id, data.start_date, data.end_date)

    budget = Budget(**data.model_dump())
    db.add(budget)
    _commit_or_conflict(db)
    db.refresh(budget)
    return budget


@router.get("/", response_model=list[BudgetOut])
def list_budgets(
    user_id: int | None = None,
    category_id: int | None = None,
    active_on: date | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    # active_on=2026-10-15 returns budgets whose date range covers that day.
    stmt = select(Budget)
    if user_id is not None:
        stmt = stmt.where(Budget.user_id == user_id)
    if category_id is not None:
        stmt = stmt.where(Budget.category_id == category_id)
    if active_on is not None:
        stmt = stmt.where(Budget.start_date <= active_on, Budget.end_date >= active_on)

    stmt = stmt.order_by(Budget.start_date.desc()).offset(skip).limit(limit)
    return db.execute(stmt).scalars().all()


@router.get("/{budget_id}", response_model=BudgetOut)
def get_budget(budget_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, Budget, budget_id)


@router.patch("/{budget_id}", response_model=BudgetOut)
def update_budget(budget_id: int, data: BudgetUpdate, db: Session = Depends(get_db)):
    budget = get_or_404(db, Budget, budget_id)
    reject_nulls(data, "category_id", "amount", "start_date", "end_date")
    if "category_id" in data.model_fields_set:
        ensure_exists(db, Category, data.category_id, "category_id")

    # Work out the merged values before touching the row, so the checks below
    # don't leave a half-applied object in the session.
    fields = data.model_fields_set
    category_id = data.category_id if "category_id" in fields else budget.category_id
    start_date = data.start_date if "start_date" in fields else budget.start_date
    end_date = data.end_date if "end_date" in fields else budget.end_date

    # The schema can't check this on a partial update, so check the merged result.
    if end_date < start_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="end_date must be on or after start_date",
        )

    ensure_no_overlap(db, budget.user_id, category_id, start_date, end_date, exclude_id=budget.id)

    changes = apply_updates(budget, data)
    # A new amount, warning % or period means the old warning no longer applies.
    if changes.keys() & {"amount", "warn_at_percent", "start_date", "end_date", "category_id"}:
        budget.alert_sent = False

    _commit_or_conflict(db)
    db.refresh(budget)
    return budget


@router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_budget(budget_id: int, db: Session = Depends(get_db)):
    budget = get_or_404(db, Budget, budget_id)
    db.delete(budget)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
