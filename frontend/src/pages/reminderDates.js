// Calendar dates use YYYY-MM-DD. UTC arithmetic avoids daylight-saving shifts.
const DAY = 86400000
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const REPEAT_OPTIONS = [
  ['none', 'Does not repeat'], ['daily', 'Daily'], ['weekly', 'Weekly'],
  ['monthly', 'Monthly'], ['yearly', 'Yearly'],
]
export const repeatLabel = (value) => REPEAT_OPTIONS.find(([key]) => key === value)?.[1] || value
export const dateKey = (year, month, day) =>
  `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
export const todayKey = () => {
  const now = new Date()
  return dateKey(now.getFullYear(), now.getMonth(), now.getDate())
}
const asDate = (key) => new Date(`${key}T00:00:00Z`)
export const daysBetween = (start, end) => Math.round((asDate(end) - asDate(start)) / DAY)
export const addDays = (key, count) => new Date(asDate(key).getTime() + count * DAY).toISOString().slice(0, 10)
export const monthLastDay = (year, month) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
export const dateLabel = (key, options = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  asDate(key).toLocaleDateString('en-SG', { ...options, timeZone: 'UTC' })
export const money = (value) => new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(Number(value))
export const dueLabel = (date, today) => {
  const days = daysBetween(today, date)
  if (days < 0) return 'Due date passed'
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return `In ${days} days`
}
export const validDate = (key) => /^\d{4}-\d{2}-\d{2}$/.test(key || '') &&
  !Number.isNaN(asDate(key).getTime()) && asDate(key).toISOString().slice(0, 10) === key
export const occursOn = (reminder, key) => {
  const anchor = reminder.due_date
  if (!validDate(anchor) || key < anchor) return false
  const [y, m, d] = key.split('-').map(Number)
  const [, am, ad] = anchor.split('-').map(Number)
  const anchorDay = reminder.anchor_day ?? ad
  switch (reminder.repeat) {
    case 'daily': return true
    case 'weekly': return daysBetween(anchor, key) % 7 === 0
    case 'monthly': return d === Math.min(anchorDay, monthLastDay(y, m - 1))
    case 'yearly': return m === am && d === Math.min(anchorDay, monthLastDay(y, m - 1))
    default: return key === anchor
  }
}
const event = (reminder, date) => ({ reminder, date, key: `${reminder.id}:${date}` })
export const sortEvents = (events) => events.sort((a, b) =>
  a.date.localeCompare(b.date) || a.reminder.name.localeCompare(b.reminder.name))
export function occurrencesBetween(reminders, start, end) {
  const events = []
  for (let key = start; key <= end; key = addDays(key, 1)) {
    for (const reminder of reminders) {
      if (occursOn(reminder, key)) events.push(event(reminder, key))
    }
  }
  return sortEvents(events)
}
export const monthOccurrences = (reminders, year, month) =>
  occurrencesBetween(reminders, dateKey(year, month, 1), dateKey(year, month, monthLastDay(year, month)))
export function nextOccurrences(reminders, fromDate) {
  const events = []
  for (const reminder of reminders) {
    if (!validDate(reminder.due_date)) continue
    const start = reminder.due_date > fromDate ? reminder.due_date : fromDate
    // Daily, weekly, monthly and yearly schedules have at least one occurrence
    // within 366 days of a date on or after their original start.
    const limit = addDays(start, 366)
    for (let key = start; key <= limit; key = addDays(key, 1)) {
      if (occursOn(reminder, key)) { events.push(event(reminder, key)); break }
      if (reminder.repeat === 'none') break
    }
  }
  return sortEvents(events)
}
