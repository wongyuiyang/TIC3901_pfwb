import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from 'recharts'
import './TransactionsPage.css'
import './DashboardPage.css'
import { useReminderRecords } from './reminderData'
import { ReminderInbox, ReminderPayments, useReminderToday } from './ReminderDashboard'

const TEST_USER_ID = 1
const API_BASE = 'http://127.0.0.1:8000'
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const COLORS = ['#2563eb', '#0d9488', '#f59e0b', '#8b5cf6', '#f43f5e', '#06b6d4', '#84cc16', '#64748b']
const money = (value) => new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(value || 0)
const dateString = (year, month, day) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
const displayDate = (value) => {
  if (!value) return '—'
  const parts = String(value).slice(0, 10).split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : value
}

function DashboardPage() {
  const today = new Date()
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth())
  const [selectedYear, setSelectedYear] = useState(today.getFullYear())
  const [transactions, setTransactions] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const reminders = useReminderRecords()
  const reminderToday = useReminderToday()

  useEffect(() => {
    const controller = new AbortController()
    async function loadDashboard() {
      setLoading(true)
      setError('')
      try {
        const start = dateString(selectedYear, selectedMonth, 1)
        const end = dateString(selectedYear, selectedMonth, new Date(selectedYear, selectedMonth + 1, 0).getDate())
        const pageSize = 100
        let skip = 0
        let total = Infinity
        const items = []
        const categoriesResponse = await fetch(`${API_BASE}/categories/`, { signal: controller.signal })
        if (!categoriesResponse.ok) throw new Error('Could not load categories')
        const categoryData = await categoriesResponse.json()
        while (skip < total) {
          const query = new URLSearchParams({
            user_id: String(TEST_USER_ID),
            start_date: start,
            end_date: end,
            skip: String(skip),
            limit: String(pageSize)
          })
          const response = await fetch(`${API_BASE}/transactions/?${query}`, { signal: controller.signal })
          if (!response.ok) throw new Error('Could not load transactions')
          const batch = await response.json()
          if (!Array.isArray(batch)) throw new Error('Unexpected transactions response')
          items.push(...batch)
          const headerCount = Number(response.headers.get('x-total-count'))
          total = Number.isFinite(headerCount) && response.headers.get('x-total-count') !== null
            ? headerCount
            : (batch.length < pageSize ? items.length : Infinity)
          skip += batch.length
          if (batch.length === 0) break
        }
        if (!controller.signal.aborted) {
          setCategories(Array.isArray(categoryData) ? categoryData : [])
          setTransactions(items)
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error('Dashboard error:', err)
          setError('Unable to load dashboard data. Check that the backend is running.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    loadDashboard()
    return () => controller.abort()
  }, [selectedMonth, selectedYear])

  const data = useMemo(() => {
    const incomeTransactions = transactions.filter(t => String(t.transaction_type).toLowerCase() === 'income')
    const expenseTransactions = transactions.filter(t => String(t.transaction_type).toLowerCase() === 'expense')
    const income = incomeTransactions.reduce((sum, t) => sum + Number(t.amount || 0), 0)
    const expenses = expenseTransactions.reduce((sum, t) => sum + Number(t.amount || 0), 0)
    const categoryNames = new Map(categories.map(c => [String(c.id), c.name]))
    const spending = new Map()
    expenseTransactions.forEach(t => {
      const name = categoryNames.get(String(t.category_id)) || t.category?.name || 'Uncategorised'
      spending.set(name, (spending.get(name) || 0) + Number(t.amount || 0))
    })
    const breakdown = [...spending].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
    const recent = [...transactions].sort((a, b) => {
      const dateDiff = String(b.date || b.transaction_date || '').localeCompare(String(a.date || a.transaction_date || ''))
      return dateDiff || Number(b.id || 0) - Number(a.id || 0)
    }).slice(0, 3)
    return {
      income, expenses, net: income - expenses,
      savingsRate: income > 0 ? ((income - expenses) / income) * 100 : null,
      breakdown, recent, categoryNames,
      topCategory: breakdown[0] || null
    }
  }, [transactions, categories])

  return (
    <div className="transactions-page">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon">$</div><span>iSave</span></div>
        <nav>
          <Link className="active" to="/dashboard">Dashboard</Link>
          <Link to="/transactions">Transactions</Link>
          <Link to="/budget">Budget</Link>
          <Link to="/forecast">Forecast</Link>
          <Link to="#">Scenarios</Link>
          <Link to="/reminders">Reminders</Link>
        </nav>
        <Link className="logout" to="/">Logout</Link>
      </aside>

      <main className="transactions-content dashboard-content">
        <header className="transactions-header dashboard-header">
          <div><h1>Dashboard</h1><p className="dashboard-subtitle">Your financial overview for {MONTHS[selectedMonth]} {selectedYear}</p></div>
          <div className="dashboard-filters">
            <select aria-label="Month" value={selectedMonth} onChange={e => setSelectedMonth(Number(e.target.value))}>
              {MONTHS.map((month, index) => <option key={month} value={index}>{month}</option>)}
            </select>
            <select aria-label="Year" value={selectedYear} onChange={e => setSelectedYear(Number(e.target.value))}>
              {[2024, 2025, 2026, 2027, 2028].map(year => <option key={year} value={year}>{year}</option>)}
            </select>
            <ReminderInbox today={reminderToday} />
          </div>
        </header>

        {loading ? <div className="dashboard-message">Loading dashboard...</div> : error ? (
          <div className="dashboard-message dashboard-error" role="alert">{error}</div>
        ) : (
          <>
            <section className="dashboard-metrics" aria-label="Financial summary">
              <article className="dashboard-metric"><span>Income</span><strong>{money(data.income)}</strong><small>Total money received</small></article>
              <article className="dashboard-metric"><span>Expenses</span><strong>{money(data.expenses)}</strong><small>Total money spent</small></article>
              <article className="dashboard-metric"><span>Net</span><strong className={data.net >= 0 ? 'dashboard-positive' : 'dashboard-negative'}>{money(data.net)}</strong><small>Income minus expenses</small></article>
              <article className="dashboard-metric"><span>Savings Rate</span><strong>{data.savingsRate === null ? 'N/A' : `${data.savingsRate.toFixed(1)}%`}</strong><small>{data.savingsRate === null ? 'No income this month' : 'Net as a share of income'}</small></article>
            </section>

            <section className="dashboard-charts">
              <article className="dashboard-panel">
                <div className="dashboard-panel-heading"><div><h2>Spending Overview</h2><p>Expenses by category</p></div></div>
                {data.breakdown.length ? (
                  <>
                    <div className="dashboard-chart-wrap">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart><Pie data={data.breakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={65} outerRadius={95} paddingAngle={3}>
                          {data.breakdown.map((item, i) => <Cell key={item.name} fill={COLORS[i % COLORS.length]} />)}
                        </Pie><Tooltip formatter={value => money(value)} /></PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="dashboard-legend">
                      {data.breakdown.map((item, i) => (
                        <div className="dashboard-legend-row" key={item.name}>
                          <span className="dashboard-legend-name"><i style={{ backgroundColor: COLORS[i % COLORS.length] }} />{item.name}</span>
                          <strong>{money(item.value)}</strong>
                        </div>
                      ))}
                    </div>
                  </>
                ) : <p className="dashboard-empty">No expenses recorded for this month.</p>}
              </article>

              <article className="dashboard-panel">
                <div className="dashboard-panel-heading"><div><h2>Income vs Expenses</h2><p>Monthly cash flow comparison</p></div></div>
                <div className="dashboard-bar-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[{ name: MONTHS[selectedMonth], Income: data.income, Expenses: data.expenses }]} margin={{ top: 16, right: 12, left: 4, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" />
                      <YAxis tickFormatter={value => `$${value.toLocaleString()}`} width={75} />
                      <Tooltip formatter={value => money(value)} />
                      <Legend />
                      <Bar dataKey="Income" fill="#0d9488" radius={[5, 5, 0, 0]} maxBarSize={90} />
                      <Bar dataKey="Expenses" fill="#ef6c6c" radius={[5, 5, 0, 0]} maxBarSize={90} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </article>
            </section>

            <section className="dashboard-bottom">
              <article className="dashboard-panel">
                <div className="dashboard-panel-heading"><div><h2>Recent Transactions</h2><p>Latest 3 transactions this month</p></div><Link to="/transactions" className="dashboard-text-link">View all →</Link></div>
                {data.recent.length ? (
                  <div className="dashboard-table-wrap"><table className="dashboard-table">
                    <thead><tr><th>Description</th><th>Category</th><th>Date</th><th>Amount</th></tr></thead>
                    <tbody>{data.recent.map((t, i) => {
                      const isIncome = String(t.transaction_type).toLowerCase() === 'income'
                      return <tr key={t.id ?? i}>
                        <td>{t.description || '—'}</td>
                        <td>{data.categoryNames.get(String(t.category_id)) || t.category?.name || '—'}</td>
                        <td>{displayDate(t.date || t.transaction_date)}</td>
                        <td className={isIncome ? 'dashboard-positive' : 'dashboard-negative'}>{isIncome ? '+' : '−'}{money(Number(t.amount || 0))}</td>
                      </tr>
                    })}</tbody>
                  </table></div>
                ) : <p className="dashboard-empty">No transactions recorded for this month.</p>}
              </article>

              <div className="dashboard-side-stack">
                <article className="dashboard-panel dashboard-highlight">
                  <h2>Top Spending Category</h2>
                  {data.topCategory ? <><strong>{data.topCategory.name}</strong><p>{money(data.topCategory.value)} spent</p><small>{data.expenses > 0 ? `${(data.topCategory.value / data.expenses * 100).toFixed(1)}% of total expenses` : ''}</small></> : <p className="dashboard-empty">No spending yet this month.</p>}
                </article>
                <ReminderPayments records={reminders.records} loading={reminders.loading} error={reminders.error}
                  year={selectedYear} month={selectedMonth} today={reminderToday} />
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}

export default DashboardPage
