import React, { useState, useEffect, useRef } from 'react'
import locations from '../locations'
import avatar from '../assets/chat-avatar.svg'
import BookingFlow from './BookingFlow'

export default function Chatbot() {
  const [messages, setMessages] = useState([
    { from: 'bot', text: 'Hi! I can help you find nearby Q1 Medical locations or answer basic questions.', time: new Date().toISOString() }
  ])
  const [input, setInput] = useState('')
  const boxRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [backendFallback, setBackendFallback] = useState(false)
  const [typing, setTyping] = useState(false)
  const [unread, setUnread] = useState(0)
  const [bookingMode, setBookingMode] = useState(false)
  

  useEffect(() => {
    boxRef.current?.scrollTo({ top: boxRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, open])

  useEffect(() => {
    // noop: status checks run via separate effect
  }, [])

  // Reusable status check used on mount and when widget opens
  async function checkStatus() {
    try {
      const r = await fetch('/api/status')
      const d = await r.json()
      setBackendFallback(!!d.fallback)
    } catch (e) {
      setBackendFallback(true)
    }
  }

  useEffect(() => {
    checkStatus()
  }, [])

  useEffect(() => {
    if (open) checkStatus()
  }, [open])

  const [consent, setConsent] = useState(() => localStorage.getItem('q1_consent') === '1')
  const [sessionId, setSessionId] = useState(() => localStorage.getItem('q1_session') || '')

  async function sendMessage(text) {
    if (!text.trim()) return
    const userMsg = { from: 'user', text, time: new Date().toISOString() }
    setMessages((m) => [...m, userMsg])
    setInput('')
    setTyping(true)

    // Detect booking intent keywords
    const bookingKeywords = [/\bbook\b/i, /appointment/i, /see a doctor/i, /schedule/i, /need an appointment/i]
    if (bookingKeywords.some(rx => rx.test(text))) {
      setBookingMode(true)
      setTyping(false)
      setMessages((m) => [...m, { from: 'bot', text: "Okay — I can help you book an appointment. Let's get started.", time: new Date().toISOString() }])
      return
    }

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, sessionId })
      })
      const data = await res.json()
      const reply = data?.reply || data?.error || "Sorry, I couldn't reach the assistant."
      // persist sessionId returned by server for consistent analytics
      if (data && data.sessionId) {
        try { localStorage.setItem('q1_session', data.sessionId); setSessionId(data.sessionId) } catch (e) {}
      }
      setMessages((m) => [...m, { from: 'bot', text: reply, time: new Date().toISOString() }])
      if (!open) setUnread((u) => u + 1)
    } catch (err) {
      setMessages((m) => [...m, { from: 'bot', text: "Network error — please try again later.", time: new Date().toISOString() }])
      if (!open) setUnread((u) => u + 1)
    } finally {
      setTyping(false)
    }
  }

  function handleMockResponse(text) {
    const t = text.toLowerCase()
    if (t.includes('location') || t.includes('near') || t.includes('where')) {
      const reply = `We have ${locations.length} Q1 Medical locations in Victoria. Example: ${locations[0].name} — ${locations[0].address}`
      setMessages((m) => [...m, { from: 'bot', text: reply }])
      return
    }
    if (t.includes('hours') || t.includes('open')) {
      const reply = locations.map((l) => `${l.name}: ${l.hours}`).join('\n')
      setMessages((m) => [...m, { from: 'bot', text: reply }])
      return
    }
    if (t.includes('hello') || t.includes('hi')) {
      setMessages((m) => [...m, { from: 'bot', text: 'Hello! How can I assist you today?' }])
      return
    }
    setMessages((m) => [...m, { from: 'bot', text: "Thanks — I've logged your question. A representative will follow up." }])
  }

  function onSubmit(e) {
    e.preventDefault()
    sendMessage(input)
  }

  return (
    <div className={`chatbot-floating ${open ? 'open' : ''}`} aria-live="polite">
      {!open && (
        <button className="chat-toggle" onClick={() => { setOpen(true); setUnread(0) }} aria-label="Open chat">
          <img src={avatar} alt="chat" className="chat-avatar" />
          <div className="chat-label">Chat</div>
          {unread > 0 && <div className="chat-unread">{unread}</div>}
        </button>
      )}

      {open && (
        <div className="chat-panel">
          <div className="chat-top">
            <div className="chat-top-left">
              <img src={avatar} alt="Q1" className="chat-avatar-sm" />
              <div>
                <div className="chat-title">Q1 Medical</div>
                <div className="chat-sub">How can we help? Ask about locations, hours, bookings.</div>
                {backendFallback && <div className="chat-fallback">Assistant offline — using local fallback</div>}
              </div>
            </div>
            <div style={{display:'flex',alignItems:'center',gap:8}}>
              <div className={`status-dot ${backendFallback ? 'offline' : 'online'}`} title={backendFallback ? 'Offline (using local fallback)' : 'Connected'}></div>
              <button className="chat-close" onClick={() => setOpen(false)} aria-label="Close chat">✕</button>
            </div>
          </div>

          <div className="chat-box" ref={boxRef}>
            {/* Quick action buttons shown under the welcome message */}
            {messages.length > 0 && messages[0].from === 'bot' && (
              <div className="chat-quick-actions">
                <button onClick={() => { try { window.selectClinic('') } catch(e){}; sendMessage('Find a clinic near me') }} className="quick-btn">Find a Clinic</button>
                <button onClick={() => { setBookingMode(true); setMessages(m => [...m, { from: 'bot', text: "Okay — I can help you book an appointment. Let's get started.", time: new Date().toISOString() }]) }} className="quick-btn">Book Appointment</button>
                <button onClick={() => sendMessage('What services do you offer?')} className="quick-btn">Services</button>
                <button onClick={() => sendMessage('What are your opening hours?')} className="quick-btn">Opening Hours</button>
                <button onClick={() => sendMessage('How can I contact you?')} className="quick-btn">Contact Us</button>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.from}`}>
                {m.from === 'bot' && <img src={avatar} alt="bot" className="msg-avatar" />}
                <div className="msg-text">
                  {m.text.split('\n').map((line, idx) => <div key={idx}>{line}</div>)}
                  <div className="msg-time">{new Date(m.time).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</div>
                </div>
              </div>
            ))}

            {typing && !backendFallback && (
                <div className="msg bot" aria-live="polite">
                  <img src={avatar} alt="bot" className="msg-avatar" />
                  <div className="msg-text typing">
                    <div className="typing-label">Q1 Medical is typing...</div>
                    <div className="typing-dots" aria-hidden="true"><span></span><span></span><span></span></div>
                  </div>
                </div>
            )}
          </div>

          {bookingMode && (
            <div style={{borderTop:'1px solid rgba(15,23,42,0.04)'}}>
              <BookingFlow onComplete={(enq) => {
                setBookingMode(false)
                setMessages(m => [...m, { from: 'bot', text: `Thanks — your booking enquiry for ${enq.clinic} has been sent. We'll be in touch.`, time: new Date().toISOString() }])
              }} onCancel={() => setBookingMode(false)} />
            </div>
          )}

          <form className="chat-form" onSubmit={onSubmit}>
            <input
              placeholder="Type a message, e.g. 'Nearest Melton hours'"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit">Send</button>
          </form>
        </div>
      )}

      {/* Consent / onboarding modal */}
      {open && !consent && (
        <div className="chat-consent">
          <div className="chat-consent-card">
            <h3>Welcome to Q1 Medical chat</h3>
            <p>By using this chat you consent to sending messages to our assistant. Do not share personal health identifiers here.</p>
            <div className="chat-consent-actions">
              <button onClick={() => { localStorage.setItem('q1_consent', '1'); setConsent(true) }}>I Agree</button>
              <button onClick={() => { setOpen(false) }}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* API key UI removed — server auto-loads .env or .openai_key files */}
    </div>
  )
}
