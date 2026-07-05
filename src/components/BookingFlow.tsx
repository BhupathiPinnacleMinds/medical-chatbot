import React, { useState } from 'react'

type Enquiry = {
  clinic: string
  fullName: string
  phone: string
  email: string
  preferredDate: string
}

type Props = {
  onCancel?: () => void
  onComplete?: (enquiry: Enquiry) => void
}

const CLINICS = ['Hoppers Crossing', 'Melton', 'Braybrook', 'Lucas']

function validateEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function validateAusPhone(p: string) {
  const s = String(p).replace(/[^0-9+]/g, '')
  if (/^(?:0?4|\+?614)\d{8}$/.test(s)) return true
  if (/^(?:0?[2378]|\+?61[2378])\d{8}$/.test(s)) return true
  return false
}

export default function BookingFlow({ onCancel, onComplete }: Props) {
  const [step, setStep] = useState<number>(1)
  const [clinic, setClinic] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [preferredDate, setPreferredDate] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [loading, setLoading] = useState(false)

  function next() {
    const errs: string[] = []
    if (step === 1 && !clinic) errs.push('Please select a clinic')
    if (step === 2 && !fullName) errs.push('Full name is required')
    if (step === 3 && !phone) errs.push('Phone is required')
    if (step === 4 && !email) errs.push('Email is required')
    if (step === 5 && !preferredDate) errs.push('Preferred date is required')
    if (step === 3 && phone && !validateAusPhone(phone)) errs.push('Invalid Australian phone')
    if (step === 4 && email && !validateEmail(email)) errs.push('Invalid email address')

    if (errs.length) { setErrors(errs); return }
    setErrors([])
    setStep(s => s + 1)
  }

  function prev() { setStep(s => Math.max(1, s - 1)) }

  async function submit() {
    const payload = { clinic, fullName, phone, email, preferredDate }
    setLoading(true)
    try {
      const res = await fetch('/api/booking-enquiry', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
      })
      const data = await res.json()
      if (!res.ok) {
        setErrors((data && data.errors) || ['Submission failed'])
        setLoading(false)
        return
      }
      if (onComplete) onComplete(payload)
    } catch (e) {
      setErrors(['Network error — please try again'])
    } finally { setLoading(false) }
  }

  return (
    <div style={{padding:12}}>
      <div style={{fontWeight:700,marginBottom:8}}>Appointment booking</div>
      {errors.length > 0 && (
        <div style={{color:'crimson',marginBottom:8}}>{errors.join(', ')}</div>
      )}

      {step === 1 && (
        <div>
          <div style={{marginBottom:8,fontSize:13}}>Select clinic</div>
          {CLINICS.map(c => (
            <div key={c} style={{marginBottom:6}}>
              <label style={{display:'flex',gap:8,alignItems:'center'}}>
                <input type="radio" name="clinic" value={c} checked={clinic===c} onChange={() => setClinic(c)} />
                <span>{c}</span>
              </label>
            </div>
          ))}
        </div>
      )}

      {step === 2 && (
        <div>
          <div style={{marginBottom:6,fontSize:13}}>Patient full name</div>
          <input value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Full name" style={{width:'100%',padding:8,borderRadius:8,border:'1px solid #e6e6e6'}} />
        </div>
      )}

      {step === 3 && (
        <div>
          <div style={{marginBottom:6,fontSize:13}}>Phone number</div>
          <input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="e.g. 0412 345 678" style={{width:'100%',padding:8,borderRadius:8,border:'1px solid #e6e6e6'}} />
        </div>
      )}

      {step === 4 && (
        <div>
          <div style={{marginBottom:6,fontSize:13}}>Email address</div>
          <input value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" style={{width:'100%',padding:8,borderRadius:8,border:'1px solid #e6e6e6'}} />
        </div>
      )}

      {step === 5 && (
        <div>
          <div style={{marginBottom:6,fontSize:13}}>Preferred appointment date</div>
          <input type="date" value={preferredDate} onChange={e=>setPreferredDate(e.target.value)} style={{width:'100%',padding:8,borderRadius:8,border:'1px solid #e6e6e6'}} />
        </div>
      )}

      {step === 6 && (
        <div>
          <div style={{fontSize:13,marginBottom:8}}>Please confirm your details</div>
          <div style={{fontSize:13}}><strong>Clinic:</strong> {clinic}</div>
          <div style={{fontSize:13}}><strong>Full name:</strong> {fullName}</div>
          <div style={{fontSize:13}}><strong>Phone:</strong> {phone}</div>
          <div style={{fontSize:13}}><strong>Email:</strong> {email}</div>
          <div style={{fontSize:13}}><strong>Preferred date:</strong> {preferredDate}</div>
        </div>
      )}

      <div style={{display:'flex',gap:8,marginTop:12,justifyContent:'flex-end'}}>
        {step > 1 && <button onClick={prev} style={{padding:'8px 12px',borderRadius:8}}>Back</button>}
        {step < 6 && <button onClick={next} style={{padding:'8px 12px',borderRadius:8,background:'#0b67c6',color:'#fff',border:'none'}}>Next</button>}
        {step === 6 && <button onClick={submit} disabled={loading} style={{padding:'8px 12px',borderRadius:8,background:'#0596a7',color:'#fff',border:'none'}}>{loading ? 'Sending...' : 'Confirm booking'}</button>}
      </div>
    </div>
  )
}
