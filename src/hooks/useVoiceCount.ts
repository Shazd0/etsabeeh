import { useEffect, useRef } from 'react'

type Options = {
  enabled: boolean
  active: boolean
  onIncrement: () => void
  phrases?: string[]
}

type SpeechRec = {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null
  onerror: ((ev: { error?: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionEventLike = {
  resultIndex: number
  results: ArrayLike<{
    isFinal: boolean
    0: { transcript: string }
  }>
}

type SpeechCtor = new () => SpeechRec

function getSpeechCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as Window & {
    SpeechRecognition?: SpeechCtor
    webkitSpeechRecognition?: SpeechCtor
  }
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

export function stripDiacritics(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

const DEFAULT_PHRASES = [
  'سبحان الله',
  'سبحان الله',
  'subhanallah',
  'subhan allah',
  'subhaanallah',
  'subhanalla',
].map(stripDiacritics)

function buildMatchList(phrases?: string[]): string[] {
  const custom = (phrases || [])
    .map((p) => stripDiacritics(p))
    .filter((p) => p.length >= 3)
  if (custom.length === 0) return DEFAULT_PHRASES
  return [...new Set(custom)]
}

function matchesDhikr(transcript: string, matchList: string[]): boolean {
  const t = stripDiacritics(transcript)
  if (t.length < 5) return false
  return matchList.some((p) => t.includes(p))
}

export function isVoiceCountSupported(): boolean {
  return Boolean(getSpeechCtor())
}

/** Listen for selected phrases (fallback: SubhanAllah / سبحان الله) and count beads. */
export function useVoiceCount({ enabled, active, onIncrement, phrases }: Options): void {
  const onIncRef = useRef(onIncrement)
  const lastHitRef = useRef(0)
  const phrasesKey = (phrases || []).join('\0')

  useEffect(() => {
    onIncRef.current = onIncrement
  }, [onIncrement])

  useEffect(() => {
    if (!enabled || !active) return
    const Ctor = getSpeechCtor()
    if (!Ctor) return

    const matchList = buildMatchList(phrasesKey ? phrasesKey.split('\0') : undefined)
    let stopped = false
    let rec: SpeechRec | null = null

    const bump = () => {
      const now = Date.now()
      if (now - lastHitRef.current < 900) return
      lastHitRef.current = now
      onIncRef.current()
    }

    const start = (lang: string) => {
      if (stopped) return
      const r = new Ctor()
      rec = r
      r.lang = lang
      r.continuous = true
      r.interimResults = false
      r.maxAlternatives = 1
      r.onresult = (ev) => {
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const piece = ev.results[i]
          if (!piece?.isFinal) continue
          const text = piece[0]?.transcript || ''
          if (matchesDhikr(text, matchList)) bump()
        }
      }
      r.onerror = () => {
        /* ignore transient errors; onend will restart */
      }
      r.onend = () => {
        if (!stopped) {
          window.setTimeout(() => {
            if (stopped) return
            try {
              r.start()
            } catch {
              /* ignore */
            }
          }, 250)
        }
      }
      try {
        r.start()
      } catch {
        /* ignore */
      }
    }

    start('ar-SA')

    return () => {
      stopped = true
      try {
        rec?.abort()
      } catch {
        try {
          rec?.stop()
        } catch {
          /* ignore */
        }
      }
    }
  }, [enabled, active, phrasesKey])
}
