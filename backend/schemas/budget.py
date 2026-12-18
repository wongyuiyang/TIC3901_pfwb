# backend/schemas/budget.py
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class BudgetBase(BaseModel):
    category_id: int
    amount: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    start_date: date
    end_date: date
    warn_at_percent: int | None = Field(default=None, ge=1, le=100)  # None = no warning

    @model_validator(mode="after")
    def check_dates(self):
        if self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date")
        return self


class BudgetCreate(BudgetBase):
    """POST request body."""

    user_id: int  # TEMPORARY until JWT auth


class BudgetUpdate(BaseModel):
    """PATCH request body."""

    # Partial update: the start/end check needs the stored row too,
    # so do it in the service after merging these fields.
    category_id: int | None = None
    amount: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    start_date: date | None = None
    end_date: date | None = None
    warn_at_percent: int | None = Field(default=None, ge=1, le=100)


class BudgetOut(BudgetBase):
    """GET response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    created_at: datetime | None
    alert_sent: bool
