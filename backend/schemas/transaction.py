# backend/schemas/transaction.py
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from backend.schemas.common import CategorySource, TransactionType

# Amount is always positive; transaction_type says whether it's money in or out.
Amount = Field(gt=0, max_digits=10, decimal_places=2)


class TransactionBase(BaseModel):
    category_id: int | None = None
    transaction_date: datetime
    description: str | None = Field(default=None, max_length=255)
    amount: Decimal = Amount
    transaction_type: TransactionType


class TransactionCreate(TransactionBase):
    """POST request body."""

    # TEMPORARY: auth is deferred, so the client sends user_id for now.
    # Once JWT is in, remove this and take the user from the token instead.
    user_id: int
    # category_source / category_confidence are not accepted from the client:
    # the backend sets them ("user" if category_id was given, else ML fills them in).


class TransactionUpdate(BaseModel):
    """PATCH request body."""

    # Every field optional, for PATCH. Changing category_id should set
    # category_source to "user" server-side.
    category_id: int | None = None
    transaction_date: datetime | None = None
    description: str | None = Field(default=None, max_length=255)
    amount: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    transaction_type: TransactionType | None = None


class TransactionOut(TransactionBase):
    """GET response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    category_source: CategorySource | None
    category_confidence: Decimal | None
    created_at: datetime | None


class TransactionSummary(BaseModel):
    """GET /transactions/summary response: totals over every row matching the filters."""

    income: Decimal
    expenses: Decimal
    net: Decimal
