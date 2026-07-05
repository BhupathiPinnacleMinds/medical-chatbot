import React, { useEffect, useRef, useState } from 'react'
import locations from './locations'
import clinic from './clinicConfig'
import AdminDashboard from './admin/AdminDashboard'
import './styles.css'

export default function App() {
  const [showAdmin, setShowAdmin] = useState(false)
  const [search, setSearch] = useState('')
  const itemRefs = useRef({})

  function selectClinic(value = '') {
    const query = value.trim().toLowerCase()
    const match = locations.find((location) =>
      !query || `${location.name} ${location.address}`.toLowerCase().includes(query)
    )
    const element = match && itemRefs.current[match.name]
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' })
      element.classList.add('highlight')
      element.focus()
      window.setTimeout(() => element.classList.remove('highlight'), 2200)
    }
  }

  useEffect(() => {
    window.selectClinic = selectClinic
    return () => { delete window.selectClinic }
  }, [])

  function startBooking(event) {
    event?.preventDefault()
    window.dispatchEvent(new CustomEvent('open-clinic-chat', { detail: { booking: true } }))
  }

  return (
    <div className="site-shell">
      <header className="site-header">
        <a className="brand" href="#" aria-label={`${clinic.name} home`}>
          <span className="brand-mark" aria-hidden="true">H</span>
          <span><strong>{clinic.shortName}</strong><small>{clinic.tagline}</small></span>
        </a>
        <nav className="site-nav" aria-label="Main navigation">
          <a href="#services">Services</a>
          <a href="#locations">Locations</a>
          <a href={`tel:${clinic.phone.replace(/\s/g, '')}`}>Call us</a>
          <button className="nav-book" onClick={startBooking}>Book online</button>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span /> Welcoming new patients</div>
            <h1>Care that fits around <em>your life.</em></h1>
            <p>Friendly local GPs, convenient appointments and helpful support across {clinic.region}.</p>
            <div className="hero-actions">
              <button className="primary-button" onClick={startBooking}>Book an appointment <span>→</span></button>
              <a className="text-link" href="#locations">Find your nearest clinic</a>
            </div>
            <div className="trust-row">
              <div><strong>Same-week</strong><span>appointments</span></div>
              <div><strong>3 local</strong><span>clinics</span></div>
              <div><strong>In-person</strong><span>& telehealth</span></div>
            </div>
          </div>

          <div className="hero-card" aria-label="Clinic appointment preview">
            <div className="hero-card-top"><span className="pulse-dot" /> Appointments available</div>
            <div className="calendar-art">
              <div className="calendar-date"><small>JUL</small><strong>08</strong></div>
              <div><strong>Next available</strong><p>Tuesday · Melton clinic</p></div>
            </div>
            <button onClick={startBooking}>Find a time that suits you</button>
            <p className="card-note">Need urgent medical help? Call 000.</p>
          </div>
        </section>

        <section className="assurance-strip" aria-label="Clinic benefits">
          <span>✓ Experienced local doctors</span>
          <span>✓ Simple online enquiries</span>
          <span>✓ Your privacy matters</span>
        </section>

        <section id="services" className="content-section">
          <div className="section-heading">
            <div><span className="kicker">HOW WE CAN HELP</span><h2>Everyday care, close to home</h2></div>
            <p>From routine check-ups to ongoing health support, our team is here to help.</p>
          </div>
          <div className="services-grid">
            {clinic.services.map((service) => (
              <article className="service-card" key={service.name}>
                <span className="service-icon" aria-hidden="true">{service.icon}</span>
                <h3>{service.name}</h3>
                <p>{service.detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="locations" className="content-section locations-section">
          <div className="section-heading">
            <div><span className="kicker">OUR CLINICS</span><h2>Find care near you</h2></div>
            <div className="clinic-search">
              <input aria-label="Search clinics" placeholder="Enter a suburb" value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && selectClinic(search)} />
              <button onClick={() => selectClinic(search)}>Search</button>
            </div>
          </div>
          <div className="locations-grid">
            {locations.map((location, index) => (
              <article className="location-card" key={location.name} tabIndex="-1"
                ref={(element) => { if (element) itemRefs.current[location.name] = element }}>
                <div className="location-number">0{index + 1}</div>
                <div>
                  <span className="open-label">Open today</span>
                  <h3>{location.suburb}</h3>
                  <p>{location.address}</p>
                  <p>{location.hours}</p>
                  <a href={`tel:${location.phone.replace(/\s/g, '')}`}>{location.phone}</a>
                </div>
                <button aria-label={`Book at ${location.suburb}`} onClick={startBooking}>→</button>
              </article>
            ))}
          </div>
        </section>

        {showAdmin && <section id="admin" className="content-section admin-section"><AdminDashboard /></section>}
      </main>

      <footer>
        <div className="brand footer-brand"><span className="brand-mark">H</span><strong>{clinic.name}</strong></div>
        <p>This assistant provides clinic information and booking support only. It does not provide medical advice or diagnosis.</p>
        <button onClick={() => setShowAdmin((visible) => !visible)}>{showAdmin ? 'Close staff portal' : 'Staff portal'}</button>
      </footer>
    </div>
  )
}
