import React, { useEffect, useState } from 'react'
import './admin.css'

export default function AdminDashboard() {
  const [token, setToken] = useState(() => sessionStorage.getItem('clinic_admin_token') || '')
  const [password, setPassword] = useState('')
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => { if (token) fetchBookings(token) }, [token])

  async function login(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Sign-in failed')
      sessionStorage.setItem('clinic_admin_token', data.token)
      setToken(data.token)
      setPassword('')
    } catch (loginError) {
      setError(loginError.message)
    } finally {
      setLoading(false)
    }
  }

  async function fetchBookings(activeToken = token) {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/bookings', { headers: { Authorization: `Bearer ${activeToken}` } })
      if (response.status === 401) {
        sessionStorage.removeItem('clinic_admin_token')
        setToken('')
        throw new Error('Your session expired. Please sign in again.')
      }
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not load enquiries')
      setBookings(data.bookings || [])
    } catch (fetchError) {
      setError(fetchError.message)
    } finally {
      setLoading(false)
    }
  }

  function logout() {
    sessionStorage.removeItem('clinic_admin_token')
    setToken('')
    setBookings([])
  }

  if (!token) {
    return (
      <div className="admin-login">
        <span className="admin-lock">H</span>
        <span className="kicker">STAFF ACCESS</span>
        <h2>Clinic dashboard</h2>
        <p>Sign in to view appointment requests. Demo password: <code>demo-access</code></p>
        <form onSubmit={login}>
          <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoFocus /></label>
          {error && <div className="form-error">{error}</div>}
          <button disabled={loading}>{loading ? 'Signing in…' : 'Sign in securely'}</button>
        </form>
      </div>
    )
  }

  const filtered = bookings.filter((booking) =>
    !query || `${booking.fullName} ${booking.phone} ${booking.email} ${booking.clinic}`.toLowerCase().includes(query.toLowerCase())
  )

  return (
    <div className="admin-wrap">
      <div className="admin-header">
        <div><span className="kicker">STAFF PORTAL</span><h2>Appointment requests</h2><p>{bookings.length} total enquiries</p></div>
        <div className="admin-actions">
          <input placeholder="Search enquiries" value={query} onChange={(event) => setQuery(event.target.value)} />
          <button onClick={() => fetchBookings()}>Refresh</button>
          <button className="logout-button" onClick={logout}>Sign out</button>
        </div>
      </div>
      {error && <div className="form-error">{error}</div>}
      <div className="admin-table-wrap">
        {loading && <div className="admin-empty">Loading enquiries…</div>}
        {!loading && filtered.length === 0 && <div className="admin-empty">No appointment requests found.</div>}
        {!loading && filtered.length > 0 && (
          <table className="admin-table">
            <thead><tr><th>Patient</th><th>Contact</th><th>Clinic</th><th>Preferred date</th><th>Status</th></tr></thead>
            <tbody>
              {filtered.map((booking) => (
                <tr key={booking.id}>
                  <td><strong>{booking.fullName}</strong><small>{new Date(booking.createdAt).toLocaleString()}</small></td>
                  <td>{booking.phone}<small>{booking.email}</small></td>
                  <td>{booking.clinic}</td>
                  <td>{booking.preferredDate}</td>
                  <td><span className="status-pill">{booking.status || 'New'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
