import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useReminderCategories, useReminderRecords } from './reminderData'
import { SUPPORTED_FREQUENCIES } from './reminderApi'
import { MONTHS, REPEAT_OPTIONS, addDays, dateKey, dateLabel, money, monthLastDay,
  monthOccurrences, nextOccurrences, repeatLabel, todayKey, validDate } from './reminderDates'
import './TransactionsPage.css'
import './RemindersPage.css'

const blankForm = (date) => ({ name: '', category_id: '', due_date: date, amount: '', repeat: '' })
const dotColors = ['#2563eb', '#0d9488', '#8b5cf6', '#f59e0b', '#f43f5e', '#06b6d4']
const dotColor = (id) => dotColors[Math.abs(Number(id) || 0) % dotColors.length]

function RemindersPage() {
  const today = todayKey()
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())
  const [selected, setSelected] = useState(today)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const { records, loading, error, create, update, remove } = useReminderRecords()
  const { categories, loading: categoriesLoading, error: categoryError } = useReminderCategories()
  const categoryNames = useMemo(() => new Map(categories.map(c => [String(c.id), c.name])), [categories])
  const occurrences = useMemo(() => monthOccurrences(records, year, month), [records, year, month])
  const dayEvents = occurrences.filter(e => e.date === selected)
  const upcoming = useMemo(() => nextOccurrences(records, today).slice(0, 3), [records, today])
  const firstYear = Math.min(now.getFullYear() - 10, year)
  const latestYear = Math.max(now.getFullYear() + 20, year)
  const yearOptions = Array.from({ length: latestYear - firstYear + 1 }, (_, i) => firstYear + i)
  const firstDay = new Date(year, month, 1).getDay()
  const lastDay = monthLastDay(year, month)
  const blanks = Math.ceil((firstDay + lastDay) / 7) * 7

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === 'Escape' && !busy) {
        if (form) { setForm(null); setEditing(null); setFormError('') }
        else if (deleting) { setDeleting(null); setFormError('') }
      }
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [busy, form, deleting])

  function changeMonth(y, m) {
    setYear(y); setMonth(m)
    setSelected(dateKey(y, m, Math.min(Number(selected.slice(-2)), monthLastDay(y, m))))
  }
  function moveMonth(delta) {
    const next = new Date(year, month + delta, 1)
    changeMonth(next.getFullYear(), next.getMonth())
  }
  function openAdd() {
    setEditing(null); setForm(blankForm(selected < today ? today : selected)); setFormError('')
  }
  function openEdit(record) {
    setEditing(record)
    setForm({ name: record.name, category_id: String(record.category_id ?? ''),
      due_date: record.due_date, amount: String(record.amount), repeat: record.repeat })
    setFormError('')
  }
  function closeForm() {
    if (!busy) { setForm(null); setEditing(null); setFormError('') }
  }
  const change = (key, value) => setForm(previous => ({ ...previous, [key]: value }))
  async function save(event) {
    event.preventDefault()
    if (busy) return
    setFormError('')
    const amount = Number(form.amount)
    if (!form.name.trim() || !form.category_id || !validDate(form.due_date) ||
      !Number.isFinite(amount) || amount <= 0 || amount > 99999999.99 || !/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(form.amount) || !SUPPORTED_FREQUENCIES.includes(form.repeat)) {
      setFormError('Enter a name, category, valid due date, supported frequency and positive amount (up to 2 decimal places).')
      return
    }
    if (form.due_date < today && (!editing || form.due_date !== editing.due_date)) {
      setFormError('Choose today or a future due date to avoid generating missed transactions.')
      return
    }
    setBusy(true)
    try {
      const fields = { name: form.name.trim(), category_id: Number(form.category_id),
        due_date: form.due_date, amount: Math.round(amount * 100) / 100, repeat: form.repeat }
      if (editing) await update(editing.id, fields, editing)
      else await create(fields)
      const [y, m] = form.due_date.split('-').map(Number)
      setYear(y); setMonth(m - 1); setSelected(form.due_date)
      setForm(null); setEditing(null)
    } catch (err) { setFormError(err.message || 'Unable to save reminder.') }
    finally { setBusy(false) }
  }
  function askDelete(record) { setDeleting(record); setFormError('') }
  async function confirmDelete() {
    if (busy) return
    setBusy(true); setFormError('')
    try { await remove(deleting.id); setDeleting(null) }
    catch (err) { setFormError(err.message || 'Unable to delete reminder.') }
    finally { setBusy(false) }
  }
  function reminderRow(record, date, key) {
    const due = date || record.due_date
    const imminent = due >= today && due <= addDays(today, 3)
    return (
      <div className="reminder-row" key={key}>
        <div className="reminder-row-info">
          <strong className={imminent ? 'reminder-due-soon' : ''}>{imminent ? '🔔 ' : ''}{record.name}</strong>
          <small>{dateLabel(due)} · {categoryNames.get(String(record.category_id)) || 'Uncategorised'} · {repeatLabel(record.repeat)}</small>
        </div>
        <strong className="reminder-amount">{money(record.amount)}</strong>
        <div className="reminder-actions">
          <button type="button" className="reminder-edit" onClick={() => openEdit(record)}>Edit</button>
          <button type="button" className="reminder-delete" onClick={() => askDelete(record)}>Delete</button>
        </div>
      </div>
    )
  }

  return (
    <div className="transactions-page">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon">$</div><span>iSave</span></div>
        <nav>
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/transactions">Transactions</Link>
          <Link to="/budget">Budget</Link>
          <Link to="/forecast">Forecast</Link>
          <Link to="#">Scenarios</Link>
          <Link className="active" to="/reminders">Reminders</Link>
        </nav>
        <Link className="logout" to="/">Logout</Link>
      </aside>
      <main className="transactions-content reminder-content">
        <header className="transactions-header reminder-header">
          <div><h1>Reminders</h1><p className="reminder-muted">Manage your upcoming financial commitments.</p></div>
          <button className="add-transaction-button" type="button" onClick={openAdd}>+ Add Reminder</button>
        </header>
        {error && <div className="reminder-error" role="alert">{error}</div>}
        <section className="reminder-panel reminder-calendar" aria-label="Reminder calendar">
          <div className="reminder-calendar-header">
            <div className="reminder-calendar-selectors">
              <select aria-label="Month" value={month} onChange={e => changeMonth(year, Number(e.target.value))}>
                {MONTHS.map((name, index) => <option key={name} value={index}>{name}</option>)}
              </select>
              <select aria-label="Year" value={year} onChange={e => changeMonth(Number(e.target.value), month)}>
                {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div className="reminder-calendar-nav">
              <button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}>‹</button>
              <button type="button" onClick={() => { setYear(now.getFullYear()); setMonth(now.getMonth()); setSelected(today) }}>Today</button>
              <button type="button" aria-label="Next month" onClick={() => moveMonth(1)}>›</button>
            </div>
          </div>
          <div className="reminder-calendar-grid">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => <div key={d} className="reminder-weekday">{d}</div>)}
            {Array.from({ length: blanks }, (_, i) => {
              const day = i - firstDay + 1
              if (day < 1 || day > lastDay) return <div key={i} className="reminder-day-blank" />
              const date = dateKey(year, month, day)
              const events = occurrences.filter(e => e.date === date)
              return (
                <button key={i} type="button"
                  aria-label={`${dateLabel(date)}, ${events.length} reminders`} aria-pressed={selected === date}
                  className={`reminder-day${selected === date ? ' is-selected' : ''}${today === date ? ' is-today' : ''}`}
                  onClick={() => setSelected(date)}>
                  <span>{day}</span>
                  <span className="reminder-dots">
                    {events.slice(0, 3).map(e => <i key={e.key} style={{ backgroundColor: dotColor(e.reminder.category_id) }} />)}
                    {events.length > 3 && <small>+{events.length - 3}</small>}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
        <section className="reminder-panel">
          <h2>{dateLabel(selected, { day: 'numeric', month: 'long', year: 'numeric' })}</h2>
          {loading ? <p className="reminder-muted">Loading reminders...</p> : error ? <p className="reminder-error">Unable to load scheduled payments.</p> : dayEvents.length
            ? dayEvents.map(e => reminderRow(e.reminder, e.date, e.key))
            : <p className="reminder-empty">No upcoming scheduled payments for this date.</p>}
        </section>
        <section className="reminder-panel" aria-label="Upcoming reminders">
          <h2>Upcoming reminders</h2>
          {loading ? <p className="reminder-muted">Loading reminders...</p> : error ? <p className="reminder-error">Unable to load scheduled payments.</p> : upcoming.length
            ? upcoming.map(e => reminderRow(e.reminder, e.date, e.key))
            : <p className="reminder-empty">No upcoming reminders.</p>}
        </section>
      </main>
      {form && (
        <div className="reminder-overlay" onClick={closeForm}>
          <form className="reminder-modal" role="dialog" aria-modal="true" aria-labelledby="reminder-form-title"
            onClick={e => e.stopPropagation()} onSubmit={save}>
            <div className="reminder-section-heading">
              <h2 id="reminder-form-title">{editing ? 'Edit Reminder' : 'Add Reminder'}</h2>
              <button type="button" className="reminder-close" aria-label="Close form" disabled={busy} onClick={closeForm}>×</button>
            </div>
            <label htmlFor="reminder-name">Reminder name</label>
            <input id="reminder-name" value={form.name} maxLength={255} required placeholder="e.g. Credit card payment" onChange={e => change('name', e.target.value)} autoFocus />
            <label htmlFor="reminder-category">Category</label>
            <select id="reminder-category" value={form.category_id} required onChange={e => change('category_id', e.target.value)} disabled={categoriesLoading || !!categoryError}>
              <option value="">{categoriesLoading ? 'Loading categories...' : 'Select a category'}</option>
              {categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}
            </select>
            {categoryError && <p className="reminder-error" role="alert">{categoryError}</p>}
            <label htmlFor="reminder-date">Due date</label>
            <input id="reminder-date" type="date" min={editing?.due_date < today ? editing.due_date : today} value={form.due_date} required onChange={e => change('due_date', e.target.value)} />
            <label htmlFor="reminder-amount">Amount ($)</label>
            <input id="reminder-amount" type="number" min="0.01" max="99999999.99" step="0.01" value={form.amount} required placeholder="0.00" onChange={e => change('amount', e.target.value)} />
            <label htmlFor="reminder-repeat">Repeat</label>
            <select id="reminder-repeat" required value={form.repeat} onChange={e => change('repeat', e.target.value)}>
              <option value="" disabled>Select repeat frequency</option>
              {REPEAT_OPTIONS.filter(([key]) => SUPPORTED_FREQUENCIES.includes(key)).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
            </select>
            <div className="reminder-note">🔔 You'll receive a reminder 3 days before your payment is due. Payments are automatically added to your expenses after the due date.</div>
            {editing && <small className="reminder-muted">Changes apply to all future payments for this reminder.</small>}
            {formError && <p role="alert" className="reminder-error">{formError}</p>}
            <div className="reminder-modal-actions">
              <button type="button" className="reminder-secondary" disabled={busy} onClick={closeForm}>Cancel</button>
              <button type="submit" className="reminder-primary" disabled={busy || categoriesLoading || !!categoryError}>{busy ? 'Saving...' : editing ? 'Save Changes' : 'Add Reminder'}</button>
            </div>
          </form>
        </div>
      )}
      {deleting && (
        <div className="reminder-overlay" onClick={() => !busy && setDeleting(null)}>
          <section className="reminder-modal" role="dialog" aria-modal="true" aria-labelledby="delete-reminder-title" onClick={e => e.stopPropagation()}>
            <h2 id="delete-reminder-title">Delete Reminder</h2>
            <p>Delete <strong>{deleting.name}</strong>? This stops future scheduled payments. Transactions already recorded are not removed.</p>
            {formError && <p role="alert" className="reminder-error">{formError}</p>}
            <div className="reminder-modal-actions">
              <button className="reminder-secondary" type="button" disabled={busy} onClick={() => setDeleting(null)}>Cancel</button>
              <button className="reminder-danger" type="button" disabled={busy} onClick={confirmDelete}>{busy ? 'Deleting...' : 'Delete'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
export default RemindersPage
