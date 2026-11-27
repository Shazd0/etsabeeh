export type HapticIntensity = 'subtle' | 'artisanal' | 'resonance'

export type HapticKind =
  | 'selection'
  | 'tap'
  | 'bead'
  | 'toggle'
  | 'navigation'
  | 'back'
  | 'milestone'
  | 'success'
  | 'warning'
  | 'error'
  | 'impact'

type Pattern = number | number[]

const PATTERNS: Record<HapticKind, Record<HapticIntensity, Pattern>> = {
  selection: {
    subtle: 8,
    artisanal: 12,
    resonance: 18,
  },
  tap: {
    subtle: 10,
    artisanal: 14,
    resonance: 22,
  },
  bead: {
    subtle: 10,
    artisanal: [12, 0],
    resonance: [16, 8, 10],
  },
  toggle: {
    subtle: 12,
    artisanal: 18,
    resonance: [14, 20, 18],
  },
  navigation: {
    subtle: 10,
    artisanal: 16,
    resonance: [12, 24, 14],
  },
  back: {
    subtle: 12,
    artisanal: [10, 20, 16],
    resonance: [14, 24, 12, 20, 18],
  },
  milestone: {
    subtle: [18, 30, 18],
    artisanal: [20, 40, 20, 40, 30],
    resonance: [18, 30, 18, 30, 18, 40, 40],
  },
  success: {
    subtle: [20, 40, 30],
    artisanal: [15, 30, 15, 40, 50],
    resonance: [20, 35, 20, 35, 20, 50, 60],
  },
  warning: {
    subtle: [30, 40, 30],
    artisanal: [40, 50, 40],
    resonance: [45, 55, 45, 55, 50],
  },
  error: {
    subtle: [40, 60, 40],
    artisanal: [50, 70, 50, 70, 60],
    resonance: [60, 80, 60, 80, 70],
  },
  impact: {
    subtle: 22,
    artisanal: 32,
    resonance: [28, 20, 36],
  },
}

let enabled = true
let intensity: HapticIntensity = 'artisanal'

export function configureHaptics(next: { enabled?: boolean; intensity?: HapticIntensity }) {
  if (typeof next.enabled === 'boolean') enabled = next.enabled
  if (next.intensity) intensity = next.intensity
}

export function getHapticIntensity(): HapticIntensity {
  return intensity
}

export function isHapticsEnabled(): boolean {
  return enabled
}

export function haptic(kind: HapticKind = 'tap'): void {
  if (!enabled) return
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  try {
    const pattern = PATTERNS[kind][intensity]
    navigator.vibrate(pattern)
  } catch {
    /* ignore unsupported / blocked vibrate */
  }
}

export function previewHapticIntensity(level: HapticIntensity | 'off'): void {
  if (level === 'off') return
  const previous = { enabled, intensity }
  enabled = true
  intensity = level
  haptic(level === 'resonance' ? 'milestone' : level === 'subtle' ? 'selection' : 'toggle')
  enabled = previous.enabled
  intensity = previous.intensity
}
