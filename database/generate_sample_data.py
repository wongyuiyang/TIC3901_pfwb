import csv
import random
from datetime import date, timedelta

NUM_TRANSACTIONS = 500

categories = {
    "Food": (5, 50),
    "Transport": (1, 30),
    "Shopping": (10, 300),
    "Bills": (20, 200),
    "Entertainment": (10, 150),
}

descriptions = {
    "Food": ["Lunch", "Dinner", "Groceries", "Coffee"],
    "Transport": ["MRT", "Bus", "Taxi", "Grab"],
    "Shopping": ["Clothes", "Electronics", "Online Shopping"],
    "Bills": ["Phone Bill", "Electricity Bill", "Internet Bill"],
    "Entertainment": ["Movie", "Games", "Subscription"],
}

start_date = date(2026, 1, 1)
end_date = date(2026, 8, 31)

date_range = (end_date - start_date).days

with open("sample_transactions.csv", "w", newline="") as file:
    writer = csv.writer(file)

    # CSV headings
    writer.writerow(["transaction_date", "category", "description", "amount", "transaction_type"])

    for _ in range(NUM_TRANSACTIONS):
        category = random.choice(list(categories.keys()))

        min_amount, max_amount = categories[category]
        amount = round(random.uniform(min_amount, max_amount), 2)

        random_date = start_date + timedelta(days=random.randint(0, date_range))

        description = random.choice(descriptions[category])

        writer.writerow([random_date, category, description, amount, "expense"])

print(f"Generated {NUM_TRANSACTIONS} sample transactions.")
