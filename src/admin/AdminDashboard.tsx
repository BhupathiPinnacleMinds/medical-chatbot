import React, { useEffect, useMemo, useState } from 'react'
import './admin.css'
import AnalyticsDashboard from './AnalyticsDashboard'

type Booking = {
  id: string
  clinic: string
  fullName: string
  phone: string
  email: string
  preferredDate: string
  createdAt: string
  status?: string
}

const STATUS_OPTIONS = ['New', 'Contacted', 'Booked', 'Closed']

export default function AdminDashboard(): JSX.Element {
  const [view, setView] = useState<'bookings'|'analytics'>('bookings')
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState('')
  const [clinicFilter, setClinicFilter] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [sortBy, setSortBy] = useState<'createdAt'|'preferredDate'|'fullName'|'clinic'>('createdAt')
  const [sortDir, setSortDir] = useState<'desc'|'asc'>('desc')

  useEffect(() => { fetchBookings() }, [])

  async function fetchBookings() {
    setLoading(true)
    try {
      const res = await fetch('/api/bookings')
      const d = await res.json()
      if (res.ok && d.bookings) setBookings(d.bookings || [])
    } catch (e) {
      console.error(e)
    } finally { setLoading(false) }
  }

  const clinics = useMemo(() => Array.from(new Set(bookings.map(b => b.clinic))).filter(Boolean), [bookings])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return bookings.filter(b => {
      if (clinicFilter && b.clinic !== clinicFilter) return false
      if (startDate && new Date(b.createdAt) < new Date(startDate)) return false
      if (endDate && new Date(b.createdAt) > new Date(endDate + 'T23:59:59')) return false
      if (!q) return true
      return (b.fullName || '').toLowerCase().includes(q)
        || (b.email || '').toLowerCase().includes(q)
        || (b.phone || '').toLowerCase().includes(q)
    }).sort((a,b) => {
      const dir = sortDir === 'asc' ? 1 : -1
      if (sortBy === 'createdAt') return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * dir
      if (sortBy === 'preferredDate') return (new Date(a.preferredDate).getTime() - new Date(b.preferredDate).getTime()) * dir
      if (sortBy === 'fullName') return a.fullName.localeCompare(b.fullName) * dir
      if (sortBy === 'clinic') return (a.clinic || '').localeCompare(b.clinic || '') * dir
      return 0
    })
  }, [bookings, query, clinicFilter, startDate, endDate, sortBy, sortDir])

  // Summary cards
  const summary = useMemo(() => {
    const now = new Date()
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const startOfWeek = new Date(startOfToday)
    startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay())
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

    const total = bookings.length
    const today = bookings.filter(b => new Date(b.createdAt) >= startOfToday).length
    const week = bookings.filter(b => new Date(b.createdAt) >= startOfWeek).length
    const month = bookings.filter(b => new Date(b.createdAt) >= startOfMonth).length
    return { total, today, week, month }
  }, [bookings])

  function toggleSort(column: typeof sortBy) {
    if (sortBy === column) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortBy(column); setSortDir('asc') }
  }

  function downloadCSV() {
    const headers = ['Patient Name','Phone','Email','Clinic','Preferred Date','Submission Date','Status']
    const rows = filtered.map(b => [b.fullName, b.phone, b.email, b.clinic, b.preferredDate, b.createdAt, b.status || 'New'])
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c||'').replace(/"/g,'""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bookings_${new Date().toISOString().slice(0,10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function updateStatus(id: string, status: string) {
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(id)}/status`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ status }) })
      const d = await res.json()
      if (res.ok && d.booking) {
        setBookings(prev => prev.map(p => p.id === id ? d.booking : p))
      }
    } catch (e) { console.error(e) }
  }

  return (
    <div className="admin-wrap">
      <div className="admin-header">
        <div>
          <div style={{display:'flex',alignItems:'center',gap:12}}>
            <h2 style={{margin:0}}>Admin</h2>
            <div style={{display:'flex',gap:8}}>
              <button className={view==='bookings'?'active-tab':''} onClick={()=>setView('bookings')}>Bookings</button>
              <button className={view==='analytics'?'active-tab':''} onClick={()=>setView('analytics')}>Analytics</button>
            </div>
          </div>
          {view === 'bookings' && (
            <div className="admin-cards">
              <div className="card">
                <div className="card-title">Total Enquiries</div>
                <div className="card-value">{summary.total}</div>
              </div>
              <div className="card">
                <div className="card-title">Today</div>
                <div className="card-value">{summary.today}</div>
              </div>
              <div className="card">
                <div className="card-title">This Week</div>
                <div className="card-value">{summary.week}</div>
              </div>
              <div className="card">
                <div className="card-title">This Month</div>
                <div className="card-value">{summary.month}</div>
              </div>
            </div>
          )}
        </div>

        {view === 'bookings' && (
          <div className="admin-controls">
            <input placeholder="Search name, phone or email" value={query} onChange={e=>setQuery(e.target.value)} />
            <select value={clinicFilter} onChange={e=>setClinicFilter(e.target.value)}>
              <option value="">All clinics</option>
              {clinics.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} />
            <input type="date" value={endDate} onChange={e=>setEndDate(e.target.value)} />
            <button onClick={fetchBookings}>Refresh</button>
            <button onClick={downloadCSV}>Export CSV</button>
          </div>
        )}
      </div>

      {view === 'bookings' ? (
        <div className="admin-table-wrap">
          {loading && <div className="admin-loading">Loading…</div>}
          {!loading && filtered.length === 0 && <div className="admin-empty">No bookings found</div>}
          {!loading && filtered.length > 0 && (
            <table className="admin-table">
              <thead>
                <tr>
                  <th onClick={() => toggleSort('fullName')} className="sortable">Patient Name {sortBy==='fullName'? (sortDir==='asc'? '▲':'▼') : ''}</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th onClick={() => toggleSort('clinic')} className="sortable">Clinic {sortBy==='clinic'? (sortDir==='asc'? '▲':'▼') : ''}</th>
                  <th onClick={() => toggleSort('preferredDate')} className="sortable">Preferred Date {sortBy==='preferredDate'? (sortDir==='asc'? '▲':'▼') : ''}</th>
                  <th onClick={() => toggleSort('createdAt')} className="sortable">Submitted {sortBy==='createdAt'? (sortDir==='asc'? '▲':'▼') : ''}</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr key={b.id}>
                    <td>{b.fullName}</td>
                    <td>{b.phone}</td>
                    <td>{b.email}</td>
                    <td>{b.clinic}</td>
                    <td>{b.preferredDate}</td>
                    <td>{new Date(b.createdAt).toLocaleString()}</td>
                    <td>
                      <select value={b.status||'New'} onChange={e=>updateStatus(b.id, e.target.value)}>
                        {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <AnalyticsDashboard />
      )}
    </div>
  )
}
