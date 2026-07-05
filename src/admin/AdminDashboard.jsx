import React, { useEffect, useState } from 'react'
import './admin.css'

export default function AdminDashboard() {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState('')
  const [clinicFilter, setClinicFilter] = useState('')

  useEffect(() => { fetchBookings() }, [])

  async function fetchBookings() {
    setLoading(true)
    try {
      const res = await fetch('/api/bookings')
      const d = await res.json()
      if (res.ok && d.bookings) setBookings(d.bookings.reverse())
    } catch (e) {
      console.error(e)
    } finally { setLoading(false) }
  }

  const clinics = Array.from(new Set(bookings.map(b => b.clinic))).filter(Boolean)

  const filtered = bookings.filter(b => {
    if (clinicFilter && b.clinic !== clinicFilter) return false
    if (!query) return true
    const q = query.toLowerCase()
    return (b.fullName || '').toLowerCase().includes(q)
      || (b.email || '').toLowerCase().includes(q)
      || (b.phone || '').toLowerCase().includes(q)
      || (b.clinic || '').toLowerCase().includes(q)
  })

  return (
    <div className="admin-wrap">
      <div className="admin-header">
        <h2>Booking Enquiries</h2>
        <div className="admin-controls">
          <input placeholder="Search name, phone, email or clinic" value={query} onChange={e=>setQuery(e.target.value)} />
          <select value={clinicFilter} onChange={e=>setClinicFilter(e.target.value)}>
            <option value="">All clinics</option>
            {clinics.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <button onClick={fetchBookings}>Refresh</button>
        </div>
      </div>

      <div className="admin-table-wrap">
        {loading && <div className="admin-loading">Loading…</div>}
        {!loading && filtered.length === 0 && <div className="admin-empty">No bookings found</div>}
        {!loading && filtered.length > 0 && (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Patient Name</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Clinic</th>
                <th>Preferred Date</th>
                <th>Submitted</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b, i) => (
                <tr key={i}>
                  <td>{b.fullName}</td>
                  <td>{b.phone}</td>
                  <td>{b.email}</td>
                  <td>{b.clinic}</td>
                  <td>{b.preferredDate}</td>
                  <td>{new Date(b.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
