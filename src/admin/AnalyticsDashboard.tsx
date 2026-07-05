import React, { useEffect, useState } from 'react'
import './admin.css'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend)

type TopQ = { question: string, count: number }

export default function AnalyticsDashboard(): JSX.Element {
  const [summary, setSummary] = useState<any>(null)
  const [topQuestions, setTopQuestions] = useState<TopQ[]>([])
  const [daily, setDaily] = useState<{date:string,count:number}[]>([])
  const [weekly, setWeekly] = useState<{weekStart:string,count:number}[]>([])
  const [monthly, setMonthly] = useState<{period:string,count:number}[]>([])

  useEffect(() => { fetchAll() }, [])

  async function fetchAll() {
    try {
      const s = await (await fetch('/api/analytics')).json()
      if (s.ok) { setSummary(s); setTopQuestions(s.topQuestions || []) }
      const d = await (await fetch('/api/analytics/daily')).json()
      if (d.ok) setDaily(d.data || [])
      const w = await (await fetch('/api/analytics/weekly')).json()
      if (w.ok) setWeekly(w.data || [])
      const m = await (await fetch('/api/analytics/monthly')).json()
      if (m.ok) setMonthly(m.data || [])
    } catch (e) { console.error(e) }
  }

  const dailyData = {
    labels: daily.map(d => d.date),
    datasets: [{ label: 'Daily Conversations', data: daily.map(d=>d.count), fill:false, borderColor:'#2563eb' }]
  }

  const weeklyData = {
    labels: weekly.map(d => d.weekStart),
    datasets: [{ label: 'Weekly Conversations', data: weekly.map(d=>d.count), fill:false, borderColor:'#10b981' }]
  }

  const monthlyData = {
    labels: monthly.map(d => d.period),
    datasets: [{ label: 'Monthly Conversations', data: monthly.map(d=>d.count), fill:false, borderColor:'#f59e0b' }]
  }

  function downloadCSV() {
    window.location.href = '/api/conversations.csv'
  }

  return (
    <div className="admin-wrap">
      <div className="admin-header">
        <div>
          <h2>Analytics</h2>
          <div className="admin-cards">
            <div className="card">
              <div className="card-title">Total Conversations</div>
              <div className="card-value">{summary?.totalConversations ?? '—'}</div>
            </div>
            <div className="card">
              <div className="card-title">Unique Users</div>
              <div className="card-value">{summary?.uniqueUsers ?? '—'}</div>
            </div>
            <div className="card">
              <div className="card-title">Booking Requests</div>
              <div className="card-value">{summary?.bookingRequests ?? '—'}</div>
            </div>
            <div className="card">
              <div className="card-title">Location Searches</div>
              <div className="card-value">{summary?.locationSearches ?? '—'}</div>
            </div>
            <div className="card">
              <div className="card-title">Service Searches</div>
              <div className="card-value">{summary?.serviceSearches ?? '—'}</div>
            </div>
          </div>
        </div>

        <div className="admin-controls">
          <button onClick={fetchAll}>Refresh</button>
          <button onClick={downloadCSV}>Export CSV</button>
        </div>
      </div>

      <section style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:18,marginTop:12}}>
        <div style={{background:'#fff',padding:12,borderRadius:8}}>
          <h4>Daily Conversations</h4>
          <Line data={dailyData} />
        </div>
        <div style={{background:'#fff',padding:12,borderRadius:8}}>
          <h4>Weekly Conversations</h4>
          <Line data={weeklyData} />
        </div>
        <div style={{background:'#fff',padding:12,borderRadius:8}}>
          <h4>Monthly Conversations</h4>
          <Line data={monthlyData} />
        </div>
        <div style={{background:'#fff',padding:12,borderRadius:8}}>
          <h4>Top Questions</h4>
          <ol style={{maxHeight:300,overflow:'auto',paddingLeft:18}}>
            {topQuestions.map((t,i)=>(<li key={i}>{t.question} <strong style={{color:'#6b7280'}}>&nbsp;({t.count})</strong></li>))}
          </ol>
        </div>
      </section>
    </div>
  )
}
