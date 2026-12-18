# Import every model here so that:
# 1. All classes are registered on Base before relationships ("User", "Budget", ...) are resolved.
# 2. Alembic sees every table when env.py does `from backend.models import *` / imports Base.
from backend.models.analysis_result import AnalysisResult
from backend.models.budget import Budget
from backend.models.category import Category
from backend.models.recurring_transaction import RecurringTransaction
from backend.models.reminder import Reminder
from backend.models.transaction import Transaction
from backend.models.user import User

__all__ = [
    "AnalysisResult",
    "Budget",
    "Category",
    "RecurringTransaction",
    "Reminder",
    "Transaction",
    "User",
]
