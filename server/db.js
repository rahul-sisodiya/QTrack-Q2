import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'

let mem

export async function connectDB() {
  const uri = process.env.MONGO_URI
  if (uri) {
    await mongoose.connect(uri)
    console.log(`[db] Connected to external MongoDB via MONGO_URI`)
    return
  }
  // On Vercel/serverless, an external MongoDB is required
  if (process.env.VERCEL) {
    throw new Error('MONGO_URI is required on Vercel (serverless)')
  }

  // Resolve a stable absolute path for the embedded MongoDB storage
  const __dirname = path.dirname(fileURLToPath(import.meta.url))
  const rawPath = process.env.MEM_DB_PATH
  const dbPath = rawPath
    ? (path.isAbsolute(rawPath) ? rawPath : path.join(__dirname, rawPath))
    : path.join(__dirname, 'data', 'mongo')

  try { fs.mkdirSync(dbPath, { recursive: true }) } catch {}

  mem = await MongoMemoryServer.create({
    instance: { dbName: 'qtrack', storageEngine: 'wiredTiger', dbPath }
  })
  const memUri = mem.getUri()
  await mongoose.connect(memUri)
  console.log(`[db] Using MongoMemoryServer at ${dbPath}`)
}

export async function disconnectDB() {
  await mongoose.disconnect()
}