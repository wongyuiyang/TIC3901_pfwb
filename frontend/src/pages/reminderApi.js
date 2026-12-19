// API adapter matched to backend/schemas and backend/routers at commit 8ccc399.
export const TEST_USER_ID = 1
const API_BASE = 'http://127.0.0.1:8000'
export const SUPPORTED_FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly']

export async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, options)
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const detail = body.detail
    const message = Array.isArray(detail) ? detail.map(d => d.msg).join('; ') : typeof detail === 'string' ? detail : null
    throw new Error(message || `Request failed (${response.status}).`)
  }
  if (response.status === 204) return null
  return response.json()
}

async function pagedList(path, filters, signal) {
  const rows = []
  const seen = new Set()
  const pageSize = 100
  let skip = 0
  while (true) {
    const params = new URLSearchParams({ ...filters, skip: String(skip), limit: String(pageSize) })
    const page = await apiRequest(`${path}?${params}`, { signal })
    if (!Array.isArray(page)) throw new Error('Unexpected response from the backend.')
    const fresh = page.filter(row => !seen.has(String(row.id)))
    for (const row of fresh) seen.add(String(row.id))
    rows.push(...fresh)
    if (page.length < pageSize || fresh.length === 0) break
    skip += page.length
  }
  return rows
}

export function toReminder(row) {
  return {
    id: row.id,
    name: row.description || 'Bill',
    category_id: row.category_id,
    amount: Number(row.amount),
    due_date: row.next_date,
    repeat: row.frequency,
    anchor_day: row.anchor_day,
    alert_days: row.alert_days ?? 3,
  }
}
export function toRecurringPayload(fields, creating = false, original = null) {
  if (!SUPPORTED_FREQUENCIES.includes(fields.repeat)) throw new Error('This repeat frequency is not supported.')
  const payload = {
    description: fields.name,
    category_id: Number(fields.category_id),
    amount: fields.amount,
    transaction_type: 'expense',
    frequency: fields.repeat,
    next_date: fields.due_date,
    alert_days: 3,
  }
  // Do not send anchor_day for normal edits. The backend preserves an unchanged
  // anchor (e.g. 31 when next_date is Feb 28), and normalises a changed date.
  if (creating) return { ...payload, user_id: TEST_USER_ID, active: true }
  // If the scheduler rolls the date forward while an edit dialog is open,
  // resending the unchanged old date would undo that rollover.
  if (original) {
    if (fields.due_date === original.due_date) delete payload.next_date
    if (fields.repeat === original.repeat) delete payload.frequency
  }
  return payload
}
export async function listScheduledPayments(signal) {
  const rows = await pagedList('/recurring-transactions/', { user_id: String(TEST_USER_ID), active: 'true' }, signal)
  return rows.filter(row => row.transaction_type === 'expense' && row.active === true && row.next_date).map(toReminder)
}
export const createScheduledPayment = (fields) =>
  apiRequest('/recurring-transactions/', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(toRecurringPayload(fields, true)),
  })
export const updateScheduledPayment = (id, fields, original) =>
  apiRequest(`/recurring-transactions/${encodeURIComponent(id)}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(toRecurringPayload(fields, false, original)),
  })
export const deleteScheduledPayment = (id) =>
  apiRequest(`/recurring-transactions/${encodeURIComponent(id)}`, { method: 'DELETE' })
export const listCategories = (signal) => apiRequest('/categories/', { signal })

export async function listNotifications(signal) {
  const rows = await pagedList('/reminders/', { user_id: String(TEST_USER_ID), unread_only: 'false' }, signal)
  return rows.sort((a,b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')) || Number(b.id) - Number(a.id))
}
// Temporary frontend policy: show budget alerts and bill alerts linked to
// expense schedules. Include inactive schedules so their history stays visible.
// Missing/deleted schedules cannot be classified safely, so hide those alerts.
export function filterPaymentNotifications(notices, recurringRows) {
  const expenseIds = new Set(recurringRows
    .filter(row => row.transaction_type === 'expense' && row.user_id === TEST_USER_ID)
    .map(row => String(row.id)))
  return notices.filter(notice =>
    notice.type === 'budget' ||
    (notice.type === 'bill_due' && notice.ref_id != null && expenseIds.has(String(notice.ref_id))))
}

export async function listPaymentNotifications(signal) {
  const notices = await listNotifications(signal)
  if (!notices.some(notice => notice.type === 'bill_due')) {
    return filterPaymentNotifications(notices, [])
  }
  const recurringRows = await pagedList('/recurring-transactions/', {
    user_id: String(TEST_USER_ID),
  }, signal)
  return filterPaymentNotifications(notices, recurringRows)
}

export const markNotificationRead = (id) =>
  apiRequest(`/reminders/${encodeURIComponent(id)}/read`, { method: 'PATCH' })
export const markAllNotificationsRead = () =>
  apiRequest(`/reminders/read-all?user_id=${TEST_USER_ID}`, { method: 'POST' })

// The backend deduplicates bill alerts using the notification row itself.
// Keep those rows, mark them read, and hide cleared IDs in this browser.
export const CLEARED_INBOX_KEY = `isave:cleared-reminder-notifications:${TEST_USER_ID}:v1`
export function getClearedIds() {
  try {
    const value = JSON.parse(window.localStorage.getItem(CLEARED_INBOX_KEY) || '[]')
    return new Set(Array.isArray(value) ? value.map(String) : [])
  } catch { return new Set() }
}
export function rememberClearedIds(ids) {
  const next = new Set([...getClearedIds(), ...ids.map(String)])
  window.localStorage.setItem(CLEARED_INBOX_KEY, JSON.stringify([...next]))
  return next
}
export const visibleNotifications = (rows, clearedIds) => rows.filter(n => !clearedIds.has(String(n.id)))
