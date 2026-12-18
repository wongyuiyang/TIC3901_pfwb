USE defaultdb;

-- =====================================================
-- 1. USERS
-- Stores user account information 
-- =====================================================

CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);


-- =====================================================
-- 2. CATEGORIES
-- Master list of financial categories
-- e.g. Food, Transport, Salary
-- =====================================================

CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);


-- =====================================================
-- 3. TRANSACTIONS
-- Actual income / expenses that happened
-- example McDonald's | $15.00 | expense | Food | AI | 0.9200
-- =====================================================

CREATE TABLE transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    category_id INT,
    transaction_date DATE NOT NULL,
    description TEXT,
    amount DECIMAL(10,2) NOT NULL,
    transaction_type VARCHAR(50) NOT NULL,

    -- For ML / AI categorisation
    category_source VARCHAR(20),
    category_confidence DECIMAL(5,4),

    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(id),

    FOREIGN KEY (category_id)
        REFERENCES categories(id)
);


-- =====================================================
-- 4. BUDGETS
-- Planned spending limits.     example Food | $500 | 1 Sep 2026 → 30 Sep 2026
-- =====================================================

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


-- =====================================================
-- 5. RECURRING TRANSACTIONS
-- Repeating income / expenses
-- e.g. salary, rent, subscriptions 
-- Stores rules for money expected to repeat.
-- exmaple: Salary  | +$3000 | income  | monthly | 25 Oct
--          Netflix |   -$20 | expense | monthly | 10 Oct
-- =====================================================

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


-- =====================================================
-- 6. ANALYSIS RESULTS
-- Results produced by analysis / ML
-- =====================================================

CREATE TABLE analysis_results (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    category_id INT,
    analysis_type VARCHAR(100) NOT NULL,
    result TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id)
        REFERENCES users(id),

    FOREIGN KEY (category_id)
        REFERENCES categories(id)
);