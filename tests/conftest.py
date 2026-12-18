# tests/conftest.py
# Shared pytest fixtures. pytest loads this file automatically.
#
# Tests run against a fresh in-memory SQLite database, never the real MySQL one,
# so they can't damage team data and need no network or .env to run.
import os

# Importing backend.core.config builds Settings(), which needs these DB values.
# setdefault keeps any real .env values; these are only placeholders for when
# there's no .env (e.g. a teammate's machine or CI). No connection is made.
for key in ("DB_USER", "DB_PASSWORD", "DB_HOST", "DB_NAME"):
    os.environ.setdefault(key, "test")

import pytest  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from backend import models  # noqa: E402, F401  (registers every table on Base)
from backend.core.database import Base  # noqa: E402
from backend.models import User  # noqa: E402


@pytest.fixture
def db():
    """A brand-new empty database for each test, thrown away afterwards."""
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        yield session
    engine.dispose()


@pytest.fixture
def user(db):
    """One user to own the test rows."""
    u = User(username="tester", email="tester@example.com", password_hash="x")
    db.add(u)
    db.commit()
    return u