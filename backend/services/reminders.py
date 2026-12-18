# backend/services/reminders.py
# Writes rows into `reminders`. Two triggers:
# 1. check_bills(db) - run every 6 hours (Step 5)
# 2. check_budget(db, tx) - run right after a transaction is created or edited
from calendar import monthrange
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.models.budget import Budget
from backend.models.recurring_transaction import RecurringTransaction
from backend.models.reminder import Reminder
from backend.models.transaction import Transaction


def _add_months(d: date, months: int) -> date:
    """Same day N months later, clamped to the month's last day (31 Jan + 1 -> 28/29 Feb)."""
    total = d.month - 1 + months
    year, month = d.year + total // 12, total % 12 + 1
    return d.replace(year=year, month=month, day=min(d.day, monthrange(year, month)[1]))


def next_occurrence(d: date, frequency: str) -> date | None:
    """The due date after d for this frequency, or None if the frequency is unknown."""
    if frequency == "daily":
        return d + timedelta(days=1)
    if frequency == "weekly":
        return d + timedelta(weeks=1)
    if frequency == "monthly":
        return _add_months(d, 1)
    if frequency == "yearly":
        return _add_months(d, 12)
    return None


def advance_past_due(db: Session, today: date | None = None) -> int:
    """Move every active recurring item whose next_date has passed on to its next
    due date that is today or later. Loops, so several missed periods (e.g. the
    server was off for two months) are all skipped in one run.
    Items with an unknown frequency are left alone.
    Returns how many items were moved. Does not commit."""
    today = today or date.today()
    moved = 0
    items = db.execute(
        select(RecurringTransaction).where(
            RecurringTransaction.active.is_(True),
            RecurringTransaction.next_date.is_not(None),
            RecurringTransaction.next_date < today,
        )
    ).scalars()
    for r in items:
        new_date = r.next_date
        while new_date is not None and new_date < today:
            new_date = next_occurrence(new_date, r.frequency)
        if new_date is None:
            continue  # unknown frequency: leave it for a human to fix
        r.next_date = new_date
        moved += 1
    return moved


def check_bills(db: Session, today: date | None = None) -> int:
    """Roll overdue items forward, then add a 'bill_due' reminder for each active
    recurring item whose next_date is within alert_days. Never adds two for the
    same item + due date. Returns how many reminders were added."""
    today = today or date.today()
    advance_past_due(db, today)
    db.flush()  # so the query below sees the new next_date values
    added = 0
    items = db.execute(
        select(RecurringTransaction).where(
            RecurringTransaction.active.is_(True),
            RecurringTransaction.next_date.is_not(None),
            RecurringTransaction.next_date >= today,
        )
    ).scalars()
    for r in items:
        days = r.alert_days if r.alert_days is not None else 3
        if r.next_date - today > timedelta(days=days):
            continue  # not inside the window yet
        exists = db.execute(
            select(Reminder.id)
            .where(
                Reminder.type == "bill_due",
                Reminder.ref_id == r.id,
                Reminder.due_date == r.next_date,
            )
            .limit(1)
        ).first()
        if exists:
            continue
        name = r.description or "Bill"
        db.add(
            Reminder(
                user_id=r.user_id,
                type="bill_due",
                ref_id=r.id,
                due_date=r.next_date,
                message=f"{name} ${r.amount:,.2f} is due on {r.next_date:%d %b}",
            )
        )
        added += 1
    db.commit()
    return added


def check_budget(db: Session, tx: Transaction) -> None:
    """After an expense is saved, warn once if its budget has passed warn_at_percent."""
    if tx.transaction_type != "expense" or tx.category_id is None:
        return
    tx_day = (
        tx.transaction_date.date() if hasattr(tx.transaction_date, "date") else tx.transaction_date
    )
    budget = db.execute(
        select(Budget)
        .where(
            Budget.user_id == tx.user_id,
            Budget.category_id == tx.category_id,
            Budget.start_date <= tx_day,
            Budget.end_date >= tx_day,
        )
        .limit(1)
    ).scalar_one_or_none()
    if budget is None or budget.warn_at_percent is None or budget.alert_sent:
        return
    spent = db.execute(
        select(func.coalesce(func.sum(Transaction.amount), 0)).where(
            Transaction.user_id == budget.user_id,
            Transaction.category_id == budget.category_id,
            Transaction.transaction_type == "expense",
            Transaction.transaction_date >= budget.start_date,
            Transaction.transaction_date <= budget.end_date,
        )
    ).scalar_one()
    limit = budget.amount * Decimal(budget.warn_at_percent) / 100
    if Decimal(spent) < limit:
        return
    pct = int(Decimal(spent) / budget.amount * 100)
    db.add(
        Reminder(
            user_id=budget.user_id,
            type="budget",
            ref_id=budget.id,
            due_date=budget.end_date,
            message=f"You've used {pct}% of your budget (${spent:,.2f} of ${budget.amount:,.2f})",
        )
    )
    budget.alert_sent = True
    db.commit()