# backend/schemas/category.py
from pydantic import BaseModel, ConfigDict, Field


class CategoryBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class CategoryCreate(CategoryBase):
    """POST request body."""


class CategoryOut(CategoryBase):
    """GET response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
