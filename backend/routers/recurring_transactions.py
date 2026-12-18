# backend/routers/recurring_transactions.py
from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.core.database import get_db
from backend.models.category import Category
from backend.models.recurring_transaction import RecurringTransaction
from backend.models.user import User
from backend.routers.helpers import (
    apply_updates,
    ensure_exists,
    get_or_404,
    reject_nulls,
)
from backend.schemas.recurring_transaction import (
    RecurringTransactionCreate,
    RecurringTransactionOut,
    RecurringTransactionUpdate,
)

router = APIRouter(prefix="/recurring-transactions", tags=["recurring transactions"])


@router.post("/", response_model=RecurringTransactionOut, status_code=status.HTTP_201_CREATED)
def create_recurring_transaction(data: RecurringTransactionCreate, db: Session = Depends(get_db)):
    ensure_exists(db, User, data.user_id, "user_id")
    ensure_exists(db, Category, data.category_id, "category_id")

    recurring = RecurringTransaction(**data.model_dump())
    db.add(recurring)
    db.commit()
    db.refresh(recurring)
    return recurring


@router.get("/", response_model=list[RecurringTransactionOut])
def list_recurring_transactions(
    user_id: int | None = None,
    active: bool | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    stmt = select(RecurringTransaction)
    if user_id is not None:
        stmt = stmt.where(RecurringTransaction.user_id == user_id)
    if active is not None:
        stmt = stmt.where(RecurringTransaction.active == active)

    stmt = stmt.order_by(RecurringTransaction.next_date).offset(skip).limit(limit)
    return db.execute(stmt).scalars().all()


@router.get("/{recurring_id}", response_model=RecurringTransactionOut)
def get_recurring_transaction(recurring_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, RecurringTransaction, recurring_id)


@router.patch("/{recurring_id}", response_model=RecurringTransactionOut)
def update_recurring_transaction(
    recurring_id: int, data: RecurringTransactionUpdate, db: Session = Depends(get_db)
):
    recurring = get_or_404(db, RecurringTransaction, recurring_id)
    reject_nulls(data, "amount", "transaction_type", "frequency")
    if "category_id" in data.model_fields_set:
        ensure_exists(db, Category, data.category_id, "category_id")

    apply_updates(recurring, data)
    db.commit()
    db.refresh(recurring)
    return recurring


@router.delete("/{recurring_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_recurring_transaction(recurring_id: int, db: Session = Depends(get_db)):
    recurring = get_or_404(db, RecurringTransaction, recurring_id)
    db.delete(recurring)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
