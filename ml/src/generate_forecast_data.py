import random
from datetime import datetime, timedelta
from pathlib import Path

import pandas as pd

# --------------------------------------------------
# Settings
# --------------------------------------------------

START_DATE = datetime(2025, 10, 1)
END_DATE = datetime(2026, 9, 30)

OUTPUT_FILE = Path(__file__).resolve().parent.parent / "data" / "forecast_transactions.csv"

random.seed(42)


# --------------------------------------------------
# Transaction generation
# --------------------------------------------------

transactions = []

current_date = START_DATE

while current_date <= END_DATE:
    # Monthly salary
    if current_date.day == 1:
        transactions.append(
            {
                "user_id": 1,
                "transaction_date": current_date.date(),
                "description": "Monthly Salary",
                "amount": 3500.00,
                "transaction_type": "income",
                "category": "Salary",
            }
        )

    # Monthly phone bill
    if current_date.day == 8:
        transactions.append(
            {
                "user_id": 1,
                "transaction_date": current_date.date(),
                "description": "Phone Bill",
                "amount": 45.00,
                "transaction_type": "expense",
                "category": "Bills",
            }
        )

    # Monthly utilities
    if current_date.day == 15:
        transactions.append(
            {
                "user_id": 1,
                "transaction_date": current_date.date(),
                "description": "Utilities",
                "amount": round(random.uniform(80, 120), 2),
                "transaction_type": "expense",
                "category": "Bills",
            }
        )

    # Food / transport / other daily spending
    if random.random() < 0.55:
        transactions.append(
            {
                "user_id": 1,
                "transaction_date": current_date.date(),
                "description": random.choice(
                    ["Lunch", "Dinner", "Coffee", "Fast Food", "Restaurant"]
                ),
                "amount": round(random.uniform(5, 25), 2),
                "transaction_type": "expense",
                "category": "Food",
            }
        )

    if random.random() < 0.35:
        transactions.append(
            {
                "user_id": 1,
                "transaction_date": current_date.date(),
                "description": random.choice(["MRT", "Bus", "Taxi"]),
                "amount": round(random.uniform(2, 18), 2),
                "transaction_type": "expense",
                "category": "Transport",
            }
        )

    # Shopping - less frequent but larger
    if random.random() < 0.08:
        transactions.append(
            {
                "user_id": 1,
                "transaction_date": current_date.date(),
                "description": random.choice(
                    ["Clothes", "Shoes", "Online Shopping", "Electronics"]
                ),
                "amount": round(random.uniform(30, 200), 2),
                "transaction_type": "expense",
                "category": "Shopping",
            }
        )

    # Entertainment
    if random.random() < 0.06:
        transactions.append(
            {
                "user_id": 1,
                "transaction_date": current_date.date(),
                "description": random.choice(["Movie", "Games", "Concert", "Entertainment"]),
                "amount": round(random.uniform(15, 80), 2),
                "transaction_type": "expense",
                "category": "Entertainment",
            }
        )

    current_date += timedelta(days=1)


# --------------------------------------------------
# Save CSV
# --------------------------------------------------

df = pd.DataFrame(transactions)

df.to_csv(OUTPUT_FILE, index=False)

print("Dataset generated successfully!")
print(f"Number of transactions: {len(df)}")
print(f"Saved to: {OUTPUT_FILE}")

print("\nFirst 10 rows:")
print(df.head(10))
