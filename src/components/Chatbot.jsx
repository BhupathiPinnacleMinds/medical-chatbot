import React, { useState, useEffect, useRef } from 'react'
import locations from '../locations'
import avatar from '../assets/chat-avatar.svg'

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

  async function sendMessage(text) {
    if (!text.trim()) return
    const userMsg = { from: 'user', text, time: new Date().toISOString() }
    setMessages((m) => [...m, userMsg])
    setInput('')
    setTyping(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text })
      })
      const data = await res.json()
      const reply = data?.reply || data?.error || "Sorry, I couldn't reach the assistant."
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
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.from}`}>
                {m.from === 'bot' && <img src={avatar} alt="bot" className="msg-avatar" />}
                <div className="msg-text">
                  {m.text.split('\n').map((line, idx) => <div key={idx}>{line}</div>)}
                  <div className="msg-time">{new Date(m.time).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</div>
                </div>
              </div>
            ))}

            {typing && (
              <div className="msg bot">
                <img src={avatar} alt="bot" className="msg-avatar" />
                <div className="msg-text typing">
                  <span></span><span></span><span></span>
                </div>
              </div>
            )}
          </div>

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
