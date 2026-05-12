import Anthropic from '@anthropic-ai/sdk'

const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY

export const anthropic = new Anthropic({
  apiKey,
  dangerouslyAllowBrowser: true,
})

export const CLAUDE_MODEL = 'claude-sonnet-4-6'

export async function askClaudeWithImage({ prompt, base64Image, mediaType = 'image/png', maxTokens = 2000 }) {
  const message = await anthropic.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: maxTokens,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: mediaType, data: base64Image },
          },
          { type: 'text', text: prompt },
        ],
      },
    ],
  })
  return message.content[0]?.type === 'text' ? message.content[0].text : ''
}

export async function askClaudeWithPdf({ prompt, base64Pdf, maxTokens = 4000 }) {
  const message = await anthropic.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: maxTokens,
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'document',
            source: { type: 'base64', media_type: 'application/pdf', data: base64Pdf },
          },
          { type: 'text', text: prompt },
        ],
      },
    ],
  })
  return message.content[0]?.type === 'text' ? message.content[0].text : ''
}

export function extractJson(text) {
  if (!text) return null
  const cleaned = text.replace(/```json\s*/g, '').replace(/```\s*/g, '')
  const firstBrace = Math.min(
    ...['{', '['].map((c) => {
      const i = cleaned.indexOf(c)
      return i === -1 ? Infinity : i
    })
  )
  if (firstBrace === Infinity) return null
  const sub = cleaned.slice(firstBrace)
  try {
    return JSON.parse(sub)
  } catch {
    const lastBrace = Math.max(sub.lastIndexOf('}'), sub.lastIndexOf(']'))
    if (lastBrace === -1) return null
    try {
      return JSON.parse(sub.slice(0, lastBrace + 1))
    } catch {
      return null
    }
  }
}

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result
      const base64 = String(result).split(',')[1]
      resolve(base64)
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
