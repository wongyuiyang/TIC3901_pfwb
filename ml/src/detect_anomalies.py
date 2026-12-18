from pathlib import Path

import pandas as pd
from sklearn.ensemble import IsolationForest

# --------------------------------------------------
# Load data
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent

data = pd.read_csv(BASE_DIR / "data" / "forecast_transactions.csv")

data["transaction_date"] = pd.to_datetime(data["transaction_date"])


# --------------------------------------------------
# Keep expenses only
# --------------------------------------------------

expenses = data[data["transaction_type"] == "expense"].copy()


# --------------------------------------------------
# Train Isolation Forest
# --------------------------------------------------

model = IsolationForest(contamination=0.05, random_state=42)

expenses["anomaly"] = model.fit_predict(expenses[["amount"]])


# --------------------------------------------------
# Get unusual transactions
# --------------------------------------------------

anomalies = expenses[expenses["anomaly"] == -1].copy()


# --------------------------------------------------
# Display results
# --------------------------------------------------

print("\nPotentially unusual transactions:")
print(
    anomalies[["transaction_date", "description", "category", "amount"]].sort_values(
        "amount", ascending=False
    )
)

print(f"\nTotal expense transactions: {len(expenses)}")

print(f"Potential anomalies detected: {len(anomalies)}")
