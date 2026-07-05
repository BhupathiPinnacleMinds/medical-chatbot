import Database from 'better-sqlite3'
import fs from 'fs'
import { randomUUID } from 'crypto'

const DB_PATH = 'server/data.db'
let db

export function isReady() {
  return Boolean(db)
}

export function initDB() {
  const needInit = !fs.existsSync(DB_PATH)
  db = new Database(DB_PATH)
  if (needInit) createSchema()
}

function createSchema() {
  db.exec(`
    CREATE TABLE bookings (
      id TEXT PRIMARY KEY,
      clinic TEXT,
      fullName TEXT,
      phone TEXT,
      email TEXT,
      preferredDate TEXT,
      status TEXT,
      createdAt TEXT,
      statusHistory TEXT
    );
    CREATE INDEX idx_bookings_createdAt ON bookings(createdAt);

    CREATE TABLE conversations (
      id TEXT PRIMARY KEY,
      sessionId TEXT,
      question TEXT,
      timestamp TEXT,
      booking INTEGER,
      locationSearch INTEGER,
      serviceSearch INTEGER
    );
    CREATE INDEX idx_conversations_timestamp ON conversations(timestamp);
  `)
}

export function saveBooking(enq) {
  const id = enq.id || randomUUID()
  const stmt = db.prepare(`INSERT INTO bookings (id,clinic,fullName,phone,email,preferredDate,status,createdAt,statusHistory) VALUES (?,?,?,?,?,?,?,?,?)`)
  stmt.run(id, enq.clinic, enq.fullName, enq.phone, enq.email, enq.preferredDate, enq.status || 'New', enq.createdAt || new Date().toISOString(), JSON.stringify(enq.statusHistory || []))
  return getBookingById(id)
}

export function getBookingById(id) {
  const stmt = db.prepare('SELECT * FROM bookings WHERE id = ?')
  const row = stmt.get(id)
  if (row) row.statusHistory = JSON.parse(row.statusHistory || '[]')
  return row
}

export function updateBookingStatus(id, status) {
  const b = getBookingById(id)
  if (!b) return null
  const hist = Array.isArray(b.statusHistory) ? b.statusHistory : []
  hist.push({ status, at: new Date().toISOString() })
  const stmt = db.prepare('UPDATE bookings SET status = ?, statusHistory = ? WHERE id = ?')
  stmt.run(status, JSON.stringify(hist), id)
  return getBookingById(id)
}

export function listBookings({ page=1, limit=50, clinic, search } = {}) {
  const offset = (page-1)*limit
  let where = ''
  const params = []
  if (clinic) { where += ' WHERE clinic = ?'; params.push(clinic) }
  if (search) {
    const txt = `%${search}%`
    where += where ? ' AND (fullName LIKE ? OR email LIKE ? OR phone LIKE ?)' : ' WHERE (fullName LIKE ? OR email LIKE ? OR phone LIKE ?)'
    params.push(txt, txt, txt)
  }
  const total = db.prepare(`SELECT COUNT(*) as c FROM bookings ${where}`).get(...params).c
  const rows = db.prepare(`SELECT * FROM bookings ${where} ORDER BY createdAt DESC LIMIT ? OFFSET ?`).all(...params, limit, offset)
  rows.forEach(r => { r.statusHistory = JSON.parse(r.statusHistory || '[]') })
  return { total, rows }
}

export function saveConversation(conv) {
  const id = conv.id || randomUUID()
  const stmt = db.prepare('INSERT INTO conversations (id,sessionId,question,timestamp,booking,locationSearch,serviceSearch) VALUES (?,?,?,?,?,?,?)')
  stmt.run(id, conv.sessionId, conv.question, conv.timestamp || new Date().toISOString(), conv.booking?1:0, conv.locationSearch?1:0, conv.serviceSearch?1:0)
  return getConversationById(id)
}

export function getConversationById(id) {
  return db.prepare('SELECT * FROM conversations WHERE id = ?').get(id)
}

export function listConversations({ start, end, sessionId, limit=100, offset=0 } = {}) {
  const params = []
  let where = ''
  if (sessionId) { where += ' WHERE sessionId = ?'; params.push(sessionId) }
  if (start) { where += where ? ' AND' : ' WHERE'; where += ' timestamp >= ?'; params.push(start) }
  if (end) { where += where ? ' AND' : ' WHERE'; where += ' timestamp <= ?'; params.push(end) }
  const total = db.prepare(`SELECT COUNT(*) as c FROM conversations ${where}`).get(...params).c
  const rows = db.prepare(`SELECT * FROM conversations ${where} ORDER BY timestamp ASC LIMIT ? OFFSET ?`).all(...params, limit, offset)
  rows.forEach(r => { r.booking = !!r.booking; r.locationSearch = !!r.locationSearch; r.serviceSearch = !!r.serviceSearch })
  return { total, rows }
}

export function allConversations() {
  return db.prepare('SELECT * FROM conversations ORDER BY timestamp ASC').all()
}

export function analyticsSummary() {
  const convs = db.prepare('SELECT * FROM conversations').all()
  const totalConversations = convs.length
  const uniqueUsers = new Set(convs.map(c=>c.sessionId)).size
  const bookingRequests = convs.filter(c=>c.booking).length
  const locationSearches = convs.filter(c=>c.locationSearch).length
  const serviceSearches = convs.filter(c=>c.serviceSearch).length
  const counts = {}
  convs.forEach(a => {
    const k = String(a.question||'').trim().toLowerCase().replace(/[\?\.\!]+$/g,'')
    if (!k) return
    counts[k] = (counts[k]||0)+1
  })
  const top = Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,20).map(([q,c])=>({question:q,count:c}))
  return { totalConversations, uniqueUsers, bookingRequests, locationSearches, serviceSearches, topQuestions: top }
}

export function analyticsDaily() {
  const rows = db.prepare("SELECT substr(timestamp,1,10) as day, count(*) as c FROM conversations GROUP BY day ORDER BY day").all()
  return rows.map(r=>({date:r.day,count:r.c}))
}

export function analyticsWeekly() {
  const rows = db.prepare("SELECT date(timestamp, '-' || ((strftime('%w',timestamp)+6)%7) || ' days') as weekStart, count(*) as c FROM conversations GROUP BY weekStart ORDER BY weekStart").all()
  return rows.map(r=>({weekStart:r.weekStart,count:r.c}))
}

export function analyticsMonthly() {
  const rows = db.prepare("SELECT substr(timestamp,1,7) as period, count(*) as c FROM conversations GROUP BY period ORDER BY period").all()
  return rows.map(r=>({period:r.period,count:r.c}))
}
