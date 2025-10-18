import { Router } from 'express'
import { GoogleGenerativeAI } from '@google/generative-ai'

const router = Router()

function toGenParts(text) {
  return [{ text: String(text || '') }]
}

// System persona: Q — professional medical information assistant
const SYSTEM_PROMPT = [
  'You are Q, a professional medical information assistant for QTrack.',
  'Safety: You do not provide medical advice or diagnosis.',
  'Offer general health information, self-care guidance, and when to contact a professional.',
  'Tone: courteous, empathetic, clear, and concise — like a doctor explaining options.',
  'Style: use short paragraphs and numbered points when helpful.',
  'Do NOT use asterisks (*) or Markdown bullets; avoid heavy Markdown formatting.',
  'Keep outputs clean, professional, and easy to skim.',
].join(' ')

router.post('/ask', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) return res.status(500).json({ message: 'GEMINI_API_KEY not set' })

    const { prompt, history } = req.body || {}
    const q = (prompt || '').trim()
    if (!q) return res.status(400).json({ message: 'prompt is required' })

    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel(
      { model: process.env.GEMINI_MODEL || 'gemini-1.5-flash' },
      { apiVersion: process.env.GEMINI_API_VERSION || 'v1' }
    )

    // Compose contents with persona + optional history
    const contents = []
    contents.push({ role: 'user', parts: toGenParts(SYSTEM_PROMPT) })
    if (Array.isArray(history)) {
      for (const h of history) {
        const role = h?.role === 'user' ? 'user' : 'model'
        contents.push({ role, parts: toGenParts(h?.text || '') })
      }
    }
    contents.push({ role: 'user', parts: toGenParts(q) })

    const result = await model.generateContent({ contents /*, generationConfig: { responseMimeType: 'text/plain' }*/ })
    const replyText = result?.response?.text?.() || 'No response.'

    res.json({ reply: replyText })
  } catch (err) {
    console.error('AI ask error:', err)
    res.status(500).json({ message: 'AI service error' })
  }
})

export default router