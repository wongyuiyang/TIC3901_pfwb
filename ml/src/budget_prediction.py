from pathlib import Path

import pandas as pd
from sklearn.linear_model import LinearRegression

BASE_DIR = Path(__file__).resolve().parent.parent

data = pd.read_csv(BASE_DIR / "data" / "forecast_transactions.csv")

data["transaction_date"] = pd.to_datetime(data["transaction_date"])

expenses = data[data["transaction_type"] == "expense"].copy()

# Calculate monthly spending by category
monthly_spending = (
    expenses.groupby([expenses["transaction_date"].dt.to_period("M"), "category"])["amount"]
    .sum()
    .reset_index()
)

monthly_spending["month_number"] = (
    monthly_spending["transaction_date"].rank(method="dense").astype(int)
)

# Example monthly budgets
budgets = {"Food": 400, "Transport": 200, "Shopping": 300, "Entertainment": 150, "Bills": 300}

print("\nBudget prediction:")

for category in budgets:
    category_data = monthly_spending[monthly_spending["category"] == category].copy()

    if len(category_data) < 3:
        continue

    X = category_data[["month_number"]]
    y = category_data["amount"]

    model = LinearRegression()
    model.fit(X, y)

    next_month = [[category_data["month_number"].max() + 1]]

    prediction = model.predict(next_month)[0]

    budget = budgets[category]

    print(f"\nCategory: {category}")
    print(f"Budget: ${budget:.2f}")
    print(f"Predicted spending: ${prediction:.2f}")

    if prediction > budget:
        print("WARNING: Likely to exceed budget")
    else:
        print("OK: Likely to stay within budget")
