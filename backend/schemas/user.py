# backend/schemas/user.py
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserBase(BaseModel):
    username: str = Field(min_length=3, max_length=100)
    email: EmailStr


class UserCreate(UserBase):
    """POST request body."""

    # Plain password in the request; the backend hashes it into password_hash.
    password: str = Field(min_length=8, max_length=128)


class UserUpdate(BaseModel):
    """PATCH request body."""

    username: str | None = Field(default=None, min_length=3, max_length=100)
    email: EmailStr | None = None
    password: str | None = Field(default=None, min_length=8, max_length=128)
    starting_balance: Decimal | None = Field(default=None, max_digits=12, decimal_places=2)


class UserOut(UserBase):
    """GET response."""

    # Never includes password_hash.
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime | None
    starting_balance: Decimal
