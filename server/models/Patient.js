import mongoose from 'mongoose'

const PatientSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  age: Number,
  phone: String,
}, { timestamps: true })

export default mongoose.model('Patient', PatientSchema)