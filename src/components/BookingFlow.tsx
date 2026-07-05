import React, { useState } from 'react'

type Location = { name: string; suburb: string }
type Enquiry = { clinic: string; fullName: string; phone: string; email: string; preferredDate: string }
type Props = {
  locations: Location[]
  onCancel?: () => void
  onComplete?: (enquiry: Enquiry) => void
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const phonePattern = /^(?:\+?61|0)[2378]\d{8}$|^(?:\+?614|04)\d{8}$/

export default function BookingFlow({ locations, onCancel, onComplete }: Props) {
  const [form, setForm] = useState<Enquiry>({
    clinic: locations[0]?.suburb || '',
    fullName: '',
    phone: '',
    email: '',
    preferredDate: ''
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function update(field: keyof Enquiry, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const digits = form.phone.replace(/[\s()-]/g, '')
    if (!form.fullName.trim()) return setError('Please enter your name.')
    if (!phonePattern.test(digits)) return setError('Please enter a valid Australian phone number.')
    if (!emailPattern.test(form.email)) return setError('Please enter a valid email address.')
    if (!form.preferredDate) return setError('Please choose a preferred date.')

    setError('')
    setLoading(true)
    try {
      const response = await fetch('/api/booking-enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.errors?.[0] || 'Could not send your request.')
      onComplete?.(form)
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : 'Could not send your request.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form className="booking-form" onSubmit={submit}>
      <div className="booking-heading">
        <div><strong>Appointment request</strong><small>The clinic will confirm the exact time.</small></div>
        <button type="button" onClick={onCancel} aria-label="Cancel booking">×</button>
      </div>
      {error && <div className="form-error">{error}</div>}
      <div className="booking-fields">
        <label>Clinic
          <select value={form.clinic} onChange={(event) => update('clinic', event.target.value)}>
            {locations.map((location) => <option key={location.name}>{location.suburb}</option>)}
          </select>
        </label>
        <label>Preferred date
          <input type="date" min={new Date().toISOString().slice(0, 10)} value={form.preferredDate}
            onChange={(event) => update('preferredDate', event.target.value)} />
        </label>
        <label className="wide">Full name
          <input autoComplete="name" value={form.fullName} onChange={(event) => update('fullName', event.target.value)} />
        </label>
        <label>Phone
          <input autoComplete="tel" placeholder="0412 345 678" value={form.phone} onChange={(event) => update('phone', event.target.value)} />
        </label>
        <label>Email
          <input type="email" autoComplete="email" value={form.email} onChange={(event) => update('email', event.target.value)} />
        </label>
      </div>
      <button className="booking-submit" type="submit" disabled={loading}>{loading ? 'Sending…' : 'Send appointment request'}</button>
    </form>
  )
}
