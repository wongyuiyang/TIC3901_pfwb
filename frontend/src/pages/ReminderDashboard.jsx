import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { dateLabel, daysBetween, dueLabel, money, monthOccurrences, MONTHS, todayKey, validDate } from './reminderDates'
import { listPaymentNotifications, markNotificationRead, getClearedIds, rememberClearedIds, visibleNotifications, CLEARED_INBOX_KEY } from './reminderApi'
import './RemindersPage.css'

export function useReminderToday() {
  const [today, setToday] = useState(todayKey)
  useEffect(() => {
    const refresh = () => setToday(todayKey())
    const timer = window.setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return today
}

export function ReminderInbox({ today }) {
  const [allNotices, setNotices] = useState([])
  const [clearedIds, setClearedIds] = useState(getClearedIds)
  const notices = useMemo(() => visibleNotifications(allNotices, clearedIds), [allNotices, clearedIds])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [revision, setRevision] = useState(0)
  const unread = notices.filter(n => !n.is_read).length
  const active = notices.find(n => !n.is_read)

  useEffect(() => {
    let controller
    const load = async () => {
      controller?.abort()
      const current = new AbortController()
      controller = current
      try {
        const rows = await listPaymentNotifications(current.signal)
        if (!current.signal.aborted) { setNotices(rows); setError('') }
      } catch (err) {
        if (!current.signal.aborted) setError(err.message || 'Unable to load notifications.')
      }
    }
    if (!busy) {
      load()
      const timer = window.setInterval(load, 30000)
      window.addEventListener('focus', load)
      return () => {
        controller?.abort()
        window.clearInterval(timer)
        window.removeEventListener('focus', load)
      }
    }
  }, [revision, busy])

  useEffect(() => {
    const sync = (event) => {
      if (event.key === CLEARED_INBOX_KEY || event.key === null) setClearedIds(getClearedIds())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  async function read(id) {
    if (busy) return
    setBusy(true); setActionError('')
    try {
      await markNotificationRead(id)
      setNotices(previous => previous.map(n => n.id === id ? { ...n, is_read: true } : n))
    } catch (err) { setActionError(err.message) }
    finally { setBusy(false); setRevision(value => value + 1) }
  }
  async function readAll() {
    if (busy) return
    setBusy(true); setActionError('')
    try {
      // Do not mark hidden income notifications as read.
      const visibleUnread = notices.filter(n => !n.is_read)
      const ids = new Set(visibleUnread.map(n => n.id))
      await Promise.all(visibleUnread.map(n => markNotificationRead(n.id)))
      setNotices(previous => previous.map(n => ids.has(n.id) ? { ...n, is_read: true } : n))
    } catch (err) { setActionError(err.message) }
    finally { setBusy(false); setRevision(value => value + 1) }
  }
  async function clearAll() {
    if (busy || !window.confirm('Clear the notification inbox on this browser? Scheduled payments will not be deleted.')) return
    setBusy(true); setActionError('')
    try {
      // Mark the visible items read on Railway, then hide their IDs locally.
      // Do NOT delete them: check_bills uses the stored rows to deduplicate alerts.
      const visibleUnread = notices.filter(n => !n.is_read)
      await Promise.all(visibleUnread.map(n => markNotificationRead(n.id)))
      setNotices(previous => previous.map(n => notices.some(v => v.id === n.id) ? { ...n, is_read: true } : n))
      setClearedIds(rememberClearedIds(notices.map(n => n.id)))
    } catch (err) { setActionError(err.message) }
    finally { setBusy(false); setRevision(value => value + 1) }
  }

  return (
    <div className="reminder-inbox-wrap">
      <button type="button" className="reminder-inbox-button" aria-label={`Reminder inbox, ${unread} unread`} aria-expanded={open} onClick={() => setOpen(v => !v)}>
        <span aria-hidden="true">🔔</span><span>Inbox</span>{unread > 0 && <span className="reminder-badge">{unread}</span>}
      </button>
      {open && (
        <section className="reminder-inbox-panel" aria-label="Reminder notification inbox">
          <div className="reminder-section-heading">
            <div><h2>Notifications</h2><p className="reminder-muted">Reminder history</p></div>
            <button type="button" className="reminder-close" aria-label="Close inbox" onClick={() => setOpen(false)}>×</button>
          </div>
          {(actionError || error) && <p className="reminder-error" role="alert">{actionError || error}</p>}
          {notices.length ? (
            <>
              <div className="reminder-section-heading">
                <button type="button" className="reminder-text-button" disabled={busy || !unread} onClick={readAll}>Mark all read</button>
                <button type="button" className="reminder-text-button" disabled={busy} onClick={clearAll}>Clear inbox</button>
              </div>
              <div className="reminder-inbox-list">
                {notices.map(n => (
                  <button type="button" key={n.id} disabled={busy} className={`reminder-notice${n.is_read ? ' is-read' : ''}`} onClick={() => !n.is_read && read(n.id)}>
                    <strong>{n.message}{!n.is_read && <span className="reminder-unread-dot" aria-label="Unread" />}</strong>
                    {validDate(n.due_date) && n.type === 'bill_due' && <span>Due {dateLabel(n.due_date)}</span>}
                    <small>{n.is_read ? 'Read' : 'Unread'} · {new Date(n.created_at).toLocaleString('en-SG')}</small>
                  </button>
                ))}
              </div>
            </>
          ) : <p className="reminder-empty">No notifications yet.</p>}
        </section>
      )}
      {!open && !active && (actionError || error) && <p className="reminder-error" role="alert">{actionError || error}</p>}
      {!open && active && (
        <div className="reminder-overlay">
          <section className="reminder-modal reminder-alert-modal" role="dialog" aria-modal="true" aria-labelledby="payment-reminder-title">
            <div className="reminder-section-heading">
              <h2 id="payment-reminder-title">🔔 {active.type === 'budget' ? 'Budget alert' : 'Payment reminder'}</h2>
              <button type="button" className="reminder-close" disabled={busy} aria-label="Close and mark as read" onClick={() => read(active.id)}>×</button>
            </div>
            <strong className="reminder-alert-name">{active.message}</strong>
            {validDate(active.due_date) && active.type === 'bill_due' && <p>Due {dateLabel(active.due_date)} · {dueLabel(active.due_date, today)}</p>}
            <p className="reminder-muted">This reminder will remain in your inbox after you dismiss it.</p>
            {(actionError || error) && <p className="reminder-error" role="alert">{actionError || error}</p>}
            <div className="reminder-modal-actions">
              <button className="reminder-primary" type="button" disabled={busy} autoFocus onClick={() => read(active.id)}>{busy ? 'Saving...' : 'Got it'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

export function ReminderPayments({ records, loading, error, year, month, today }) {
  const payments = useMemo(() => monthOccurrences(records, year, month), [records, year, month])
  return (
    <article className="dashboard-panel reminder-payment-panel">
      <div className="dashboard-panel-heading"><div><h2>Upcoming payments 🔔</h2><p>Upcoming scheduled dates for {MONTHS[month]} {year}</p></div></div>
      {loading ? <p className="reminder-muted">Loading reminders...</p> : error ? (
        <p className="reminder-error" role="alert">{error}</p>
      ) : payments.length ? (
        <div className="reminder-payments-list">
          {payments.map(({ reminder, date, key }) => {
            const days = daysBetween(today, date)
            return (
              <div className="reminder-payment-row" key={key}>
                <div><strong>{reminder.name}</strong><small>{dateLabel(date, { day: 'numeric', month: 'short' })}</small></div>
                <strong>{money(reminder.amount)}</strong>
                <span className={days >= 0 && days <= 3 ? 'reminder-due-soon' : 'reminder-muted'}>{dueLabel(date, today)}</span>
              </div>
            )
          })}
        </div>
      ) : <p className="reminder-empty">No upcoming payments scheduled for this month.</p>}
      <Link className="dashboard-text-link reminder-payments-link" to="/reminders">View or add more reminders →</Link>
    </article>
  )
}
