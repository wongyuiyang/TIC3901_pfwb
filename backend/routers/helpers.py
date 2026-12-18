# backend/routers/helpers.py
# Small shared helpers so every router handles "not found" and partial updates the same way.
from fastapi import HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session


def get_or_404(db: Session, model, obj_id: int):
    """Fetch a row by primary key, or respond 404 if it doesn't exist."""
    obj = db.get(model, obj_id)
    if obj is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"{model.__name__} {obj_id} not found",
        )
    return obj


def ensure_exists(db: Session, model, obj_id: int | None, field: str):
    """Check a foreign key sent in a request body points at a real row.

    Without this, a bad user_id / category_id makes MySQL raise an IntegrityError,
    which FastAPI turns into an unhelpful 500.
    """
    if obj_id is not None and db.get(model, obj_id) is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"{field} {obj_id} does not exist",
        )


def reject_nulls(data: BaseModel, *fields: str):
    """Update schemas make every field optional, so a client *could* send
    {"amount": null}. For NOT NULL columns that would crash on commit, so refuse it here.
    """
    nulls = [f for f in fields if f in data.model_fields_set and getattr(data, f) is None]
    if nulls:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"These fields cannot be null: {', '.join(nulls)}",
        )


def apply_updates(obj, data: BaseModel) -> dict:
    """Copy only the fields the client actually sent (PATCH semantics) onto obj."""
    changes = data.model_dump(exclude_unset=True)
    for field, value in changes.items():
        setattr(obj, field, value)
    return changes
