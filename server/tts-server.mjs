import { createServer } from 'node:http'

const PORT = Number(process.env.TTS_PORT || 8787)
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY || ''
const ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID || ''
const ELEVENLABS_MODEL_ID = process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2'

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  })
  res.end(JSON.stringify(payload))
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
      if (body.length > 32_000) {
        reject(new Error('Request body too large'))
        req.destroy()
      }
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'))
      } catch {
        reject(new Error('Invalid JSON'))
      }
    })
    req.on('error', reject)
  })
}

async function createSpeech(text) {
  if (!ELEVENLABS_API_KEY || !ELEVENLABS_VOICE_ID) {
    throw new Error('Missing ELEVENLABS_API_KEY or ELEVENLABS_VOICE_ID')
  }

  const url = `https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}?output_format=mp3_44100_128`
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'xi-api-key': ELEVENLABS_API_KEY,
    },
    body: JSON.stringify({
      text,
      model_id: ELEVENLABS_MODEL_ID,
      voice_settings: {
        stability: 0.68,
        similarity_boost: 0.9,
        style: 0.18,
        use_speaker_boost: true,
      },
    }),
  })

  if (!response.ok) {
    const details = await response.text()
    throw new Error(`TTS provider failed: ${response.status} ${details.slice(0, 220)}`)
  }

  const arrayBuffer = await response.arrayBuffer()
  const base64Audio = Buffer.from(arrayBuffer).toString('base64')
  return `data:audio/mpeg;base64,${base64Audio}`
}

const server = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {})
    return
  }

  if (req.method !== 'POST' || req.url !== '/api/recite') {
    sendJson(res, 404, { error: 'Not found' })
    return
  }

  try {
    const body = await readJson(req)
    const text = typeof body.text === 'string' ? body.text.trim() : ''
    if (!text) {
      sendJson(res, 400, { error: 'Missing text' })
      return
    }

    const audioDataUrl = await createSpeech(text)
    sendJson(res, 200, { audioDataUrl })
  } catch (error) {
    sendJson(res, 500, { error: error instanceof Error ? error.message : 'TTS failed' })
  }
})

server.listen(PORT, () => {
  console.log(`Authorized TTS backend listening on http://127.0.0.1:${PORT}`)
})
