import express from 'express'
import dotenv from 'dotenv'
import fs from 'fs'
import locations from '../src/locations.js'
import axios from 'axios'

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

app.use(express.json())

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

// Additional non-/api status route for quick checks
app.get('/status', (req, res) => {
  const hasKey = !!process.env.OPENAI_API_KEY
  console.log('/status requested — hasKey=', hasKey)
  res.json({ ok: true, fallback: !hasKey, hasKey })
})

app.get('/debug-routes', (req, res) => {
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
  const key = process.env.OPENAI_API_KEY
  // If no OpenAI key is configured, provide a safe local fallback reply
  function fallbackReply(text) {
    const t = (text || '').toLowerCase()
    if (t.includes('location') || t.includes('nearest') || t.includes('near') || t.includes('where')) {
      const list = locations.map(l => `${l.name}: ${l.address} (${l.phone})`).join('\n')
      return `Q1 Medical locations:\n${list}`
    }
    if (t.includes('hours') || t.includes('open')) {
      const hrs = locations.map(l => `${l.name}: ${l.hours}`).join('\n')
      return `Opening hours:\n${hrs}`
    }
    if (t.includes('book') || t.includes('appointment')) {
      const bk = locations.map(l => `${l.name}: ${l.booking || 'booking link not available'}`).join('\n')
      return `Booking links:\n${bk}`
    }
    return "I don't have AI access here, but I can still help with locations, opening hours, and booking links. Try asking 'nearest clinic', 'Melton hours', or 'how do I book an appointment'."
  }

  if (!key) {
    const reply = fallbackReply(message)
    return res.json({ reply, fallback: true })
  }

  try {
    const system = `You are Q1 Medical assistant. We have the following locations:\n${locations.map(l => `${l.name} — ${l.address} (${l.phone})`).join('\n')}`

    const payload = {
      model: 'gpt-3.5-turbo',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: message }
      ],
      max_tokens: 500,
      temperature: 0.2
    }

    const r = await axios.post('https://api.openai.com/v1/chat/completions', payload, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`
      }
    })

    const data = r.data
    const reply = data?.choices?.[0]?.message?.content || 'Sorry, I could not get a response.'
    res.json({ reply })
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
        return res.json({ error: 'Upstream rate limit (429)', fallback: true, reply: fallback })
      } catch (e) {
        return res.json({ error: 'Upstream rate limit (429)', fallback: true, reply: "Temporary rate limit — please try again shortly." })
      }
    }

    res.status(500).json({ error: 'Server error' })
  }
})

// Simple status endpoint to expose whether the server is using the OpenAI key
app.get('/api/status', (req, res) => {
  const hasKey = !!process.env.OPENAI_API_KEY
  console.log('/api/status requested — hasKey=', hasKey)
  res.json({ ok: true, fallback: !hasKey, hasKey })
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
