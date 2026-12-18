-- This is a test to see work on the database connection and sample data insertion.
-- Sample user
INSERT INTO users (username, email, password_hash)
VALUES ('testuser', 'test@example.com', 'sample_hash');

-- Sample categories
INSERT INTO categories (name) VALUES
('Salary'),
('Food'),
('Transport'),
('Shopping'),
('Bills'),
('Entertainment');

-- Sample transactions
INSERT INTO transactions
(user_id, category_id, transaction_date, description, amount, transaction_type)
VALUES
(1, 1, '2026-01-01', 'Monthly Salary', 3500.00, 'income'),
(1, 2, '2026-01-02', 'Lunch', 12.50, 'expense'),
(1, 3, '2026-01-03', 'MRT', 2.10, 'expense'),
(1, 4, '2026-01-05', 'Clothes', 89.90, 'expense'),
(1, 5, '2026-01-08', 'Phone Bill', 45.00, 'expense');