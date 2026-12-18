# backend/routers/__init__.py
# Collects every router into one, so main.py only needs:
#     from backend.routers import api_router
#     app.include_router(api_router)
from fastapi import APIRouter

from backend.routers import (
    analysis_results,
    budgets,
    categories,
    forecast,
    recurring_transactions,
    reminders,
    transactions,
    users,
)

api_router = APIRouter()
api_router.include_router(users.router)
api_router.include_router(categories.router)
api_router.include_router(transactions.router)
api_router.include_router(recurring_transactions.router)
api_router.include_router(budgets.router)
api_router.include_router(analysis_results.router)
api_router.include_router(forecast.router)
api_router.include_router(reminders.router)
