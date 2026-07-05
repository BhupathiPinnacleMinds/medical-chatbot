import express from 'express'
import dotenv from 'dotenv'
import fs from 'fs'
import locations from '../src/locations.js'
import axios from 'axios'
import { randomUUID, timingSafeEqual } from 'crypto'
import * as db from './db.js'

dotenv.config()
if (!process.env.OPENAI_API_KEY) {
  console.warn('WARNING: OPENAI_API_KEY is not set. Server will use a local fallback for chat responses. Create a .env file with OPENAI_API_KEY to enable full assistant responses.')
}
// If a one-line .openai_key file exists in project root, load it automatically
try {
  const keyPath = '.openai_key'
  if (!process.env.OPENAI_API_KEY && fs.existsSync(keyPath)) {
    const k = fs.readFileSync(keyPath, 'utf8').trim()
    if (k) {
      process.env.OPENAI_API_KEY = k
      console.log('Loaded OPENAI_API_KEY from .openai_key')
    }
  }
} catch (e) {
  // ignore
}
const app = express()
const PORT = process.env.PORT || 3001
const adminSessions = new Map()
const ADMIN_SESSION_MS = 8 * 60 * 60 * 1000

app.use(express.json({ limit: '32kb' }))

function safeEqual(left, right) {
  const a = Buffer.from(String(left || ''))
  const b = Buffer.from(String(right || ''))
  return a.length === b.length && timingSafeEqual(a, b)
}

function adminOnly(req, res, next) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  const expiresAt = adminSessions.get(token)
  if (!token || !expiresAt || expiresAt < Date.now()) {
    if (token) adminSessions.delete(token)
    return res.status(401).json({ error: 'Staff authentication required' })
  }
  next()
}

app.post('/api/admin/login', (req, res) => {
  const expectedPassword = process.env.ADMIN_PASSWORD || (process.env.NODE_ENV === 'production' ? '' : 'demo-access')
  if (!expectedPassword) return res.status(503).json({ error: 'Staff access is not configured' })
  if (!safeEqual(req.body?.password, expectedPassword)) {
    return res.status(401).json({ error: 'Incorrect password' })
  }
  const token = randomUUID()
  adminSessions.set(token, Date.now() + ADMIN_SESSION_MS)
  res.json({ token, expiresIn: ADMIN_SESSION_MS / 1000 })
})

// Log all incoming requests for debugging proxy/404 issues
app.use((req, res, next) => {
  const info = `${new Date().toISOString()} ${req.method} ${req.originalUrl}\n`
  try {
    fs.appendFileSync('server/request.log', info)
  } catch (e) {
    // ignore
  }
  console.log('Incoming request:', req.method, req.originalUrl)
  next()
})

// Initialize DB (if available)
try { db.initDB(); console.log('SQLite DB initialized') } catch (e) { console.warn('SQLite init failed', e) }

// Additional non-/api status route for quick checks
app.get('/status', (req, res) => {
  const hasKey = !!process.env.OPENAI_API_KEY
  res.json({ ok: true, fallback: !hasKey })
})

app.get('/debug-routes', adminOnly, (req, res) => {
  try {
    const routes = []
    app._router.stack.forEach((r) => {
      if (r.route && r.route.path) {
        const methods = Object.keys(r.route.methods).join(',')
        routes.push({ path: r.route.path, methods })
      }
    })
    res.json({ routes })
  } catch (e) {
    res.status(500).json({ error: 'failed to list routes', e: String(e) })
  }
})

// NOTE: Admin key endpoint removed for automated/local-file key loading only.

app.get('/api/locations', (req, res) => {
  res.json(locations)
})

app.post('/api/chat', async (req, res) => {
  const { message } = req.body || {}
  if (!message) return res.status(400).json({ error: 'Message required' })
  // Session handling: accept sessionId from body or header, otherwise generate one
  const sessionId = (req.body && req.body.sessionId) || req.headers['x-session-id'] || randomUUID()
  // Conversation logging helpers
  const convoStore = 'server/conversations.json'
  function readConvos() {
    try {
      if (fs.existsSync(convoStore)) return JSON.parse(fs.readFileSync(convoStore, 'utf8') || '[]')
    } catch (e) { /* ignore */ }
    return []
  }
  function writeConvos(arr) {
    try { fs.writeFileSync(convoStore, JSON.stringify(arr, null, 2), 'utf8') } catch (e) { console.error('failed writing convos', e) }
  }
  // Detect intent flags for analytics
  const txt = String(message || '').toLowerCase()
  const bookingKeywords = ['book', 'appointment', 'schedule', 'see a doctor', 'booking']
  const locationKeywords = ['location', 'nearest', 'near', 'where', 'address', 'postcode']
  const serviceKeywords = ['service', 'services', 'treatment', 'physio', 'vaccin', 'vaccine', 'covid', 'gp', 'nurse']
  const isBooking = bookingKeywords.some(k => txt.includes(k))
  const isLocation = locationKeywords.some(k => txt.includes(k))
  const isService = serviceKeywords.some(k => txt.includes(k))
  const eventLabel = isBooking ? 'booking' : isLocation ? 'location' : isService ? 'service' : 'general'

  const emergencyPattern = /\b(chest pain|can'?t breathe|cannot breathe|difficulty breathing|severe bleeding|unconscious|stroke|suicid(?:e|al)|overdose|anaphylaxis)\b/i
  const symptomPattern = /\b(symptom|diagnos|treatment|medicine|medication|dose|rash|fever|headache|pain|sick|unwell|pregnan)\b/i
  if (emergencyPattern.test(message)) {
    return res.json({
      reply: 'This may be an emergency. Call 000 now or go to the nearest emergency department. Do not wait for a reply from this chat.',
      sessionId,
      urgent: true
    })
  }
  if (symptomPattern.test(message)) {
    return res.json({
      reply: "I can’t assess symptoms, diagnose conditions or recommend treatment. I can help you request a GP appointment. If the situation feels urgent or life-threatening, call 000.",
      sessionId
    })
  }
  // Append conversation log (store every user question)
  try {
    try {
      if (db.isReady?.() && db.saveConversation) {
        db.saveConversation({ id: randomUUID(), sessionId, question: eventLabel, timestamp: new Date().toISOString(), booking: !!isBooking, locationSearch: !!isLocation, serviceSearch: !!isService })
      } else {
        const arr = readConvos()
        arr.push({ id: randomUUID(), sessionId, question: eventLabel, timestamp: new Date().toISOString(), booking: !!isBooking, locationSearch: !!isLocation, serviceSearch: !!isService })
        writeConvos(arr)
      }
    } catch (e) {
      console.error('conversation DB save failed, falling back to file', e)
      const arr = readConvos()
      arr.push({ id: randomUUID(), sessionId, question: eventLabel, timestamp: new Date().toISOString(), booking: !!isBooking, locationSearch: !!isLocation, serviceSearch: !!isService })
      writeConvos(arr)
    }
  } catch (e) {
    console.error('failed logging conversation', e)
  }
  const key = process.env.OPENAI_API_KEY
  // If no OpenAI key is configured, provide a safe local fallback reply
  function fallbackReply(text) {
    const t = (text || '').toLowerCase()
    if (t.includes('location') || t.includes('nearest') || t.includes('near') || t.includes('where')) {
      const list = locations.map(l => `${l.name}: ${l.address} (${l.phone})`).join('\n')
      return `Harbour Health locations:\n${list}`
    }
    if (t.includes('hours') || t.includes('open')) {
      const hrs = locations.map(l => `${l.name}: ${l.hours}`).join('\n')
      return `Opening hours:\n${hrs}`
    }
    if (t.includes('book') || t.includes('appointment')) {
      return 'I can help you send an appointment request. Choose “Book appointment” in this chat to get started.'
    }
    return "I can help with clinic locations, opening hours, services and appointment requests. Try asking “Where is the Melton clinic?”"
  }

  if (!key) {
    const reply = fallbackReply(message)
    return res.json({ reply, fallback: true, sessionId })
  }

  try {
    const system = `You are the virtual receptionist for Harbour Health Clinic in Victoria, Australia.
You may answer only administrative questions about clinic locations, opening hours, listed services, contact details and appointment requests.
Never diagnose, interpret symptoms, recommend medicines, give treatment instructions or claim to be a clinician.
If asked for medical advice, say you cannot assess health concerns and offer to help arrange a GP appointment.
If a message suggests immediate danger, tell the user to call Australian emergency services on 000.
Do not ask for symptoms, Medicare numbers, dates of birth or other sensitive health information.
Keep replies warm, clear and under 90 words.

Clinic locations:
${locations.map(l => `${l.name} — ${l.address}; ${l.phone}; ${l.hours}`).join('\n')}`

    const payload = {
      model: process.env.OPENAI_MODEL || 'gpt-5.4-mini',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: message }
      ],
      max_completion_tokens: 350
    }

    const r = await axios.post('https://api.openai.com/v1/chat/completions', payload, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`
      }
    })

    const data = r.data
    const reply = data?.choices?.[0]?.message?.content || 'Sorry, I could not get a response.'
    // return sessionId so frontend can persist and reuse it
    res.json({ reply, sessionId })
  } catch (err) {
    console.error(err)
    try {
      const info = `${new Date().toISOString()} - ${String(err && err.stack ? err.stack : err)}\n`
      fs.appendFileSync('server/error.log', info)
    } catch (e) {
      // ignore logging errors
    }

    // If upstream OpenAI returned a rate-limit (429), surface a clearer response
    const status = err && err.response && err.response.status ? err.response.status : 500
    if (status === 429) {
      // OpenAI rate-limited us. Return a 200 with a local fallback reply
      try {
        const fallback = fallbackReply(message)
        return res.json({ error: 'Upstream rate limit (429)', fallback: true, reply: fallback, sessionId })
      } catch (e) {
        return res.json({ error: 'Upstream rate limit (429)', fallback: true, reply: "Temporary rate limit — please try again shortly.", sessionId })
      }
    }

    res.status(500).json({ error: 'Server error' })
  }
})

// Simple status endpoint to expose whether the server is using the OpenAI key
app.get('/api/status', (req, res) => {
  const hasKey = !!process.env.OPENAI_API_KEY
  res.json({ ok: true, fallback: !hasKey })
})

// Return saved booking enquiries
app.get('/api/bookings', adminOnly, (req, res) => {
  try {
    // support pagination: ?page=1&limit=50
    const page = parseInt(String(req.query.page || '1'), 10) || 1
    const limit = parseInt(String(req.query.limit || '50'), 10) || 50
    const clinic = req.query.clinic
    const search = req.query.search
    if (db.isReady?.() && db.listBookings) {
      const { total, rows } = db.listBookings({ page, limit, clinic, search })
      return res.json({ ok: true, total, bookings: rows })
    }
    // fallback to file
    const storePath = 'server/bookings.json'
    let arr = []
    if (fs.existsSync(storePath)) {
      const raw = fs.readFileSync(storePath, 'utf8')
      try { arr = JSON.parse(raw) } catch (e) { arr = [] }
    }
    res.json({ ok: true, total: arr.length, bookings: arr })
  } catch (e) {
    console.error('failed reading bookings', e)
    res.status(500).json({ ok: false, error: 'failed reading bookings' })
  }
})

// Update booking status
app.post('/api/bookings/:id/status', adminOnly, (req, res) => {
  try {
    const id = req.params.id
    const { status } = req.body || {}
    const allowed = ['New', 'Contacted', 'Booked', 'Closed']
    if (!allowed.includes(status)) return res.status(400).json({ ok: false, error: 'invalid status' })
    if (db.isReady?.() && db.updateBookingStatus) {
      const updated = db.updateBookingStatus(id, status)
      if (!updated) return res.status(404).json({ ok: false, error: 'not found' })
      return res.json({ ok: true, booking: updated })
    }
    const storePath = 'server/bookings.json'
    let arr = []
    if (fs.existsSync(storePath)) {
      const raw = fs.readFileSync(storePath, 'utf8')
      try { arr = JSON.parse(raw) } catch (e) { arr = [] }
    }
    const idx = arr.findIndex(x => x.id === id)
    if (idx === -1) return res.status(404).json({ ok: false, error: 'not found' })

    arr[idx].status = status
    if (!Array.isArray(arr[idx].statusHistory)) arr[idx].statusHistory = []
    arr[idx].statusHistory.push({ status, at: new Date().toISOString() })

    fs.writeFileSync(storePath, JSON.stringify(arr, null, 2), 'utf8')
    res.json({ ok: true, booking: arr[idx] })
  } catch (e) {
    console.error('failed updating status', e)
    res.status(500).json({ ok: false, error: 'server error' })
  }
})

// Booking enquiry endpoint
app.post('/api/booking-enquiry', async (req, res) => {
  try {
    const body = req.body || {}
    const { clinic, fullName, phone, email, preferredDate } = body

    // Basic validation
    const errors = []
    if (!clinic || !locations.some(location => location.suburb === clinic)) errors.push('valid clinic is required')
    if (!fullName || String(fullName).trim().length < 2 || String(fullName).length > 100) errors.push('valid fullName is required')
    if (!phone) errors.push('phone is required')
    if (!email) errors.push('email is required')
    if (!preferredDate) errors.push('preferredDate is required')

    // email format
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (email && (!emailRe.test(String(email).toLowerCase()) || String(email).length > 200)) errors.push('invalid email')

    // Australian phone validation: allow formats like 0412 345 678, +61412345678, (03) 9123 4567
    function validateAusPhone(p) {
      if (!p) return false
      const s = String(p).replace(/[^0-9+]/g, '')
      // mobile: starts with 04 or +614 and then 8 digits
      if (/^(?:0?4|\+?614)\d{8}$/.test(s)) return true
      // landline: area code 02|03|07|08 + 8 digits
      if (/^(?:0?[2378]|\+?61[2378])\d{8}$/.test(s)) return true
      return false
    }

    if (phone && !validateAusPhone(phone)) errors.push('invalid Australian phone')

    if (errors.length) return res.status(400).json({ ok: false, errors })

    const enquiry = {
      id: randomUUID(),
      clinic,
      fullName,
      phone,
      email,
      preferredDate,
      status: 'New',
      createdAt: new Date().toISOString()
    }

    // Persist booking to DB if available, otherwise file
    try {
      if (db.isReady?.() && db.saveBooking) {
        db.saveBooking(enquiry)
      } else {
        const storePath = 'server/bookings.json'
        let arr = []
        if (fs.existsSync(storePath)) {
          const raw = fs.readFileSync(storePath, 'utf8')
          try { arr = JSON.parse(raw) } catch (e) { arr = [] }
        }
        arr.push(enquiry)
        fs.writeFileSync(storePath, JSON.stringify(arr, null, 2), 'utf8')
      }
    } catch (e) {
      console.error('Failed saving booking enquiry', e)
    }

    // Note: SMTP/email notifications intentionally disabled for this proof-of-concept.
    // Bookings are persisted to `server/bookings.json` and can be retrieved via GET /api/bookings.

    res.json({ ok: true, enquiry })
  } catch (e) {
    console.error('booking-enquiry error', e)
    res.status(500).json({ ok: false, error: 'server error' })
  }
})

    // -- Conversations & Analytics --
    // Return raw conversation logs (optionally filter by start/end/sessionId)
    app.get('/api/conversations', adminOnly, (req, res) => {
      try {
        const { start, end, sessionId, limit, page, offset } = req.query || {}
        if (db.isReady?.() && db.listConversations) {
          const l = parseInt(String(limit || '100'), 10) || 100
          const p = parseInt(String(page || '1'), 10) || 1
          const off = parseInt(String(offset || '0'), 10) || (p-1)*l
          const resdb = db.listConversations({ start, end, sessionId, limit: l, offset: off })
          return res.json({ ok: true, total: resdb.total, conversations: resdb.rows })
        }
        const storePath = 'server/conversations.json'
        let arr = []
        if (fs.existsSync(storePath)) {
          const raw = fs.readFileSync(storePath, 'utf8')
          try { arr = JSON.parse(raw) } catch (e) { arr = [] }
        }
        let out = arr
        if (sessionId) out = out.filter(c => c.sessionId === String(sessionId))
        if (start) out = out.filter(c => new Date(c.timestamp) >= new Date(String(start)))
        if (end) out = out.filter(c => new Date(c.timestamp) <= new Date(String(end)))
        if (limit) out = out.slice(-Math.max(1, parseInt(String(limit), 10)))
        res.json({ ok: true, conversations: out })
      } catch (e) {
        console.error('failed reading conversations', e)
        res.status(500).json({ ok: false, error: 'failed reading conversations' })
      }
    })

    // Export conversations as CSV
    app.get('/api/conversations.csv', adminOnly, (req, res) => {
      try {
        let arr = []
        if (db.isReady?.() && db.allConversations) arr = db.allConversations()
        else {
          const storePath = 'server/conversations.json'
          if (fs.existsSync(storePath)) {
            const raw = fs.readFileSync(storePath, 'utf8')
            try { arr = JSON.parse(raw) } catch (e) { arr = [] }
          }
        }
        const headers = ['id','sessionId','question','timestamp','booking','locationSearch','serviceSearch']
        const rows = arr.map(r => headers.map(h => String(r[h] ?? '')).map(c => `"${String(c).replace(/"/g,'""')}"`).join(','))
        const csv = [headers.join(','), ...rows].join('\n')
        res.setHeader('Content-Type', 'text/csv')
        res.setHeader('Content-Disposition', `attachment; filename="conversations_${new Date().toISOString().slice(0,10)}.csv"`)
        res.send(csv)
      } catch (e) {
        console.error('failed exporting csv', e)
        res.status(500).send('error')
      }
    })

    // Analytics summary and top questions
    app.get('/api/analytics', adminOnly, (req, res) => {
      try {
        if (db.isReady?.() && db.analyticsSummary) return res.json({ ok: true, ...db.analyticsSummary() })
        const storePath = 'server/conversations.json'
        let arr = []
        if (fs.existsSync(storePath)) {
          const raw = fs.readFileSync(storePath, 'utf8')
          try { arr = JSON.parse(raw) } catch (e) { arr = [] }
        }
        const totalConversations = arr.length
        const uniqueUsers = Array.from(new Set(arr.map(a => a.sessionId))).length
        const bookingRequests = arr.filter(a => a.booking).length
        const locationSearches = arr.filter(a => a.locationSearch).length
        const serviceSearches = arr.filter(a => a.serviceSearch).length

        const normalize = s => String(s || '').trim().toLowerCase().replace(/[\?\.\!]+$/g, '')
        const counts = {}
        arr.forEach(a => {
          const k = normalize(a.question)
          if (!k) return
          counts[k] = (counts[k] || 0) + 1
        })
        const top = Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,20).map(([q,c]) => ({ question: q, count: c }))

        res.json({ ok: true, totalConversations, uniqueUsers, bookingRequests, locationSearches, serviceSearches, topQuestions: top })
      } catch (e) {
        console.error('failed analytics', e)
        res.status(500).json({ ok: false, error: 'failed analytics' })
      }
    })

    // Chart data endpoints: daily/weekly/monthly counts
    function groupByDay(arr) {
      const map = {}
      arr.forEach(a => {
        const d = new Date(a.timestamp)
        const key = d.toISOString().slice(0,10)
        map[key] = (map[key] || 0) + 1
      })
      return Object.entries(map).map(([k,v]) => ({ date: k, count: v })).sort((a,b)=>a.date.localeCompare(b.date))
    }

    app.get('/api/analytics/daily', adminOnly, (req, res) => {
      try {
        if (db.isReady?.() && db.analyticsDaily) return res.json({ ok: true, data: db.analyticsDaily() })
        const storePath = 'server/conversations.json'
        let arr = []
        if (fs.existsSync(storePath)) {
          const raw = fs.readFileSync(storePath, 'utf8')
          try { arr = JSON.parse(raw) } catch (e) { arr = [] }
        }
        res.json({ ok: true, data: groupByDay(arr) })
      } catch (e) { res.status(500).json({ ok: false }) }
    })

    app.get('/api/analytics/monthly', adminOnly, (req, res) => {
      try {
        if (db.isReady?.() && db.analyticsMonthly) return res.json({ ok: true, data: db.analyticsMonthly() })
        const storePath = 'server/conversations.json'
        let arr = []
        if (fs.existsSync(storePath)) {
          const raw = fs.readFileSync(storePath, 'utf8')
          try { arr = JSON.parse(raw) } catch (e) { arr = [] }
        }
        const map = {}
        arr.forEach(a => {
          const d = new Date(a.timestamp)
          const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`
          map[key] = (map[key] || 0) + 1
        })
        const out = Object.entries(map).map(([k,v])=>({ period:k, count:v })).sort((a,b)=>a.period.localeCompare(b.period))
        res.json({ ok: true, data: out })
      } catch (e) { res.status(500).json({ ok: false }) }
    })

    app.get('/api/analytics/weekly', adminOnly, (req, res) => {
      try {
        if (db.isReady?.() && db.analyticsWeekly) return res.json({ ok: true, data: db.analyticsWeekly() })
        const storePath = 'server/conversations.json'
        let arr = []
        if (fs.existsSync(storePath)) {
          const raw = fs.readFileSync(storePath, 'utf8')
          try { arr = JSON.parse(raw) } catch (e) { arr = [] }
        }
        const map = {}
        arr.forEach(a => {
          const d = new Date(a.timestamp)
          // ISO week start (Monday)
          const day = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
          const dayOfWeek = (day.getUTCDay() + 6) % 7 // 0=Mon..6=Sun
          const monday = new Date(day)
          monday.setUTCDate(day.getUTCDate() - dayOfWeek)
          const key = monday.toISOString().slice(0,10)
          map[key] = (map[key] || 0) + 1
        })
        const out = Object.entries(map).map(([k,v])=>({ weekStart:k, count:v })).sort((a,b)=>a.weekStart.localeCompare(b.weekStart))
        res.json({ ok: true, data: out })
      } catch (e) { res.status(500).json({ ok: false }) }
    })


// Dump registered routes for debugging
if (app && app._router) {
  const routes = []
  app._router.stack.forEach((r) => {
    if (r.route && r.route.path) {
      const methods = Object.keys(r.route.methods).join(',')
      routes.push({ path: r.route.path, methods })
    }
  })
  console.log('Registered routes:', routes)
}

app.listen(PORT, () => console.log(`Server listening on http://localhost:${PORT}`))
