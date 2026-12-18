# backend/routers/transactions.py
from datetime import datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.core.database import get_db
from backend.models.category import Category
from backend.models.transaction import Transaction
from backend.models.user import User
from backend.routers.helpers import (
    apply_updates,
    ensure_exists,
    get_or_404,
    reject_nulls,
)
from backend.schemas.common import TransactionType
from backend.schemas.transaction import (
    TransactionCreate,
    TransactionOut,
    TransactionSummary,
    TransactionUpdate,
)
from backend.services.reminders import check_budget

router = APIRouter(prefix="/transactions", tags=["transactions"])

# Pagination settings for GET /transactions/
DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100
TOTAL_COUNT_HEADER = "X-Total-Count"


def _apply_filters(
    stmt,
    user_id: int | None = None,
    category_id: int | None = None,
    transaction_type: TransactionType | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
):
    """Add the optional WHERE filters shared by the list and summary endpoints,
    so the table and the totals cards always cover exactly the same rows."""
    if user_id is not None:
        stmt = stmt.where(Transaction.user_id == user_id)
    if category_id is not None:
        stmt = stmt.where(Transaction.category_id == category_id)
    if transaction_type is not None:
        stmt = stmt.where(Transaction.transaction_type == transaction_type)
    if start_date is not None:
        stmt = stmt.where(Transaction.transaction_date >= start_date)
    if end_date is not None:
        stmt = stmt.where(Transaction.transaction_date <= end_date)
    return stmt


@router.post("/", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
def create_transaction(data: TransactionCreate, db: Session = Depends(get_db)):
    ensure_exists(db, User, data.user_id, "user_id")
    ensure_exists(db, Category, data.category_id, "category_id")

    transaction = Transaction(**data.model_dump())
    if data.category_id is not None:
        transaction.category_source = "user"
    # TODO (services/ml_service.py): if no category was given, have the ML model
    # predict one and set category_id, category_source="ml" and category_confidence.

    db.add(transaction)
    db.commit()
    db.refresh(transaction)
    check_budget(db, transaction)
    return transaction


@router.get("/", response_model=list[TransactionOut])
def list_transactions(
    response: Response,
    user_id: int | None = None,
    category_id: int | None = None,
    transaction_type: TransactionType | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(DEFAULT_PAGE_SIZE, ge=1, le=MAX_PAGE_SIZE),
    db: Session = Depends(get_db),
):
    # All filters are optional, e.g. GET /transactions/?user_id=1&transaction_type=expense
    # Pagination: page N (1-based) of size L is GET /transactions/?skip=(N-1)*L&limit=L
    # The total number of matching rows (across all pages) is returned in the
    # X-Total-Count response header, so the client can work out the page count.
    stmt = _apply_filters(
        select(Transaction), user_id, category_id, transaction_type, start_date, end_date
    )

    # Count every row that matches the filters, before the page is cut out.
    total = db.execute(select(func.count()).select_from(stmt.subquery())).scalar_one()
    response.headers[TOTAL_COUNT_HEADER] = str(total)

    # id is a tiebreaker so rows sharing a date keep a fixed order across pages.
    stmt = (
        stmt.order_by(Transaction.transaction_date.desc(), Transaction.id.desc())
        .offset(skip)
        .limit(limit)
    )
    return db.execute(stmt).scalars().all()


@router.get("/summary", response_model=TransactionSummary)
def summarize_transactions(
    user_id: int | None = None,
    category_id: int | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    db: Session = Depends(get_db),
):
    # Totals over EVERY row matching the filters (not one page), computed in SQL:
    #   SELECT transaction_type, SUM(amount) ... WHERE <filters> GROUP BY transaction_type
    # Takes the same filters as GET /transactions/ except transaction_type and paging.
    # Must stay declared above /{transaction_id}, or "summary" is parsed as an id.
    stmt = select(
        Transaction.transaction_type,
        func.coalesce(func.sum(Transaction.amount), 0),
    )
    stmt = _apply_filters(
        stmt,
        user_id=user_id,
        category_id=category_id,
        start_date=start_date,
        end_date=end_date,
    )
    stmt = stmt.group_by(Transaction.transaction_type)

    totals = {"income": Decimal(0), "expense": Decimal(0)}
    for tx_type, amount in db.execute(stmt).all():
        if tx_type in totals:  # ignore any unexpected type values in the table
            totals[tx_type] = Decimal(amount)

    return TransactionSummary(
        income=totals["income"],
        expenses=totals["expense"],
        net=totals["income"] - totals["expense"],
    )


@router.get("/{transaction_id}", response_model=TransactionOut)
def get_transaction(transaction_id: int, db: Session = Depends(get_db)):
    return get_or_404(db, Transaction, transaction_id)


@router.patch("/{transaction_id}", response_model=TransactionOut)
def update_transaction(transaction_id: int, data: TransactionUpdate, db: Session = Depends(get_db)):
    transaction = get_or_404(db, Transaction, transaction_id)
    reject_nulls(data, "transaction_date", "amount", "transaction_type")
    if "category_id" in data.model_fields_set:
        ensure_exists(db, Category, data.category_id, "category_id")

    changes = apply_updates(transaction, data)

    # A category chosen by the user overrides whatever the ML model predicted.
    if "category_id" in changes:
        transaction.category_source = "user" if changes["category_id"] is not None else None
        transaction.category_confidence = None

    db.commit()
    db.refresh(transaction)
    check_budget(db, transaction)
    return transaction


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_transaction(transaction_id: int, db: Session = Depends(get_db)):
    transaction = get_or_404(db, Transaction, transaction_id)
    db.delete(transaction)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
