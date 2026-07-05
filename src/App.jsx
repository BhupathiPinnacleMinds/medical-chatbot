import React, { useState, useEffect } from 'react'
import locations from './locations'
import Logo from './assets/q1-logo.svg'
import './styles.css'
import AdminDashboard from './admin/AdminDashboard'

export default function App() {
  const [showAdmin, setShowAdmin] = useState(false)
  const [search, setSearch] = useState('')
  const itemRefs = React.useRef({})

  // scroll to a clinic matching `q` (name or address). If q is empty, scroll to top of locations.
  function selectClinic(q) {
    const query = String(q || '').trim().toLowerCase()
    const nodes = itemRefs.current || {}
    let match = null
    if (!query) {
      // pick first
      match = Object.keys(nodes)[0]
    } else {
      for (const key of Object.keys(nodes)) {
        const el = nodes[key]
        if (!el) continue
        const name = (el.dataset.name || '').toLowerCase()
        const addr = (el.dataset.address || '').toLowerCase()
        if (name.includes(query) || addr.includes(query)) { match = key; break }
      }
    }
    if (match && nodes[match]) {
      const el = nodes[match]
      try {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        el.classList.add('highlight')
        el.setAttribute('tabindex', '-1')
        el.focus()
        setTimeout(() => { el.classList.remove('highlight') }, 2600)
      } catch (e) {
        console.error('selectClinic failed', e)
      }
    } else if (!query) {
      // fallback: scroll to locations section
      const sec = document.getElementById('locations')
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  // make globally callable for other components (chatbot)
  useEffect(() => { window.selectClinic = selectClinic; return () => { try { delete window.selectClinic } catch (e) {} } }, [])
  return (
    <div className="app">
      <header className="site-header">
        <div className="site-brand">
          <img src={Logo} alt="Q1 Medical" className="site-logo" />
          <div>
            <h1>Q1 Medical</h1>
            <div className="site-sub">Where family care meets convenience</div>
          </div>
        </div>
        <nav className="site-nav">
          <a href="#locations">Locations</a>
          <a href="#services">Services</a>
          <a href="#contact">Contact</a>
          <a href="#admin" onClick={(e)=>{e.preventDefault(); setShowAdmin(true)}}>Admin</a>
        </nav>
      </header>

      <main className="home">
        <section className="hero">
          <div className="hero-left">
            <h2>Your local GP clinics across Victoria</h2>
            <p className="hero-lead">Same-day appointments, in-person or telehealth. Trusted clinicians and friendly care close to you.</p>
            <p className="hero-actions"><a className="btn" href="#locations">View Locations</a> <a className="btn ghost" href="#services">Our Services</a></p>
          </div>
          <div className="hero-right">
            <div className="map-card">
              <div style={{textAlign:'center'}}>
                <strong>Q1 Medical — Melbourne Network</strong>
                <div style={{fontSize:13,color:'#6b7280',marginTop:6}}>Same-day appointments across multiple clinics</div>
              </div>
            </div>
          </div>
        </section>

        <section id="services" className="services">
          <h3>Common Care Areas</h3>
          <div className="services-grid">
            <div className="svc"><div className="svc-icon">🩺</div><div className="svc-content">General Health</div></div>
            <div className="svc"><div className="svc-icon">💬</div><div className="svc-content">Mental Health</div></div>
            <div className="svc"><div className="svc-icon">🚻</div><div className="svc-content">Women's & Men's Health</div></div>
            <div className="svc"><div className="svc-icon">💉</div><div className="svc-content">Vaccinations</div></div>
            <div className="svc"><div className="svc-icon">📋</div><div className="svc-content">Chronic Care</div></div>
            <div className="svc"><div className="svc-icon">🔒</div><div className="svc-content">Sexual Health</div></div>
          </div>
        </section>

        <section id="locations" className="locations-panel">
          <h3>Locations</h3>
          <div style={{display:'flex',gap:8,alignItems:'center',marginBottom:10}}>
            <input placeholder="Search clinics by name or suburb" value={search} onChange={e=>setSearch(e.target.value)} style={{flex:1,padding:10,borderRadius:10,border:'1px solid rgba(11,35,70,0.06)'}} />
            <button className="btn" onClick={() => selectClinic(search)}>Find</button>
          </div>
          <ul className="locations">
            {locations.map((l) => (
              <li
                key={l.name}
                className="location-item"
                ref={el => { if (el) itemRefs.current[l.name] = el }}
                data-name={l.name}
                data-address={l.address}
                onClick={(e)=>{ const el = itemRefs.current[l.name]; if (el) { el.classList.add('highlight'); setTimeout(()=>el.classList.remove('highlight'),2600); el.focus() } }}
              >
                <div className="location-head">
                  <strong>{l.name}</strong>
                  <a className="book-link" href={l.booking} target="_blank" rel="noreferrer">Book</a>
                </div>
                <div className="location-address">{l.address}</div>
                <div className="location-phone">{l.phone}</div>
                <div className="location-hours">{l.hours}</div>
              </li>
            ))}
          </ul>
        </section>
        {showAdmin && (
          <section id="admin" style={{marginTop:18}}>
            <AdminDashboard />
          </section>
        )}
      </main>
    </div>
  )
}
