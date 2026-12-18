# Personal Finance Web App
mysql -h mysql-cc9effd-ahrongg05-8830.b.aivencloud.com -P 16529 -u avnadmin -p


## Dashboard Design

**Designer:** Yanti

[Figma Dashboard Design](https://www.figma.com/design/E8p0gtEw41slVCz4uxi8ib/TIC3901-%E2%80%93-Personal-Finance-Web-App?node-id=4001-148&t=bOfBztF43hFVNG53-1)

---

# Scrum Sprint 2

**Period:** 13–20 September 2026

## Database Schema

![Scrum Sprint 2 Tables](image.png)

### DBML Schema

```dbml
Table users {
  id int [pk, increment]
  username varchar(100) [not null, unique]
  email varchar(255) [not null, unique]
  password_hash varchar(255) [not null]
  created_at datetime [default: `CURRENT_TIMESTAMP`]
}

Table categories {
  id int [pk, increment]
  name varchar(100) [not null, unique]
}

Table transactions {
  id int [pk, increment]
  user_id int [not null]
  category_id int
  transaction_date date [not null]
  description text
  amount decimal(10,2) [not null]
  transaction_type varchar(50) [not null]
  created_at datetime [default: `CURRENT_TIMESTAMP`]
}

Table analysis_results {
  id int [pk, increment]
  user_id int [not null]
  analysis_type varchar(100) [not null]
  result text
  created_at datetime [default: `CURRENT_TIMESTAMP`]
}

Ref: transactions.user_id > users.id
Ref: transactions.category_id > categories.id
Ref: analysis_results.user_id > users.id
```

---

# Scrum Sprint 3
**Period:** 21–28 September 2026
## Database Updates

Sprint 3 extends the existing database schema to support:

- ML/AI transaction categorisation
- Category-specific analysis results
- User budgets
- Recurring transactions

## 1. Update `transactions` Table

Two new columns were added to store ML/AI categorisation information:

- `category_source`
- `category_confidence`

```sql
ALTER TABLE transactions
ADD COLUMN category_source VARCHAR(20),
ADD COLUMN category_confidence DECIMAL(5,4);
```

### Purpose

`category_source` identifies where the transaction category came from, for example:

- User input
- Rule-based categorisation
- Machine learning model

`category_confidence` stores the confidence score produced by the categorisation model.

---

## 2. Update `analysis_results` Table

A new `category_id` column was added so that an analysis result can optionally be associated with a specific category.

```sql
ALTER TABLE analysis_results
ADD COLUMN category_id INT,
ADD CONSTRAINT fk_analysis_category
    FOREIGN KEY (category_id)
    REFERENCES categories(id);
```

---

## 3. Create `budgets` Table

The `budgets` table stores spending budgets created by users for specific categories and date ranges.

```sql
CREATE TABLE budgets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    category_id INT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(id),

    FOREIGN KEY (category_id)
        REFERENCES categories(id)
);
```

---

## 4. Create `recurring_transactions` Table

The `recurring_transactions` table stores transactions that occur repeatedly, such as subscriptions, bills, salary, or loan payments.

```sql
CREATE TABLE recurring_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    category_id INT,
    description VARCHAR(255),
    amount DECIMAL(10,2) NOT NULL,
    transaction_type VARCHAR(50) NOT NULL,
    frequency VARCHAR(50) NOT NULL,
    next_date DATE,
    active BOOLEAN DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(id),

    FOREIGN KEY (category_id)
        REFERENCES categories(id)
);
```

---

## Sprint 3 Summary

During Sprint 3:

- Created the `budgets` table
- Created the `recurring_transactions` table
- Added `category_source` to `transactions`
- Added `category_confidence` to `transactions`
- Added `category_id` to `analysis_results`

## Updated Database Schema

![Scrum Sprint 3 Table Update](image-1.png)


The following changes were added to the database schema:

| Table | Change | Type / Details |
|---|---|---|
| `transactions` | Added `category_source` | `VARCHAR(20)` |
| `transactions` | Added `category_confidence` | `DECIMAL(5,4)` |
| `analysis_results` | Added `category_id` | `INT`, FK → `categories.id` |
| `budgets` | Added new table | Budget management |
| `recurring_transactions` | Added new table | Recurring income and expenses |

## Database Changes Explained

### 1. `category_source` — Transactions

`category_source` identifies **where the transaction's category came from**.

For example:

> McDonald's → Category: `Food` → Source: `AI`

If the user later changes the category manually:

> McDonald's → Category: `Dining` → Source: `User`

This allows us to distinguish between **ML-generated categories** and **user-selected categories**, which is useful for ML categorisation and future model improvement.

---

### 2. `category_confidence` — Transactions

`category_confidence` stores **how confident the ML model is about its category prediction**.

For example:

| Transaction | Predicted Category | Confidence |
|---|---|---:|
| McDonald's | Food | 0.9500 |
| Shell | Transport | 0.8700 |

The **ML model calculates the confidence score**, while the **backend saves the result into MySQL**.

```text
ML Model → Backend → MySQL
              ↓
      category_confidence
```

---

### 3. `category_id` — Analysis Results

Previously, an analysis result could indicate that spending had increased, but it could not clearly identify **which spending category caused the increase**.

Adding `category_id` allows each analysis result to reference a specific category.

For example:

> Spending increased by `$200`  
> Category: `Food`

`category_id` is a foreign key referencing:

```text
analysis_results.category_id → categories.id
```

<p align="center">
  <img src="image-2.png" alt="Category ID in analysis results" width="650">
</p>

---

### 4. `budgets` — New Table

The `budgets` table stores **how much a user plans or allows themselves to spend** for a particular category or period.

The key difference is:

> **Budget = Planned spending**  
> **Transaction = Actual money spent**

For example, a user may set a **$500 Food budget**, while the `transactions` table records how much the user actually spends on food.

<p align="center">
  <img src="image-3.png" alt="Budgets table" width="650">
</p>

---

### 5. `recurring_transactions` — New Table

The `recurring_transactions` table stores transactions that are **expected to happen repeatedly**, such as:

- Salary
- Rent
- Subscriptions
- Insurance
- Loan payments

The key difference is:

> **Recurring Transaction = Rule / Schedule**  
> **Transaction = Something that actually happened**

For example:

```text
Recurring Transaction
Salary → $3,000 → Monthly
              ↓
        Scheduled Rule

Transaction
Salary → $3,000 → 25 Sep 2026
              ↓
        Actual Occurrence
```

<p align="center">
  <img src="image-4.png" alt="Recurring transactions table" width="650">
</p>


==============================================================================================================

## ML Category Prediction Flow

When a user adds a transaction, the system can automatically predict its category using the trained ML model.

```text
User adds transaction
        ↓
FastAPI receives transaction description
        ↓
Description is sent to ML model
        ↓
ML model predicts category + confidence score
        ↓
Backend finds the predicted category in MySQL
        ↓
Transaction is saved
```

For an ML-predicted transaction, the database can store:

```text
category_id = predicted category ID
category_source = "ml"
category_confidence = 0.xx
```

For example:

```text
Description: FAIRPRICE XTRA
Predicted category: Groceries
Confidence: 0.91
category_source: ml
```

### Confidence Threshold

The system should not automatically trust every ML prediction.

| Confidence | Level | Action |
|---|---|---|
| `>= 0.80` | High | Automatically assign the predicted category |
| `0.50 - 0.79` | Medium | Suggest the predicted category to the user |
| `< 0.50` | Low | Ask the user to manually select a category |

This prevents low-confidence predictions from being stored as if they were confirmed categories.

---

## User-Selected vs ML-Predicted Categories

User-selected categories and ML-predicted categories should be treated differently.

For example:

```text
category_source = "user"
```

means the user manually selected or confirmed the category.

```text
category_source = "ml"
```

means the ML model automatically predicted the category.

This distinction is important because future ML models should preferably be trained using **confirmed or user-labelled transactions**, rather than blindly training the model using its own previous predictions.

Otherwise, incorrect ML predictions could be reused as training data and gradually reduce the quality of the model.

---

## How to Prepare Training Data

Training data is essentially a large collection of transaction descriptions together with their correct categories.

Example:

| Description | Category |
|---|---|
| FairPrice Finest | Groceries |
| NTUC FairPrice 123 | Groceries |
| FairPrice Xtra | Groceries |
| McDonald's Tampines | Dining |
| KFC Singapore | Dining |
| Shell Service Station | Transport |

### Step 1 — Decide the Categories

First, define the categories that the ML model is allowed to predict.

These categories should match the categories stored in the MySQL `categories` table.

Example:

```text
Groceries
Dining
Transport
Shopping
Entertainment
Utilities
Healthcare
Salary
```

### Step 2 — Create the Training Dataset

Create a CSV file containing transaction descriptions and their correct categories.

Example:

```csv
description,category
FairPrice Finest,Groceries
NTUC FairPrice 123,Groceries
FairPrice Xtra,Groceries
Cold Storage,Groceries
McDonald's Tampines,Dining
KFC Singapore,Dining
Shell Service Station,Transport
Grab Singapore,Transport
```

### Step 3 — Add Different Variations

The model should see different ways that the same merchant or transaction may appear.

For example, instead of only training with:

```text
FairPrice
```

include variations such as:

```text
FairPrice Finest
NTUC FairPrice
NTUC FairPrice 123
FairPrice Xtra
FairPrice Jurong
FairPrice Online
```

All of these can be labelled as:

```text
Groceries
```

This helps the model learn patterns instead of memorising only one exact description.

### Step 4 — Collect Enough Examples

A reasonable starting point is approximately:

```text
50 examples per category
```

For example, with 8 categories:

```text
8 categories × 50 examples
= approximately 400 training examples
```

More high-quality labelled data will generally improve the model.

The main goal is not just to have many examples, but to have **varied and correctly labelled examples** for every category.


=========================================================================================================
# 8. Test one new transaction

test_description = ["Burger King"]
expected_category = "Food"

prediction = model.predict(test_description)
probabilities = model.predict_proba(test_description)

predicted_category = prediction[0]

print("\n===== SINGLE TRANSACTION TEST =====")

print("Transaction:", test_description[0])
print("Expected Category:", expected_category)
print("Predicted Category:", predicted_category)

# Correct / wrong
if predicted_category == expected_category:
    print("Result: CORRECT")
    single_accuracy = 1.0
else:
    print("Result: WRONG")
    single_accuracy = 0.0

print("Single Example Accuracy:", single_accuracy)


# Show confidence
best_probability = max(probabilities[0])

print(
    "Prediction Confidence:",
    f"{best_probability:.2%}"
)


# Show probability for every category
print("\nCategory Probabilities:")

for category, probability in zip(
    model.classes_,
    probabilities[0]
):
    print(
        f"{category}: {probability:.2%}"
    )

=========================================================================================================
<p align="center">
  <img src="image-5.png" alt="Tested result of current model" width="500">
</p>


# Scrum 4 — 29 Sep to 4 Oct


## Database Data Preparation

For Scrum 4, additional sample data was added to support the **Budget** and **Recurring Transaction** features.

The data provides realistic records that can be used for:

- Backend API development
- Frontend testing
- Budget tracking
- Recurring transaction processing
- Financial analysis
- Future ML/analytics features

---

# 1. Budget Data

Added **12 budget records across 3 months**:

- September 2026
- October 2026
- November 2026

Each month contains budget allocations for four different categories.

### SQL

```sql
INSERT INTO budgets
    (user_id, category_id, amount, start_date, end_date)
VALUES
    -- September 2026
    (1, 1, 600.00, '2026-09-01', '2026-09-30'),
    (1, 2, 250.00, '2026-09-01', '2026-09-30'),
    (1, 3, 300.00, '2026-09-01', '2026-09-30'),
    (1, 4, 200.00, '2026-09-01', '2026-09-30'),

    -- October 2026
    (1, 1, 650.00, '2026-10-01', '2026-10-31'),
    (1, 2, 280.00, '2026-10-01', '2026-10-31'),
    (1, 3, 350.00, '2026-10-01', '2026-10-31'),
    (1, 4, 220.00, '2026-10-01', '2026-10-31'),

    -- November 2026
    (1, 1, 620.00, '2026-11-01', '2026-11-30'),
    (1, 2, 260.00, '2026-11-01', '2026-11-30'),
    (1, 3, 320.00, '2026-11-01', '2026-11-30'),
    (1, 4, 250.00, '2026-11-01', '2026-11-30');
```

### Budget Summary

| Month | Number of Records | Total Budget |
|---|---:|---:|
| September 2026 | 4 | $1,350.00 |
| October 2026 | 4 | $1,500.00 |
| November 2026 | 4 | $1,450.00 |
| **Total** | **12** | **$4,300.00** |

---

# 2. Recurring Transaction Data

Added **10 recurring transaction records** to represent common recurring income and expenses.

The sample data includes:

- Monthly income
- Freelance income
- Weekly expenses
- Monthly subscriptions
- Transport expenses
- Annual subscriptions
- Inactive recurring transactions

### SQL

```sql
INSERT INTO recurring_transactions
    (
        user_id,
        category_id,
        description,
        amount,
        transaction_type,
        frequency,
        next_date,
        active
    )
VALUES
    (1, 1, 'Monthly Salary', 3500.00, 'income', 'monthly', '2026-10-01', 1),
    (1, 2, 'Weekly Groceries', 80.00, 'expense', 'weekly', '2026-10-03', 1),
    (1, 3, 'Transport Pass', 128.00, 'expense', 'monthly', '2026-10-01', 1),
    (1, 4, 'Streaming Subscription', 19.90, 'expense', 'monthly', '2026-10-05', 1),
    (1, 4, 'Music Subscription', 12.90, 'expense', 'monthly', '2026-10-08', 1),
    (1, 2, 'Grocery Delivery', 60.00, 'expense', 'weekly', '2026-10-04', 1),
    (1, 3, 'Parking', 80.00, 'expense', 'monthly', '2026-10-01', 1),
    (1, 1, 'Freelance Income', 500.00, 'income', 'monthly', '2026-10-20', 1),
    (1, 4, 'Annual Subscription', 120.00, 'expense', 'yearly', '2027-01-15', 1),
    (1, 4, 'Old Subscription', 15.90, 'expense', 'monthly', NULL, 0);
```

### Recurring Transaction Summary

| Type | Examples |
|---|---|
| Monthly Income | Monthly Salary, Freelance Income |
| Weekly Expense | Weekly Groceries, Grocery Delivery |
| Monthly Expense | Transport Pass, Streaming, Music, Parking |
| Yearly Expense | Annual Subscription |
| Inactive | Old Subscription |

---

# 3. Data Coverage

The added data allows the system to test several scenarios:

| Scenario | Covered |
|---|:---:|
| Multiple monthly budgets | ✅ |
| Different budget categories | ✅ |
| Budget changes between months | ✅ |
| Recurring income | ✅ |
| Recurring expenses | ✅ |
| Weekly recurrence | ✅ |
| Monthly recurrence | ✅ |
| Yearly recurrence | ✅ |
| Active recurring transactions | ✅ |
| Inactive recurring transactions | ✅ |
| `NULL` next transaction date | ✅ |

---

## Scrum 4 Outcome

The database now contains additional sample data for the **Budget** and **Recurring Transaction** modules. These records can be used by the backend and frontend teams to develop and test budget tracking, recurring transaction handling, and future financial analysis features.






## SCRUM 5

# backend/schemas/transaction.py
from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime
from decimal import Decimal

class TransactionOut(BaseModel):
    id: int
    user_id: int
    category_id: int | None
    transaction_date: datetime
    description: str | None
    amount: Decimal 
    transaction_type: str
    created_at: datetime

    class Config:
        from_attributes = True  # lets Pydantic read SQLAlchemy attributes directly

![amount faulty value](image.png)
CHANGED 

# backend/schemas/transaction.py
from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime
from decimal import Decimal


class TransactionOut(BaseModel):
    id: int = Field(..., examples=[1])
    user_id: int = Field(..., examples=[1])
    category_id: int | None = Field(None, examples=[3])
    transaction_date: datetime
    description: str | None = Field(None, examples=["Grab ride to office"])
    amount: Decimal = Field(..., examples=["125.50"])
    transaction_type: str = Field(..., examples=["expense"])
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

![test](image-1.png)

changed:
backend - model - transaction.py
backend/schemas/transaction.py



=================================================================================

How it would connect to Add Transaction:

Save the model by adding this at the end of train_classifier.py:


import joblib
joblib.dump(model, BASE_DIR / "models" / "category_classifier.joblib")
Running the script then produces ml/models/category_classifier.joblib. That file is the stored model.

Load it in the backend in a new file, for example backend/services/categoriser.py. It loads the .joblib file once and has a predict(description) function. That function calls model.predict_proba(...) and returns the predicted category name and its confidence. The scikit-learn version must match the one used for training.

Add a POST /transactions/ route in backend/routers/transactions.py. When a new transaction comes in, it should:

call predict(description)
turn the category name (such as "Food") into a category_id from the categories table
set category_source = "AI" and category_confidence = <probability>
Your Transaction model already has category_source and category_confidence columns for this (backend/models/transaction.py). If the confidence is low, you can leave category_id empty, which is what the generator script assumes when the AI is unsure.

Wire up the frontend button in TransactionsPage.jsx:100. Clicking it should open a form (date, description, amount, type) that sends a POST request to /transactions/, then reloads the list.

The flow is: user types "Grab" → POST request → the backend model predicts Transport with 0.87 confidence → the row is saved with category_source='AI'.

=================================================================================
Where the data falls short:

The ML training data is the real gap. ml/data/transactions.csv has only about 22 rows, and with the 70/30 split the model trains on roughly 15 of them. Its labels don't match the DB categories table: it uses "Groceries", "Rent" and "Income", which the DB doesn't have, and it has no Bills, Education or Salary. The 1000 rows in sample_transactions_1000.sql would be much better training data.
Income is too simple. User 1 has only 10 income rows, all "Monthly Salary $3,500", with no bonuses, side income or refunds. That gives forecasting and the income model very little to learn from.
Some AI-categorised rows have no category. 88 of the 804 category_source = 'AI' rows have category_id NULL. The generator did this on purpose to simulate "AI unsure", but those rows show up uncategorised in the UI.
Users 3–5 have no data at all, and user 2 has very little. Any login or per-user testing with them will show empty pages.
analysis_results is empty. Nothing writes to it yet.
Two older files are out of date (useful to know, not missing data):

database/schema.sql is an old SQLite version with no budgets, recurring_transactions or ML columns. mysql_schema.sql is the current schema.
database/sample_transactions.csv (500 rows, Jan–Aug, no Education or Salary) and generate_sample_data.py are older generated data, separate from the 1000-row SQL.


=================================================================================

id	Category	Type	Examples
1	Salary	Income	Monthly Salary, Payroll, Company Salary
2	Food	Expense	Lunch, Dinner, Hawker Centre, McDonald's, Bubble Tea, GrabFood
3	Transport	Expense	MRT, Bus, Grab, Taxi, EZ-Link Top Up, Petrol, Parking
4	Shopping	Expense	Clothes, Shoes, Uniqlo, Shopee, Lazada, Electronics
5	Bills	Expense	Electricity, Water, SP Group, Phone Bill, Internet Bill
6	Entertainment	Expense	Movie, Golden Village, Karaoke, Concert, Bowling, Steam
7	Education	Expense	Course Fee, Textbook, Stationery, Printing, Udemy
8	Travel	Expense	Flight, Scoot, Hotel, Agoda, Airbnb
9	Subscription	Expense	Netflix, Spotify, Disney+, iCloud, YouTube Premium
10	Housing	Expense	Monthly Rent, HDB Rent, Room Rental, Mortgage
11	Other Income	Income	Freelance, Tuition Income, Refund, Cashback, Ang Bao Received
12	Bonus	Income	Year-end Bonus, Performance Bonus, 13th Month
13	Groceries	Expense	NTUC FairPrice, Sheng Siong, Cold Storage, Giant
14	Medical	Expense	Clinic, Polyclinic, Dental, Pharmacy, Medicine
15	Personal Care	Expense	Haircut, Barber, Salon, Skincare, Watsons
16	Insurance	Expense	AIA, Prudential, Great Eastern, Travel Insurance
17	Family	Expense	Parents Allowance, Childcare, Baby Supplies
18	Pets	Expense	Pet Food, Vet, Pet Grooming
19	Miscellaneous	Expense	Bank Fee, Late Fee, Fine, Donation, Gift
20	Fitness	Expense	Gym Membership, ActiveSG, Yoga Class, Sports Gear