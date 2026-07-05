import React, { useEffect, useRef, useState } from 'react'
import locations from '../locations'
import clinic from '../clinicConfig'
import BookingFlow from './BookingFlow'

const welcomeMessage = {
  from: 'bot',
  text: `Hi, I’m ${clinic.shortName}’s virtual receptionist. I can help with appointments, locations, opening hours and services.`,
  time: new Date().toISOString()
}

export default function Chatbot() {
  const [messages, setMessages] = useState([welcomeMessage])
  const [input, setInput] = useState('')
  const [open, setOpen] = useState(false)
  const [bookingMode, setBookingMode] = useState(false)
  const [typing, setTyping] = useState(false)
  const [backendFallback, setBackendFallback] = useState(false)
  const [consent, setConsent] = useState(() => localStorage.getItem('clinic_chat_consent') === '1')
  const [sessionId, setSessionId] = useState(() => sessionStorage.getItem('clinic_chat_session') || '')
  const boxRef = useRef(null)

  useEffect(() => {
    boxRef.current?.scrollTo({ top: boxRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, open, bookingMode])

  useEffect(() => {
    checkStatus()
    const openChat = (event) => {
      setOpen(true)
      if (event.detail?.booking) setBookingMode(true)
    }
    window.addEventListener('open-clinic-chat', openChat)
    return () => window.removeEventListener('open-clinic-chat', openChat)
  }, [])

  async function checkStatus() {
    try {
      const response = await fetch('/api/status')
      const data = await response.json()
      setBackendFallback(Boolean(data.fallback))
    } catch {
      setBackendFallback(true)
    }
  }

  function addBotMessage(text) {
    setMessages((current) => [...current, { from: 'bot', text, time: new Date().toISOString() }])
  }

  async function sendMessage(text) {
    const cleanText = text.trim()
    if (!cleanText || typing) return
    setMessages((current) => [...current, { from: 'user', text: cleanText, time: new Date().toISOString() }])
    setInput('')

    if (/\b(book|appointment|schedule|see a doctor)\b/i.test(cleanText)) {
      setBookingMode(true)
      addBotMessage('Of course — I’ll help you send an appointment request. Please don’t include medical details.')
      return
    }

    setTyping(true)
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: cleanText, sessionId })
      })
      const data = await response.json()
      if (data.sessionId) {
        sessionStorage.setItem('clinic_chat_session', data.sessionId)
        setSessionId(data.sessionId)
      }
      setBackendFallback(Boolean(data.fallback))
      addBotMessage(data.reply || 'Sorry, I could not answer that. Please call the clinic.')
    } catch {
      addBotMessage(`I can’t connect right now. Please call us on ${clinic.phone}. If this is an emergency, call 000.`)
    } finally {
      setTyping(false)
    }
  }

  return (
    <div className={`chatbot-floating ${open ? 'open' : ''}`} id="chat" aria-live="polite">
      {!open && (
        <button className="chat-toggle" onClick={() => setOpen(true)} aria-label="Open clinic assistant">
          <span className="chat-bubble-icon">✦</span>
          <span><strong>Need help?</strong><small>Chat with us</small></span>
        </button>
      )}

      {open && (
        <div className="chat-panel" role="dialog" aria-label="Clinic virtual receptionist">
          <header className="chat-top">
            <div className="chat-identity">
              <span className="chat-logo">H</span>
              <div><strong>{clinic.shortName}</strong><small><i className={backendFallback ? 'offline' : ''} /> Virtual receptionist</small></div>
            </div>
            <button className="chat-close" onClick={() => setOpen(false)} aria-label="Close chat">×</button>
          </header>

          <div className="chat-safety">For emergencies, call <strong>000</strong>. This chat does not provide medical advice.</div>

          <div className="chat-box" ref={boxRef}>
            {messages.map((message, index) => (
              <div className={`msg ${message.from}`} key={`${message.time}-${index}`}>
                <div className="msg-text">
                  {message.text.split('\n').map((line, lineIndex) => <div key={lineIndex}>{line}</div>)}
                  <time>{new Date(message.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                </div>
              </div>
            ))}

            {messages.length === 1 && (
              <div className="chat-quick-actions">
                <button onClick={() => setBookingMode(true)}>Book appointment</button>
                <button onClick={() => { window.selectClinic?.(''); sendMessage('Where are your clinics?') }}>Find a clinic</button>
                <button onClick={() => sendMessage('What are your opening hours?')}>Opening hours</button>
                <button onClick={() => sendMessage('What services do you offer?')}>Services</button>
              </div>
            )}

            {typing && <div className="msg bot"><div className="typing-dots"><span /><span /><span /></div></div>}
          </div>

          {bookingMode ? (
            <BookingFlow
              locations={locations}
              onComplete={(enquiry) => {
                setBookingMode(false)
                addBotMessage(`Thanks, ${enquiry.fullName.split(' ')[0]}. Your request for ${enquiry.clinic} has been received. The clinic will contact you to confirm a time.`)
              }}
              onCancel={() => setBookingMode(false)}
            />
          ) : (
            <form className="chat-form" onSubmit={(event) => { event.preventDefault(); sendMessage(input) }}>
              <input value={input} onChange={(event) => setInput(event.target.value)}
                placeholder="Ask about bookings, hours or services…" aria-label="Message" maxLength="500" />
              <button type="submit" aria-label="Send message">→</button>
            </form>
          )}

          <div className="chat-privacy">Please don’t share symptoms, Medicare details or other sensitive health information.</div>
        </div>
      )}

      {open && !consent && (
        <div className="chat-consent">
          <div className="chat-consent-card">
            <span className="consent-icon">✓</span>
            <h3>Before we get started</h3>
            <p>This assistant helps with clinic information and appointment requests. It cannot diagnose conditions or give medical advice.</p>
            <p>Do not enter symptoms or sensitive health information. For emergencies, call 000.</p>
            <div className="chat-consent-actions">
              <button className="secondary-button" onClick={() => setOpen(false)}>Not now</button>
              <button onClick={() => { localStorage.setItem('clinic_chat_consent', '1'); setConsent(true) }}>Continue</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
