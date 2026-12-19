import { useEffect, useState } from 'react'
import { createScheduledPayment, deleteScheduledPayment, listCategories, listScheduledPayments, toReminder, updateScheduledPayment } from './reminderApi'

export function useReminderRecords() {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (busy) return
    let controller
    async function load() {
      controller?.abort()
      const current = new AbortController()
      controller = current
      try {
        const data = await listScheduledPayments(current.signal)
        if (!current.signal.aborted) { setRecords(data); setError('') }
      } catch (err) {
        if (!current.signal.aborted) setError(err.message || 'Unable to load scheduled payments.')
      } finally {
        if (!current.signal.aborted) setLoading(false)
      }
    }
    load()
    const timer = window.setInterval(load, 60000)
    window.addEventListener('focus', load)
    return () => {
      controller?.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', load)
    }
  }, [busy])

  async function create(fields) {
    setBusy(true)
    try {
      const row = await createScheduledPayment(fields)
      setRecords(previous => [...previous.filter(r => r.id !== row.id), toReminder(row)])
    } finally { setBusy(false) }
  }
  async function update(id, fields, original) {
    setBusy(true)
    try {
      const row = await updateScheduledPayment(id, fields, original)
      setRecords(previous => previous.map(r => r.id === id ? toReminder(row) : r))
    } finally { setBusy(false) }
  }
  async function remove(id) {
    setBusy(true)
    try {
      await deleteScheduledPayment(id)
      setRecords(previous => previous.filter(r => r.id !== id))
    } finally { setBusy(false) }
  }
  return { records, loading, error, create, update, remove }
}
export function useReminderCategories() {
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const data = await listCategories(controller.signal)
        if (!Array.isArray(data)) throw new Error('Unexpected category response.')
        if (!controller.signal.aborted) {
          setCategories(data.filter(c => String(c.id) !== '1' && String(c.name).toLowerCase() !== 'salary'))
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message)
      } finally { if (!controller.signal.aborted) setLoading(false) }
    }
    load()
    return () => controller.abort()
  }, [])
  return { categories, loading, error }
}
