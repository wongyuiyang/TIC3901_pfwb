from pathlib import Path


import pandas as pd
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error

from backend.models.category import Category
from backend.models.transaction import Transaction


MIN_HISTORY_MONTHS = 6
TEST_MONTHS = 3



def _forecast_monthly_spending(monthly_spending):
    """
    Train and evaluate three forecasting models:
    Linear Regression, Moving Average, and Exponential Smoothing.
    """
    if len(monthly_spending) < MIN_HISTORY_MONTHS:
        return None

    y = monthly_spending.to_numpy(dtype=float)
    X = pd.DataFrame({
        "month_number": range(1, len(monthly_spending) + 1)
    })

    # Use the same final 3 months to evaluate every model.
    X_train = X.iloc[:-TEST_MONTHS]
    X_test = X.iloc[-TEST_MONTHS:]

    y_train = y[:-TEST_MONTHS]
    y_test = y[-TEST_MONTHS:]

    # ------------------------------------------
    # 1. Linear Regression
    # ------------------------------------------
    lr_model = LinearRegression()
    lr_model.fit(X_train, y_train)

    lr_test_predictions = lr_model.predict(X_test)

    lr_mae = mean_absolute_error(
        y_test, lr_test_predictions
    )

    lr_final_model = LinearRegression()
    lr_final_model.fit(X, y)

    next_month_number = len(monthly_spending) + 1

    lr_forecast = lr_final_model.predict(
        pd.DataFrame({"month_number": [next_month_number]})
    )[0]

    # ------------------------------------------
    # 2. Moving Average
    # ------------------------------------------
    # Predict using the average of the latest
    # three training months.
    moving_average_forecast = float(
        y_train[-3:].mean()
    )

    moving_average_test_predictions = [
        moving_average_forecast
    ] * len(y_test)

    moving_average_mae = mean_absolute_error(
        y_test, moving_average_test_predictions
    )

    # Use the latest three available months
    # to generate the final forecast.
    moving_average_final = float(y[-3:].mean())

    # ------------------------------------------
    # 3. Exponential Smoothing
    # ------------------------------------------
    # Alpha controls how much weight is given
    # to recent observations.
    alpha = 0.3

    # Evaluate using training data only.
    level = float(y_train[0])

    for actual_value in y_train[1:]:
        level = (
            alpha * float(actual_value)
            + (1 - alpha) * level
        )

    smoothing_test_predictions = [level] * len(y_test)

    smoothing_mae = mean_absolute_error(
        y_test, smoothing_test_predictions
    )

    # Recalculate using all available data
    # for the next-month forecast.
    final_level = float(y[0])

    for actual_value in y[1:]:
        final_level = (
            alpha * float(actual_value)
            + (1 - alpha) * final_level
        )

    # ------------------------------------------
    # 4. Combine model results
    # ------------------------------------------
    models = [
        {
            "model_name": "Linear Regression",
            "predicted_spending": round(
                max(0.0, float(lr_forecast)), 2
            ),
            "mae": round(float(lr_mae), 2),
        },
        {
            "model_name": "Moving Average",
            "predicted_spending": round(
                max(0.0, moving_average_final), 2
            ),
            "mae": round(float(moving_average_mae), 2),
        },
        {
            "model_name": "Exponential Smoothing",
            "predicted_spending": round(
                max(0.0, final_level), 2
            ),
            "mae": round(float(smoothing_mae), 2),
        },
    ]

    # Keep the existing fields so the current
    # frontend does not immediately break.
    return {
        "predicted_spending": models[0]["predicted_spending"],
        "mae": models[0]["mae"],
        "models": models,
    }



def _prepare_history(monthly_spending):
    """Format monthly spending history for the frontend."""
    return [
        {
            "month": month.strftime("%b %Y"),
            "amount": round(float(amount), 2),
        }
        for month, amount in monthly_spending.items()
    ]


def get_forecast(db, user_id: int):
    """
    Generate overall and category-level spending forecasts
    using real transactions from the database.
    """

    # Retrieve expenses belonging to the selected user.
    transactions = (
        db.query(Transaction, Category.id, Category.name)
        .outerjoin(Category, Transaction.category_id == Category.id)
        .filter(
            Transaction.user_id == user_id,
            Transaction.transaction_type == "expense",
        )
        .order_by(Transaction.transaction_date.asc())
        .all()
    )

    if not transactions:
        raise ValueError(
            f"No expense transactions found for user_id={user_id}."
        )

    # Convert database records into a DataFrame.
    records = []

    for transaction, category_id, category_name in transactions:
        records.append(
            {
                "transaction_date": transaction.transaction_date,
                "amount": float(transaction.amount),
                "category_id": category_id,
                "category_name": category_name or "Uncategorized",
            }
        )

    data = pd.DataFrame(records)

    data["transaction_date"] = pd.to_datetime(data["transaction_date"])

    # Convert transaction dates into month-start dates.
    data["month"] = (
        data["transaction_date"]
        .dt.to_period("M")
        .dt.to_timestamp()
    )

    # Establish the complete monthly timeline.
    first_month = data["month"].min()
    latest_month = data["month"].max()

    all_months = pd.date_range(
        start=first_month,
        end=latest_month,
        freq="MS",
    )

    forecast_month = latest_month + pd.offsets.MonthBegin(1)

    # --------------------------------------------------
    # 1. Overall spending forecast
    # --------------------------------------------------

    overall_monthly = data.groupby("month")["amount"].sum()

    overall_monthly = overall_monthly.reindex(
        all_months,
        fill_value=0,
    )

    overall_result = _forecast_monthly_spending(overall_monthly)

    if overall_result is None:
        raise ValueError(
            f"At least {MIN_HISTORY_MONTHS} months of spending data "
            f"are required for user_id={user_id}."
        )

    # --------------------------------------------------
    # 2. Category-level spending forecasts
    # --------------------------------------------------

    category_forecasts = []
    skipped_categories = []

    for category_name, category_data in data.groupby("category_name"):

        category_id = category_data["category_id"].iloc[0]

        if pd.isna(category_id):
            category_id = None
        else:
            category_id = int(category_id)

        category_monthly = category_data.groupby("month")["amount"].sum()

        # Keep months with zero spending, including months after
        # the category's first transaction.
        category_months = pd.date_range(
            start=category_monthly.index.min(),
            end=latest_month,
            freq="MS",
        )

        category_monthly = category_monthly.reindex(
            category_months,
            fill_value=0,
        )

        category_result = _forecast_monthly_spending(category_monthly)

        if category_result is None:
            skipped_categories.append(
                {
                    "category_id": category_id,
                    "category_name": category_name,
                    "reason": (
                        f"Fewer than {MIN_HISTORY_MONTHS} months "
                        "of historical data."
                    ),
                }
            )
            continue

        category_forecasts.append(
            {
                "category_id": category_id,
                "category_name": category_name,
                "predicted_spending": category_result["predicted_spending"],
                "mae": category_result["mae"],
                "models": category_result["models"],
                "history": _prepare_history(category_monthly),
            }
        )

    # --------------------------------------------------
    # 3. Return results
    # --------------------------------------------------

    return {
        "user_id": user_id,
        "forecast_month": forecast_month.strftime("%b %Y"),
        "predicted_spending": overall_result["predicted_spending"],
        "mae": overall_result["mae"],
        "models": overall_result["models"],
        "history": _prepare_history(overall_monthly),
        "category_forecasts": category_forecasts,
        "skipped_categories": skipped_categories,
        "data_source": "MySQL database",
    }
