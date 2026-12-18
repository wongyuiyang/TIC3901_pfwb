# ML Component

The ML component currently contains four functions:

* Transaction categorisation
* Financial spending forecasting
* Anomaly detection
* Budget prediction

`generate_forecast_data.py` is used to generate dummy transaction data for testing the forecasting, anomaly detection and budget prediction functions.

## Project Structure

```text
ml/
├── data/
│   ├── transactions.csv
│   └── forecast_transactions.csv
├── models/
├── src/
│   ├── train_classifier.py
│   ├── predict.py
│   ├── generate_forecast_data.py
│   ├── train_forecast.py
│   ├── detect_anomalies.py
│   └── budget_prediction.py
└── requirements.txt
```

# Setup

1. Ensure Python is installed.

2. Create a virtual environment from the `ml` directory:

   `python -m venv .venv`

3. Activate the virtual environment:

   `.venv\Scripts\Activate.ps1`

4. Install the required packages:

   `pip install pandas scikit-learn`

# Transaction Categorisation

1. Run the classifier:

   `python src/train_classifier.py`

2. The classifier uses:

   * TF-IDF
   * Logistic Regression

3. The model predicts transaction categories based on descriptions, for example:

   * `McDonald's → Food`
   * `Netflix → Entertainment`
   * `SMRT → Transport`

4. The current classifier uses a 70/30 train/test split.

5. Evaluation metrics include:

   * Accuracy
   * Precision
   * Recall
   * F1-score

6. The current web application allows users to manually select a category. The ML classifier is a standalone prototype and can be integrated later to provide automatic category suggestions.

# Financial Spending Forecasting

1. Generate the development dataset:

   `python src/generate_forecast_data.py`

2. This creates:

   `data/forecast_transactions.csv`

3. Run the forecasting model:

   `python src/train_forecast.py`

4. The forecasting process:

   * Filters expense transactions.
   * Calculates total spending per month.
   * Uses the first 9 months for training.
   * Uses the last 3 months for testing.
   * Trains a Linear Regression model.
   * Calculates Mean Absolute Error (MAE).
   * Predicts spending for the next month.

5. The forecast provides an estimate of future monthly spending based on historical spending trends.

# Anomaly Detection

1. Make sure `forecast_transactions.csv` has been generated.

2. Run:

   `python src/detect_anomalies.py`

3. The model uses Isolation Forest to identify potentially unusual expense transactions based on transaction amounts.

4. The current model uses:

   `contamination=0.05`

   This setting instructs the model to identify approximately 5% of transactions as potential anomalies.

5. The script displays:

   * Transaction date
   * Description
   * Category
   * Amount
   * Total expense transactions
   * Number of potential anomalies

6. The detected transactions are considered potentially unusual and are not confirmed fraudulent transactions.

# Budget Prediction

1. Make sure `forecast_transactions.csv` has been generated.

2. Run:

   `python src/budget_prediction.py`

3. The model uses Linear Regression to predict next month's spending for individual expense categories.

4. The script:

   * Groups historical expenses by month and category.
   * Trains a separate Linear Regression model for each category.
   * Predicts spending for the following month.
   * Compares predicted spending against predefined example budgets.
   * Displays a warning when predicted spending exceeds the budget.

5. Example output:

   ```text
   Category: Food
   Budget: $400.00
   Predicted spending: $465.00
   WARNING: Likely to exceed budget
   ```

6. The current implementation uses predefined example budgets and simulated transaction data. It is a prototype and does not yet use budgets retrieved from the application's MySQL database.

7. The predictions are estimates and may not accurately reflect future spending, particularly when historical data is limited or spending patterns fluctuate significantly.

# ML Data

### `transactions.csv`

* Used for transaction categorisation.
* Contains transaction descriptions, amounts and categories.

### `forecast_transactions.csv`

* Generated using `generate_forecast_data.py`.
* Contains simulated transaction data from October 2025 to September 2026.
* Used for spending forecasting, anomaly detection and budget prediction.

The current datasets are for development and testing only. They are not representative of actual user behaviour or the final system.

# Limitations

* Forecasting and budget prediction depend on sufficient historical transaction data.
* Anomaly detection currently considers transaction amounts only.
* Budget prediction uses predefined example budgets rather than users' actual budgets.
* New users may not have enough historical data for reliable personalised predictions.
* The current ML scripts run independently and are not yet integrated with the web application's backend and frontend.

For new users with limited transaction history, the application may initially rely on general rules or default budgets until sufficient data is available.

# Future Development

* Expand the training datasets.
* Save and reuse trained ML models.
* Improve transaction categorisation.
* Improve anomaly detection using additional transaction features.
* Improve forecasting accuracy.
* Implement recurring payment detection.
* Improve personalised budget recommendations.
* Handle new users with limited transaction history.
* Integrate ML functions with the FastAPI backend.
* Connect ML outputs to the MySQL database and React frontend.
