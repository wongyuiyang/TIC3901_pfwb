# Setup

1. Ensure virtual environment is set up

2. Install FastAPI

`pip install fastapi`

3. Install Uvicorn

`pip install "uvicorn[standard]"`

4. Install pydantic-settings

`pip install pydantic-settings`

5. For modules in the database layer, install sqlalchemy, alembic, and pymysql

`pip install sqlalchemy alembic pymysql`

6. Activate alembic

`alembic init alembic`

## Uvicorn

1. To run uvicorn from repo root:

`uvicorn backend.main:app --reload`

## Database

1. To run database.py

`python -m backend.core.database`

# Error Handling

- A `user_id` or `category_id` that doesn't exist returns **422** with a clear message instead of a MySQL error.
- A duplicate username, email or category name returns **409**.
- A missing id returns **404**.
- An explicit `null` on a required field in a PATCH returns **422**.
- A budget PATCH that would put the end date before the start date returns **422**, and the budget is left unchanged.
- Setting a category on a transaction marks `category_source="user"`. When no category is given, it's left empty, and a `TODO` marks where the ML service will fill it in later.

# Password Hashing

Current users do not have plain or hashed passwords, only placeholders `sample_hash`.

To give users a real password through the API:

```
PATCH /users/2
{"password": "testpass123"}
```

The update endpoint runs the password through `hash_password`, so `password_hash` becomes a proper hash. The user keeps the same `id`, so any transactions already linked to them stay connected.