# tests/test_reminders.py
# Tests for backend/services/reminders.py: rolling overdue bills forward and
# creating bill_due reminders.
#
# Every test passes a fixed `today` so results don't depend on when they're run.
from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import select

from backend.models import RecurringTransaction, Reminder
from backend.services.reminders import advance_past_due, check_bills, next_occurrence

TODAY = date(2026, 12, 12)


def make_bill(db, user, next_date, frequency="monthly", active=True, alert_days=3):
    bill = RecurringTransaction(
        user_id=user.id,
        description="Test bill",
        amount=Decimal("100.00"),
        transaction_type="expense",
        frequency=frequency,
        next_date=next_date,
        active=active,
        alert_days=alert_days,
    )
    db.add(bill)
    db.commit()
    return bill


def reminders_for(db, bill):
    return db.scalars(
        select(Reminder).where(Reminder.type == "bill_due", Reminder.ref_id == bill.id)
    ).all()


# ---------- next_occurrence: pure date maths, no database ----------


@pytest.mark.parametrize(
    "start, frequency, expected",
    [
        (date(2026, 12, 12), "daily", date(2026, 12, 13)),
        (date(2026, 12, 12), "weekly", date(2026, 12, 19)),
        (date(2026, 12, 25), "monthly", date(2027, 1, 25)),  # crosses the year
        (date(2026, 1, 31), "monthly", date(2026, 2, 28)),  # clamped to month end
        (date(2028, 1, 31), "monthly", date(2028, 2, 29)),  # leap year
        (date(2026, 12, 12), "yearly", date(2027, 12, 12)),
        (date(2028, 2, 29), "yearly", date(2029, 2, 28)),  # leap day, non-leap year
    ],
)
def test_next_occurrence(start, frequency, expected):
    assert next_occurrence(start, frequency) == expected


def test_next_occurrence_unknown_frequency_returns_none():
    assert next_occurrence(TODAY, "quarterly") is None


# ---------- advance_past_due: overdue bills roll forward ----------


def test_overdue_monthly_bill_moves_to_next_month(db, user):
    bill = make_bill(db, user, date(2026, 12, 10))
    advance_past_due(db, TODAY)
    assert bill.next_date == date(2027, 1, 10)


def test_several_missed_periods_are_all_skipped(db, user):
    bill = make_bill(db, user, date(2026, 9, 15))  # missed Sep, Oct, Nov
    advance_past_due(db, TODAY)
    assert bill.next_date == date(2026, 12, 15)


def test_bill_due_today_is_not_moved(db, user):
    bill = make_bill(db, user, TODAY)
    advance_past_due(db, TODAY)
    assert bill.next_date == TODAY


def test_future_bill_is_not_moved(db, user):
    bill = make_bill(db, user, date(2026, 12, 20))
    advance_past_due(db, TODAY)
    assert bill.next_date == date(2026, 12, 20)


def test_inactive_bill_is_not_moved(db, user):
    bill = make_bill(db, user, date(2026, 12, 1), active=False)
    advance_past_due(db, TODAY)
    assert bill.next_date == date(2026, 12, 1)


def test_unknown_frequency_is_left_alone(db, user):
    bill = make_bill(db, user, date(2026, 12, 1), frequency="quarterly")
    advance_past_due(db, TODAY)
    assert bill.next_date == date(2026, 12, 1)


def test_month_end_drift(db, user):
    # Known limitation: without an anchor day, 31 Oct -> 30 Nov -> 30 Dec.
    bill = make_bill(db, user, date(2026, 10, 31))
    advance_past_due(db, TODAY)
    assert bill.next_date == date(2026, 12, 30)


# ---------- check_bills: rolling forward + reminders together ----------


def test_rolled_bill_inside_window_gets_reminder(db, user):
    bill = make_bill(db, user, date(2026, 12, 7), frequency="weekly")  # -> 14 Dec
    added = check_bills(db, TODAY)
    assert bill.next_date == date(2026, 12, 14)
    assert added == 1
    [reminder] = reminders_for(db, bill)
    assert reminder.due_date == date(2026, 12, 14)
    assert reminder.user_id == user.id


def test_rolled_bill_outside_window_gets_no_reminder(db, user):
    bill = make_bill(db, user, date(2026, 12, 10))  # -> 10 Jan, too far away
    added = check_bills(db, TODAY)
    assert added == 0
    assert reminders_for(db, bill) == []


def test_running_twice_does_not_duplicate_reminders(db, user):
    bill = make_bill(db, user, date(2026, 12, 14))
    assert check_bills(db, TODAY) == 1
    assert check_bills(db, TODAY) == 0
    assert len(reminders_for(db, bill)) == 1


def test_new_reminder_after_bill_rolls_into_next_cycle(db, user):
    bill = make_bill(db, user, date(2026, 12, 14))
    check_bills(db, TODAY)  # reminder for 14 Dec
    check_bills(db, date(2027, 1, 12))  # bill rolls to 14 Jan, inside window
    assert bill.next_date == date(2027, 1, 14)
    assert sorted(r.due_date for r in reminders_for(db, bill)) == [
        date(2026, 12, 14),
        date(2027, 1, 14),
    ]