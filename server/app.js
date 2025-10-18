import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { connectDB } from './db.js'
import User from './models/User.js'
import Doctor from './models/Doctor.js'
import Patient from './models/Patient.js'
import Appointment from './models/Appointment.js'

import chatRouter from './routes/chat.js'
import queueRouter from './routes/queue.js'
import recordsRouter from './routes/records.js'
import seedRouter from './routes/seed.js'
import aiRouter from './routes/ai.js'

dotenv.config()
const app = express()

const allowed = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)
app.use(allowed.length ? cors({ origin: allowed }) : cors())
app.use(express.json())

await connectDB()

// Health
app.get('/api/health', (_, res) => res.json({ status: 'ok' }))

// Auth
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body || {}
    if (!name || !email || !password || !role) return res.status(400).json({ message: 'Missing fields' })
    const exists = await User.findOne({ email })
    if (exists) return res.status(409).json({ message: 'Email already registered' })
    const passwordHash = await bcrypt.hash(password, 10)
    const user = await User.create({ name, email, passwordHash, role })
    if (role === 'doctor') {
      await Doctor.create({ userId: user._id, specialization: 'General', clinicAddress: '', phone: '' })
    } else if (role === 'patient') {
      await Patient.create({ userId: user._id, age: 0, phone: '' })
    }
    res.status(201).json({ message: 'registered' })
  } catch (err) {
    res.status(500).json({ message: 'Server error' })
  }
})

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {}
    if (!email || !password) return res.status(400).json({ message: 'Missing fields' })
    const user = await User.findOne({ email })
    if (!user) return res.status(401).json({ message: 'Invalid credentials' })
    const ok = await bcrypt.compare(password, user.passwordHash)
    if (!ok) return res.status(401).json({ message: 'Invalid credentials' })

    // Issue a JWT for client-side auth usage if needed
    const token = jwt.sign(
      { sub: String(user._id), role: user.role },
      process.env.JWT_SECRET || 'dev-secret',
      { expiresIn: '7d' }
    )

    res.json({
      token,
      user: { id: String(user._id), name: user.name, email: user.email, role: user.role }
    })
  } catch (err) {
    res.status(500).json({ message: 'Server error' })
  }
})

// Patient
app.get('/api/patient/doctors', async (_req, res) => {
  try {
    const doctors = await Doctor.find({}).populate('userId')
    res.json(doctors.map(d => ({ id: String(d._id), name: d.userId?.name || 'Doctor', specialization: d.specialization || 'General' })))
  } catch (err) {
    res.status(500).json({ message: 'Server error' })
  }
})
app.get('/api/patient/me', async (req, res) => {
  try {
    const { userId } = req.query || {}
    if (!userId) return res.status(400).json({ message: 'userId is required' })
    const p = await Patient.findOne({ userId })
    if (!p) return res.status(404).json({ message: 'Patient not found' })
    res.json({ patientId: String(p._id) })
  } catch (err) { res.status(500).json({ message: 'Server error' }) }
})
app.post('/api/patient/appointments', async (req, res) => {
  try {
    const { doctorId, date, time, notes } = req.body || {}
    const patient = await Patient.findOne({}) // demo: first patient
    if (!doctorId || !date || !time || !patient) return res.status(400).json({ message: 'Missing fields' })
    const created = await Appointment.create({ doctorId, patientId: patient._id, date, time, notes })
    req.io?.to(String(doctorId)).emit('doctor:dashboard:update', { doctorId: String(doctorId), appointmentId: String(created._id), action: 'create' })
    res.status(201).json({ id: String(created._id) })
  } catch (err) {
    res.status(500).json({ message: 'Server error' })
  }
})

// Admin
app.get('/api/admin/summary', async (_req, res) => {
  const doctors = await Doctor.countDocuments({})
  const patients = await Patient.countDocuments({})
  const today = new Date().toISOString().slice(0, 10)
  const appointments_today = await Appointment.countDocuments({ date: today })
  res.json({ doctors, patients, appointments_today })
})

// Doctor profile endpoint (demo)
app.get('/api/doctor/me', async (req, res) => {
  try {
    const { userId } = req.query || {}
    if (!userId) return res.status(400).json({ message: 'userId is required' })
    let d = await Doctor.findOne({ userId })
    if (!d) {
      // Auto-create doctor profile if missing
      d = await Doctor.create({ userId, specialization: 'General', clinicAddress: '', phone: '' })
    }
    res.json({ doctorId: String(d._id) })
  } catch (err) { res.status(500).json({ message: 'Server error' }) }
})

// Routers
app.use('/api/chat', chatRouter)
app.use('/api/queue', queueRouter)
app.use('/api/records', recordsRouter)
app.use('/api/seed', seedRouter)
app.use('/api/ai', aiRouter)

export default app