
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import './TransactionsPage.css'
import './BudgetPage.css'

const TEST_USER_ID = 1
const API_URL = 'http://127.0.0.1:8000'

const months = [
  'January', 'February', 'March', 'April',
  'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December',
]

const formatDate = (date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

// API accepts null (no alert) or an integer from 1 to 100.
// The frontend represents no alert as 0%.
const getThreshold = (budget) => {
  const value = Number(budget.warn_at_percent ?? 0)
  return Number.isInteger(value) && value >= 0 && value <= 100 ? value : 0
}

const validThreshold = (value) =>
  value !== '' && Number.isInteger(Number(value)) &&
  Number(value) >= 0 && Number(value) <= 100

function BudgetThresholdInput({ id, value, onChange }) {
  return (
    <div className="budget-threshold-field">
      <label htmlFor={`${id}-number`}>Budget alert threshold (%)</label>
      <div className="budget-threshold-controls">
        <div className="budget-threshold-slider-group">
          <input
            id={`${id}-slider`}
            aria-label="Budget alert threshold slider"
            type="range"
            min="0"
            max="100"
            step="1"
            value={Math.min(100, Math.max(0, Number(value) || 0))}
            onChange={(event) => onChange(event.target.value)}
          />
          <div className="budget-threshold-scale"><span>0%</span><span>100%</span></div>
        </div>
        <div className="budget-threshold-number">
          <input
            id={`${id}-number`}
            type="number"
            min="0"
            max="100"
            step="1"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onBlur={() => { if (value === '') onChange('0') }}
          />
          <span aria-hidden="true">%</span>
        </div>
      </div>
      <small className="budget-threshold-note">Default is 0% (no alert)</small>
    </div>
  )
}

function BudgetPage() {
  const today = new Date()

  const [selectedMonth, setSelectedMonth] = useState(
    today.getMonth()
  )

  const [selectedYear, setSelectedYear] = useState(
    today.getFullYear()
  )

  const [budgets, setBudgets] = useState([])
  const [categories, setCategories] = useState([])
  const [transactions, setTransactions] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [editingBudget, setEditingBudget] = useState(null)
  const [deletingBudget, setDeletingBudget] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [deletingInProgress, setDeletingInProgress] = useState(false)

  const [editBudgetAmount, setEditBudgetAmount] = useState('')
  const [editThreshold, setEditThreshold] = useState('0')
  const [editError, setEditError] = useState('')
  const [savingBudget, setSavingBudget] = useState(false)

  const [newBudgetCategory, setNewBudgetCategory] = useState('')
  const [newBudgetAmount, setNewBudgetAmount] = useState('')
  const [newThreshold, setNewThreshold] = useState('0')
  const [createError, setCreateError] = useState('')
  const [creatingBudget, setCreatingBudget] = useState(false)
  const [refreshBudget, setRefreshBudget] = useState(0)

  // Selected month's date range
  const startDate = new Date(
    selectedYear,
    selectedMonth,
    1
  )

  const endDate = new Date(
    selectedYear,
    selectedMonth + 1,
    0
  )

  const monthStart = formatDate(startDate)
  const monthEnd = formatDate(endDate)

  // Fetch all matching transactions across pages
  const fetchMonthlyTransactions = async () => {
    const allTransactions = []
    const batchSize = 100
    let skip = 0
    let totalCount = 0

    do {
      const params = new URLSearchParams({
        user_id: String(TEST_USER_ID),
        start_date: monthStart,
        end_date: monthEnd,
        skip: String(skip),
        limit: String(batchSize),
      })

      const response = await fetch(
        `${API_URL}/transactions/?${params.toString()}`
      )

      if (!response.ok) {
        throw new Error('Failed to fetch transactions')
      }

      const data = await response.json()

      if (!Array.isArray(data)) {
        throw new Error('Unexpected transactions response')
      }

      if (skip === 0) {
        const countHeader = response.headers.get(
          'x-total-count'
        )

        totalCount = countHeader === null
          ? data.length
          : Number(countHeader)
      }

      allTransactions.push(...data)

      if (data.length === 0) {
        break
      }

      skip += data.length

      if (skip >= totalCount) {
        break
      }
    } while (true)

    return allTransactions
  }

  // Fetch budgets, categories and monthly transactions
  useEffect(() => {
    let cancelled = false

    const fetchBudgetData = async () => {
      setLoading(true)
      setError('')

      try {
        const budgetParams = new URLSearchParams({
          user_id: String(TEST_USER_ID),
          skip: '0',
          limit: '500',
        })

        const [
          budgetResponse,
          categoryResponse,
          transactionData,
        ] = await Promise.all([
          fetch(
            `${API_URL}/budgets/?${budgetParams.toString()}`
          ),
          fetch(`${API_URL}/categories/`),
          fetchMonthlyTransactions(),
        ])

        if (!budgetResponse.ok || !categoryResponse.ok) {
          throw new Error('Failed to fetch budget data')
        }

        const budgetData = await budgetResponse.json()
        const categoryData = await categoryResponse.json()

        if (!Array.isArray(budgetData)) {
          throw new Error('Unexpected budgets response')
        }

        if (!Array.isArray(categoryData)) {
          throw new Error('Unexpected categories response')
        }

        if (!cancelled) {
          setBudgets(budgetData)
          setCategories(categoryData)
          setTransactions(transactionData)
        }
      } catch (err) {
        console.error('Error fetching budget data:', err)

        if (!cancelled) {
          setError(
            'Unable to load budget data. Check your backend.'
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    fetchBudgetData()

    return () => {
      cancelled = true
    }
  }, [selectedMonth, selectedYear, refreshBudget])

  const closeCreateModal = () => {
    setShowCreateModal(false)
    setNewBudgetCategory('')
    setNewBudgetAmount('')
    setNewThreshold('0')
    setCreateError('')
  } 

  const handleCreateBudget = async () => {
  setCreateError('')

  if (!newBudgetCategory) {
    setCreateError('Please select a category.')
    return
  }

  if (
    newBudgetAmount.trim() === '' ||
    !Number.isFinite(Number(newBudgetAmount)) ||
    Number(newBudgetAmount) <= 0
  ) {
    setCreateError('Please enter a valid budget amount greater than 0.')
    return
  }

  if (!validThreshold(newThreshold)) {
    setCreateError('Please enter a whole alert percentage between 0 and 100.')
    return
  }

  setCreatingBudget(true)

  try {
    const response = await fetch(`${API_URL}/budgets/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        user_id: TEST_USER_ID,
        category_id: Number(newBudgetCategory),
        amount: Number(newBudgetAmount),
        warn_at_percent: Number(newThreshold) === 0 ? null : Number(newThreshold),
        start_date: monthStart,
        end_date: monthEnd,
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))

      if (response.status === 409) {
        throw new Error(
          errorData.detail?.message ||
          'A budget already exists for this category and month.'
        )
      }

      throw new Error(
        typeof errorData.detail === 'string'
          ? errorData.detail
          : 'Failed to create budget.'
      )
    }

    setShowCreateModal(false)
    setNewBudgetCategory('')
    setNewBudgetAmount('')
    setNewThreshold('0')
    setCreateError('')

    // Reload budget data and recalculate totals
    setRefreshBudget((previous) => previous + 1)
  } catch (err) {
    setCreateError(err.message || 'Unable to create budget.')
  } finally {
    setCreatingBudget(false)
  }
}

  const handleEditBudget = async () => {
    setEditError('')

    if (!editingBudget) {
      return
    }

    if (
      editBudgetAmount.trim() === '' ||
      !Number.isFinite(Number(editBudgetAmount)) ||
      Number(editBudgetAmount) <= 0
    ) {
      setEditError('Please enter a valid budget amount greater than 0.')
      return
    }

    if (!validThreshold(editThreshold)) {
      setEditError('Please enter a whole alert percentage between 0 and 100.')
      return
    }

    setSavingBudget(true)

    try {
      const response = await fetch(
        `${API_URL}/budgets/${editingBudget.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: Number(editBudgetAmount),
            warn_at_percent: Number(editThreshold) === 0 ? null : Number(editThreshold),
          }),
        }
      )

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))

        throw new Error(
          errorData.detail?.message ||
          (typeof errorData.detail === 'string'
            ? errorData.detail
            : 'Failed to update budget.')
        )
      }

      // Close modal and clear form
      setEditingBudget(null)
      setEditBudgetAmount('')
      setEditError('')

      // Reload budgets and recalculate totals
      setRefreshBudget((previous) => previous + 1)

    } catch (err) {
      setEditError(err.message || 'Unable to update budget.')
    } finally {
      setSavingBudget(false)
    }
  }

  const handleDeleteBudget = async () => {
    if (!deletingBudget || deletingInProgress) {
      return
    }

    setDeleteError('')
    setDeletingInProgress(true)

    try {
      const response = await fetch(
        `${API_URL}/budgets/${deletingBudget.id}`,
        {
          method: 'DELETE',
        }
      )

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))

        throw new Error(
          errorData.detail?.message ||
          (typeof errorData.detail === 'string'
            ? errorData.detail
            : 'Failed to delete budget.')
        )
      }

      // Close the confirmation modal
      setDeletingBudget(null)
      setDeleteError('')

      // Refresh budgets and recalculate totals
      setRefreshBudget((previous) => previous + 1)

    } catch (err) {
      setDeleteError(err.message || 'Unable to delete budget.')
    } finally {
      setDeletingInProgress(false)
    }
  }

  // Only budgets covering the selected month
  const monthlyBudgets = budgets.filter((budget) => {
    const budgetStart = String(budget.start_date).split('T')[0]
    const budgetEnd = String(budget.end_date).split('T')[0]

    return (
      budgetStart <= monthStart &&
      budgetEnd >= monthEnd &&
      budget.category_id !== 1
    )
  })

  // Calculate total budget
  const totalBudget = monthlyBudgets.reduce(
    (total, budget) =>
      total + Number(budget.amount),
    0
  )

  // Calculate expenses by category
  const spendingByCategory = transactions.reduce(
    (totals, transaction) => {
      if (transaction.transaction_type !== 'expense') {
        return totals
      }

      const categoryId = transaction.category_id

      totals[categoryId] =
        (totals[categoryId] || 0) +
        Number(transaction.amount)

      return totals
    },
    {}
  )

  // Only count spending in budgeted categories
  const budgetedCategoryIds = new Set(
    monthlyBudgets.map(
      (budget) => String(budget.category_id)
    )
  )

  const totalSpent = Object.entries(spendingByCategory)
    .filter(([categoryId]) =>
      budgetedCategoryIds.has(categoryId)
    )
    .reduce(
      (total, [, amount]) => total + amount,
      0
    )

  const remaining = totalBudget - totalSpent

  const percentageUsed = totalBudget > 0
    ? (totalSpent / totalBudget) * 100
    : 0

  return (
    <div className="transactions-page">

      {/* Sidebar */}
      <aside className="sidebar">

        <div className="brand">
          <div className="brand-icon">$</div>
          <span>iSave</span>
        </div>

        <nav>
          <Link to="/Dashboard">
            Dashboard
          </Link>
          
          <Link to="/transactions">
            Transactions
          </Link>

          <Link className="active" to="/budget">
            Budget
          </Link>

          <Link to="/Forecast">
            Forecast
          </Link>
          
          <Link to="#">Scenarios</Link>

          <Link to="/reminders">Reminders</Link>
        </nav>

        <Link className="logout" to="/">
          Logout
        </Link>

      </aside>

      {/* Main content */}
      <main className="transactions-content">

        {/* Page header */}
        <div className="transactions-header">

          <div className="title-row">
            <h1>Budget</h1>

            <div className="info-tooltip">
              <span className="info-icon">i</span>

              <span className="tooltip-text">
                Set monthly spending limits and track your expenses.
              </span>
            </div>
          </div>

          <button
            className="add-transaction-button"
            type="button"
            onClick={() => setShowCreateModal(true)}
          >
            + Create Budget
          </button>

        </div>

        {/* Month and year filters */}
        <div className="budget-period">

          <h2>Monthly Budget Overview</h2>

          <div className="budget-date-filters">

            <select
              value={selectedMonth}
              onChange={(event) =>
                setSelectedMonth(Number(event.target.value))
              }
            >
              {months.map((month, index) => (
                <option key={month} value={index}>
                  {month}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(event) =>
                setSelectedYear(Number(event.target.value))
              }
            >
              {[2024, 2025, 2026, 2027, 2028].map(
                (year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                )
              )}
            </select>

          </div>
        </div>

        {/* Summary cards */}
        <div className="summary-cards">

          <div className="summary-card">
            <h3>Total Budget</h3>
            <p>${totalBudget.toFixed(2)}</p>
          </div>

          <div className="summary-card expense-card">
            <h3>Budgeted Spending</h3>
            <p>${totalSpent.toFixed(2)}</p>
          </div>

          <div className="summary-card income-card">
            <h3>Remaining</h3>

            <p className={
              remaining >= 0
                ? 'positive-net'
                : 'negative-net'
            }>
              ${remaining.toFixed(2)}
            </p>
          </div>

        </div>

        {/* Overall budget progress */}
        <div className="budget-section">

          <h2>Overall Budget Usage</h2>

          <div className="budget-progress-track">
            <div
              className={`budget-progress-fill ${
                remaining < 0 ? 'budget-progress-over' : ''
              }`}
              style={{
                width: `${Math.min(percentageUsed, 100)}%`,
              }}
            />
          </div>

          <p className="budget-progress-caption">
            {percentageUsed.toFixed(0)}% of budget used
          </p>

        </div>

        {/* Budget categories */}
        <div className="budget-section">

          <h2>Budget by Category</h2>

          {loading ? (
            <div className="budget-empty-state">
              Loading budgets...
            </div>
          ) : error ? (
            <div className="budget-empty-state">
              {error}
            </div>
          ) : monthlyBudgets.length === 0 ? (
            <div className="budget-empty-state">
              No budgets found for this month.
            </div>
          ) : (
            <div className="budget-category-list">

              {monthlyBudgets.map((budget) => {
                const categoryName =
                  categories.find(
                    (category) =>
                      category.id === budget.category_id
                  )?.name ||
                  `Category ${budget.category_id}`

                const budgetLimit = Number(budget.amount)

                const categorySpent =
                  spendingByCategory[budget.category_id] || 0

                const categoryRemaining =
                  budgetLimit - categorySpent

                const categoryPercentage = budgetLimit > 0
                  ? (categorySpent / budgetLimit) * 100
                  : 0

                const threshold = getThreshold(budget)
                const alertReached = threshold > 0 && categoryPercentage >= threshold

                return (
                  <div
                    className="budget-category-item"
                    key={budget.id}
                  >

                    <div className="budget-category-details">
                      <div className="budget-category-title-row">
                        <strong>{categoryName}</strong>

                        <div className="budget-category-actions">
                          <button
                            type="button"
                            className="budget-edit-button"
                            onClick={() => {
                              setEditingBudget(budget)
                              setEditBudgetAmount(String(budget.amount))
                              setEditThreshold(String(getThreshold(budget)))
                              setEditError('')
                            }}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className="budget-delete-button"
                            onClick={() => setDeletingBudget(budget)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                        <span>
                          ${categorySpent.toFixed(2)} spent
                          {' / '}
                          ${budgetLimit.toFixed(2)} limit
                        </span>

                        <span>
                          ${categoryRemaining.toFixed(2)} remaining
                        </span>

                      </div>

                    <div className={`budget-threshold-progress ${threshold > 0 ? 'has-threshold' : ''}`}>
                      <div className="budget-progress-track">
                        <div
                          className={`budget-progress-fill ${
                            categoryRemaining < 0 ? 'budget-progress-over' : ''
                          }`}
                          style={{
                            width: `${Math.min(
                              categoryPercentage,
                              100
                            )}%`,
                          }}
                        />
                      </div>
                      {threshold > 0 && (
                        <div className="budget-threshold-marker" style={{ left: `${threshold}%` }}>
                          <span className="budget-threshold-label" style={{
                            transform: threshold < 10 ? 'translateX(0)' : threshold > 90 ? 'translateX(-100%)' : 'translateX(-50%)',
                          }}>{threshold}% alert</span>
                        </div>
                      )}
                    </div>
                    <p className={`budget-progress-caption ${alertReached ? 'budget-threshold-warning' : ''}`}>
                      {alertReached
                        ? `🔔 Your ${threshold}% budget alert threshold has been reached.`
                        : `${categoryPercentage.toFixed(0)}% used`}
                    </p>

                  </div>
                )
              })}

            </div>
          )}

        </div>

      </main>

      {/* Create Budget Modal */}
      {showCreateModal && (
        <div
          className="budget-modal-overlay"
          onClick={closeCreateModal}
        >
          <div
            className="budget-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="budget-modal-header">
              <h2>Create Budget</h2>

              <button
                type="button"
                onClick={closeCreateModal}
              >
                ×
              </button>
            </div>

            <p>
              Set a spending limit for {months[selectedMonth]} {selectedYear}.
            </p>

            <label>Category</label>
            <select
              value={newBudgetCategory}
              onChange={(event) => setNewBudgetCategory(event.target.value)}
            >
              <option value="" disabled>
                Select a category
              </option>

              {categories
                .filter((category) => category.id !== 1)
                .map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
            </select>

            <label>Budget Amount ($)</label>
            <input
              type="number"
              placeholder="Enter budget amount"
              min="0.01"
              step="0.01"
              value={newBudgetAmount}
              onChange={(event) => setNewBudgetAmount(event.target.value)}
            />

            <BudgetThresholdInput
              id="create-budget-threshold"
              value={newThreshold}
              onChange={setNewThreshold}
            />

            {createError && (
              <p className="budget-create-error" role="alert">
                {createError}
              </p>
            )}

            <div className="budget-modal-actions">
              <button
                type="button"
                onClick={closeCreateModal}
              >
                Cancel
              </button>

              <button 
                type="button"
                onClick={handleCreateBudget}
                disabled={creatingBudget}
              >
                {creatingBudget ? 'Creating...' : 'Create Budget'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Budget Modal */}
      {editingBudget && (
        <div
          className="budget-modal-overlay"
          onClick={() => setEditingBudget(null)}
        >
          <div
            className="budget-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="budget-modal-header">
              <h2>Edit Budget</h2>

              <button
                type="button"
                onClick={() => setEditingBudget(null)}
              >
                ×
              </button>
            </div>

            <p>
              Update the budget amount for {months[selectedMonth]} {selectedYear}.
            </p>

            <label>Category</label>
            <input
              type="text"
              value={
                categories.find(
                  (category) => category.id === editingBudget.category_id
                )?.name || 'Unknown Category'
              }
              disabled
            />

            <label>Budget Amount ($)</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={editBudgetAmount}
              onChange={(event) => setEditBudgetAmount(event.target.value)}
            />

            <BudgetThresholdInput
              id="edit-budget-threshold"
              value={editThreshold}
              onChange={setEditThreshold}
            />

            {editError && (
              <p className="budget-create-error" role="alert">
                {editError}
              </p>
            )}

            <div className="budget-modal-actions">
              <button
                type="button"
                onClick={() => setEditingBudget(null)}
              >
                Cancel
              </button>

              <button 
                type="button"
                onClick={handleEditBudget}
                disabled={savingBudget}
              >
                {savingBudget ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )} 

      {/* Delete Budget Confirmation Modal */}
      {deletingBudget && (
        <div
          className="budget-modal-overlay"
          onClick={() => setDeletingBudget(null)}
        >
          <div
            className="budget-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="budget-modal-header">
              <h2>Delete Budget</h2>

              <button
                type="button"
                onClick={() => setDeletingBudget(null)}
              >
                ×
              </button>
            </div>

            <p>
              Are you sure you want to delete the{' '}
              <strong>
                {categories.find(
                  (category) => category.id === deletingBudget.category_id
                )?.name || 'selected'}
              </strong>
              {' '}budget of ${Number(deletingBudget.amount).toFixed(2)}
              {' '}for {months[selectedMonth]} {selectedYear}?
            </p>

            <p>This action cannot be undone.</p>
            
            {deleteError && (
              <p className="budget-create-error" role="alert">
                {deleteError}
              </p>
            )}

            <div className="budget-modal-actions">
              <button
                type="button"
                onClick={() => setDeletingBudget(null)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="budget-confirm-delete"
                onClick={handleDeleteBudget}
                disabled={deletingInProgress}
              >
                {deletingInProgress ? 'Deleting...' : 'Delete Budget'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}

export default BudgetPage
