import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../lib/api'
import { useNavigate } from 'react-router-dom'

function Toggle({ label, checked, onChange, hint }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0' }}>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontWeight: 600 }}>{label}</span>
        {hint && <small style={{ color: 'var(--color-muted)' }}>{hint}</small>}
      </div>
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
        <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
        <span>{checked ? 'On' : 'Off'}</span>
      </label>
    </div>
  )
}

export default function PatientSettings() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [patientId, setPatientId] = useState('')
  const [doctors, setDoctors] = useState([])

  const [notifEnabled, setNotifEnabled] = useState(() => localStorage.getItem('qtrack:pref:notif') === '1')
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('qtrack:pref:dark') === '1')
  const [defaultDoctorId, setDefaultDoctorId] = useState(() => localStorage.getItem('qtrack:pref:defaultDoctorId') || '')

  // Health profile (local only for now)
  const [condition, setCondition] = useState(() => localStorage.getItem('qtrack:patient:condition') || '')
  const [vitals, setVitals] = useState(() => {
    try { return JSON.parse(localStorage.getItem('qtrack:patient:vitals') || '{}') } catch { return {} }
  })

  useEffect(() => {
    if (!user?.id) return
    api.patient.me(user.id)
      .then(res => setPatientId(res.patientId))
      .catch(() => setPatientId(''))
  }, [user?.id])

  useEffect(() => { api.patient.doctors().then(setDoctors).catch(() => setDoctors([])) }, [])

  useEffect(() => {
    localStorage.setItem('qtrack:pref:notif', notifEnabled ? '1' : '0')
  }, [notifEnabled])

  useEffect(() => {
    localStorage.setItem('qtrack:pref:dark', darkMode ? '1' : '0')
    try {
      if (darkMode) document.body.classList.add('dark')
      else document.body.classList.remove('dark')
    } catch {}
  }, [darkMode])

  useEffect(() => {
    if (defaultDoctorId) localStorage.setItem('qtrack:pref:defaultDoctorId', defaultDoctorId)
    else localStorage.removeItem('qtrack:pref:defaultDoctorId')
  }, [defaultDoctorId])

  // Persist health profile
  useEffect(() => {
    localStorage.setItem('qtrack:patient:condition', (condition || '').trim())
  }, [condition])
  useEffect(() => {
    try { localStorage.setItem('qtrack:patient:vitals', JSON.stringify(vitals || {})) } catch {}
  }, [vitals])

  async function exportData() {
    if (!patientId) return
    const [records, visits] = await Promise.all([
      api.patient.records.list(patientId).catch(() => []),
      api.patient.queue.history(patientId).catch(() => []),
    ])
    const out = { user, patientId, records, visits, exportedAt: new Date().toISOString() }
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'qtrack-medical-data.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  async function startChatWithDefault() {
    if (!patientId || !defaultDoctorId) return
    const room = await api.chat.createRoom(defaultDoctorId, patientId)
    navigate(`/patient/chat/${room._id}`)
  }

  const defaultDoctor = useMemo(() => doctors.find(d => d.id === defaultDoctorId), [doctors, defaultDoctorId])

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>Settings</div>
            <small style={{ color: 'var(--color-muted)' }}>Customize your experience and manage your data.</small>
          </div>
          <button className="btn" onClick={() => { logout(); navigate('/auth/login') }}>Logout</button>
        </div>
      </div>

      {/* Preferences */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ fontWeight: 700, marginBottom: 10 }}>Preferences</div>
        <Toggle label="Enable notifications" checked={notifEnabled} onChange={setNotifEnabled} hint="Get alerts for queue status and messages." />
        <Toggle label="Dark mode" checked={darkMode} onChange={setDarkMode} hint="Reduce eye strain with a darker theme." />
      </div>

      {/* Health Profile */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ fontWeight: 700, marginBottom: 10 }}>Health Profile</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontWeight: 600 }}>Current disease/condition</span>
            <input className="input" placeholder="e.g., Hypertension" value={condition} onChange={e => setCondition(e.target.value)} />
            <small style={{ color: 'var(--color-muted)' }}>Leave empty if healthy.</small>
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontWeight: 600 }}>Last weight (kg)</span>
              <input className="input" type="number" min="0" step="0.1" placeholder="e.g., 68.5" value={vitals.weight || ''} onChange={e => setVitals(v => ({ ...v, weight: e.target.value }))} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontWeight: 600 }}>Blood pressure</span>
              <input className="input" placeholder="e.g., 120/80" value={vitals.bp || ''} onChange={e => setVitals(v => ({ ...v, bp: e.target.value }))} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontWeight: 600 }}>Sugar level (mg/dL)</span>
              <input className="input" type="number" min="0" step="1" placeholder="e.g., 95" value={vitals.sugar || ''} onChange={e => setVitals(v => ({ ...v, sugar: e.target.value }))} />
            </label>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={() => setVitals({})}>Clear vitals</button>
          </div>
          <small style={{ color: 'var(--color-muted)' }}>This information is stored locally on your device for quick summaries. It can be integrated with official records later.</small>
        </div>
      </div>

      {/* Default Doctor */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ fontWeight: 700, marginBottom: 10 }}>Default Doctor</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select className="input" value={defaultDoctorId} onChange={e => setDefaultDoctorId(e.target.value)} style={{ minWidth: 260 }}>
            <option value="">Select a doctor</option>
            {doctors.map(d => (
              <option key={d.id} value={d.id}>{d.name} — {d.specialization}</option>
            ))}
          </select>
          <button className="btn" onClick={startChatWithDefault} disabled={!defaultDoctorId || !patientId}>Start chat</button>
        </div>
        {defaultDoctor && (
          <small style={{ color: 'var(--color-muted)' }}>Selected: {defaultDoctor.name}</small>
        )}
      </div>

      {/* Data & Privacy */}
      <div className="card">
        <div style={{ fontWeight: 700, marginBottom: 10 }}>Data & Privacy</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={exportData} disabled={!patientId}>Export medical data (JSON)</button>
          <button className="btn" onClick={() => { localStorage.clear(); sessionStorage.clear(); alert('Session cleared'); }}>Clear session</button>
        </div>
        <small style={{ color: 'var(--color-muted)', display: 'block', marginTop: 8 }}>
          Export includes your health records and clinic visits history.
        </small>
      </div>
    </div>
  )
}