import React from 'react'
import locations from './locations'
import Logo from './assets/q1-logo.svg'
import './styles.css'

export default function App() {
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
          <ul className="locations">
            {locations.map((l) => (
              <li key={l.name} className="location-item">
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
      </main>
    </div>
  )
}
