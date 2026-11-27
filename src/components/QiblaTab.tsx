import { useEffect, useMemo, useRef, useState } from 'react'
import { MsIcon } from './MsIcon'
import type { PrayerTimings } from '../types'
import {
  PRAYER_CONVENTIONS,
  type AsrSchool,
  type PrayerConvention,
} from '../prayerSettings'

export type { AsrSchool, PrayerConvention }

const KAABA_LAT = 21.422487
const KAABA_LNG = 39.826206

type PrayerRowKey = 'tahajjud' | 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'

type QiblaTabProps = {
  hijriLabel: string
  geoLocation: { latitude: number; longitude: number } | null
  geoError: string
  qiblaDirection: number | null
  prayerTimings: PrayerTimings | null
  nextPrayerName: string
  nextPrayerLeft: string
  convention: PrayerConvention
  asrSchool: AsrSchool
  onConventionChange: (c: PrayerConvention) => void
  onAsrSchoolChange: (s: AsrSchool) => void
  onRefreshLocation: () => void
  soundEnabled: boolean
  onToggleSound: () => void
}

function toRad(d: number) {
  return (d * Math.PI) / 180
}

function toDeg(r: number) {
  return (r * 180) / Math.PI
}

function haversineKm(lat: number, lng: number): number {
  const dLat = toRad(KAABA_LAT - lat)
  const dLon = toRad(KAABA_LNG - lng)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat)) * Math.cos(toRad(KAABA_LAT)) * Math.sin(dLon / 2) ** 2
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

function cardinalOf(bearing: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  const b = ((bearing % 360) + 360) % 360
  return dirs[Math.round(b / 45) % 8]
}

function parseHm(label: string): Date | null {
  const raw = label.trim().split(' ')[0]
  const [h, m] = raw.split(':').map(Number)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null
  const d = new Date()
  d.setHours(h, m, 0, 0)
  return d
}

function formatAmPm(d: Date | null): string {
  if (!d) return '--:-- --'
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function formatClock(d: Date | null): { time: string; ampm: string } {
  if (!d) return { time: '--:--', ampm: '' }
  const parts = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true }).split(' ')
  return { time: parts[0] || '--:--', ampm: parts[1] || '' }
}

function computeTahajjud(maghrib: Date | null, fajr: Date | null): Date | null {
  if (!maghrib || !fajr) return null
  let fajrMs = fajr.getTime()
  if (fajrMs <= maghrib.getTime()) fajrMs += 86400000
  const night = fajrMs - maghrib.getTime()
  return new Date(maghrib.getTime() + (night * 2) / 3)
}

function liveCountdown(target: Date | null): string {
  if (!target) return '--h --m --s'
  const diff = target.getTime() - Date.now()
  if (diff <= 0) return 'Adhan window'
  const totalSecs = Math.floor(diff / 1000)
  const hrs = Math.floor(totalSecs / 3600)
  const mins = Math.floor((totalSecs % 3600) / 60)
  const secs = totalSecs % 60
  return `${hrs > 0 ? `${hrs}h ` : ''}${mins}m ${secs < 10 ? `0${secs}` : secs}s`
}

function playAdhanChime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const audioCtx = new Ctx()
    const notes = [293.66, 329.63, 349.23, 392.0, 440.0, 392.0, 349.23, 293.66]
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime + i * 0.45)
      gain.gain.setValueAtTime(0, audioCtx.currentTime + i * 0.45)
      gain.gain.linearRampToValueAtTime(0.18, audioCtx.currentTime + i * 0.45 + 0.1)
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + i * 0.45 + 0.55)
      osc.connect(gain)
      gain.connect(audioCtx.destination)
      osc.start(audioCtx.currentTime + i * 0.45)
      osc.stop(audioCtx.currentTime + i * 0.45 + 0.6)
    })
    window.setTimeout(() => void audioCtx.close(), 4000)
  } catch {
    /* ignore */
  }
}

const PRAYER_META: Record<
  PrayerRowKey,
  { name: string; arabic: string; icon: string; sub: string; badge?: string }
> = {
  tahajjud: {
    name: 'Tahajjud',
    arabic: 'التهجد',
    icon: 'nights_stay',
    sub: 'Last third of the night',
    badge: 'Qiyam',
  },
  fajr: {
    name: 'Fajr',
    arabic: 'الفجر',
    icon: 'routine',
    sub: 'Suhoor ends · Subh Sadiq',
    badge: 'Dawn',
  },
  sunrise: {
    name: 'Shuruq',
    arabic: 'الشروق',
    icon: 'wb_twilight',
    sub: 'Prohibited prayer window (~15m)',
    badge: 'Sunrise',
  },
  dhuhr: {
    name: 'Dhuhr',
    arabic: 'الظهر',
    icon: 'wb_sunny',
    sub: 'Zawal — sun passed zenith',
    badge: 'Midday',
  },
  asr: {
    name: 'Asr',
    arabic: 'العصر',
    icon: 'partly_cloudy_day',
    sub: 'Afternoon prayer',
    badge: 'Asr',
  },
  maghrib: {
    name: 'Maghrib',
    arabic: 'المغرب',
    icon: 'flare',
    sub: 'Iftar & fast break',
    badge: 'Sunset',
  },
  isha: {
    name: 'Isha',
    arabic: 'العشاء',
    icon: 'dark_mode',
    sub: 'Night prayer',
    badge: 'Night',
  },
}

const HERO_ARABIC: Record<string, string> = {
  Fajr: 'الفجر',
  Sunrise: 'الشروق',
  Shuruq: 'الشروق',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Maghrib: 'المغرب',
  Isha: 'العشاء',
}

export function QiblaTab({
  hijriLabel,
  geoLocation,
  geoError,
  qiblaDirection,
  prayerTimings,
  nextPrayerName,
  nextPrayerLeft,
  convention,
  asrSchool,
  onConventionChange,
  onAsrSchoolChange,
  onRefreshLocation,
  soundEnabled,
  onToggleSound,
}: QiblaTabProps) {
  const [heading, setHeading] = useState(0)
  const [gyroActive, setGyroActive] = useState(false)
  const [gyroLabel, setGyroLabel] = useState('Tap for live gyro')
  const [arOpen, setArOpen] = useState(false)
  const [dialRotation, setDialRotation] = useState(0)
  const [countdown, setCountdown] = useState('--h --m --s')
  const [adhanPlaying, setAdhanPlaying] = useState(false)
  const dragStartRef = useRef(0)
  const draggingRef = useRef(false)
  const [dragging, setDragging] = useState(false)
  const touchAreaRef = useRef<HTMLDivElement | null>(null)

  const bearing = qiblaDirection ?? 0
  const hasBearing = qiblaDirection !== null && geoLocation !== null
  const distanceKm = geoLocation
    ? haversineKm(geoLocation.latitude, geoLocation.longitude)
    : null
  const cardinal = cardinalOf(bearing)
  const conventionMeta = PRAYER_CONVENTIONS.find((c) => c.key === convention) || PRAYER_CONVENTIONS[0]

  const cityLabel = geoLocation
    ? `${geoLocation.latitude.toFixed(3)}° · ${geoLocation.longitude.toFixed(3)}°`
    : geoError || 'Waiting for location…'

  const gregorianLabel = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }),
    [],
  )

  const times = useMemo(() => {
    const fajr = prayerTimings ? parseHm(prayerTimings.fajr) : null
    const maghrib = prayerTimings ? parseHm(prayerTimings.maghrib) : null
    return {
      tahajjud: computeTahajjud(maghrib, fajr),
      fajr,
      sunrise: prayerTimings?.sunrise ? parseHm(prayerTimings.sunrise) : null,
      dhuhr: prayerTimings ? parseHm(prayerTimings.dhuhr) : null,
      asr: prayerTimings ? parseHm(prayerTimings.asr) : null,
      maghrib,
      isha: prayerTimings ? parseHm(prayerTimings.isha) : null,
    }
  }, [prayerTimings])

  const nextKey = (() => {
    const order: PrayerRowKey[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
    const now = Date.now()
    for (const key of order) {
      const t = times[key]
      if (t && t.getTime() > now) return key
    }
    return 'fajr' as PrayerRowKey
  })()

  const heroTime = (() => {
    const time = times[nextKey] || times.fajr
    if (!time) return null
    if (nextKey === 'fajr' && time.getTime() <= Date.now()) {
      return new Date(time.getTime() + 86400000)
    }
    return time
  })()
  const heroClock = formatClock(heroTime)
  const aligned =
    gyroActive && hasBearing &&
    (() => {
      const diff = Math.abs((((heading - bearing) % 360) + 360) % 360)
      return diff < 8 || diff > 352
    })()

  useEffect(() => {
    const tick = () => setCountdown(liveCountdown(heroTime))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [heroTime])

  useEffect(() => {
    if (!gyroActive) return

    type AbsOrientSensor = {
      quaternion: [number, number, number, number] | null
      start: () => void
      stop: () => void
      addEventListener: (type: string, fn: () => void) => void
      removeEventListener: (type: string, fn: () => void) => void
    }

    const AbsCtor = (
      window as Window & {
        AbsoluteOrientationSensor?: new (opts?: { frequency?: number }) => AbsOrientSensor
      }
    ).AbsoluteOrientationSensor

    if (typeof AbsCtor === 'function') {
      try {
        const sensor = new AbsCtor({ frequency: 30 })
        const onReading = () => {
          const q = sensor.quaternion
          if (!q) return
          const [, , z, w] = q
          let headingDeg = (Math.atan2(2 * w * z, 1 - 2 * z * z) * 180) / Math.PI
          headingDeg = ((headingDeg % 360) + 360) % 360
          setHeading(headingDeg)
          if (!draggingRef.current) {
            setDialRotation(-headingDeg)
          }
        }
        sensor.addEventListener('reading', onReading)
        sensor.start()
        return () => {
          try {
            sensor.removeEventListener('reading', onReading)
            sensor.stop()
          } catch {
            /* ignore */
          }
        }
      } catch {
        /* fall through to deviceorientation */
      }
    }

    const onOrient = (e: DeviceOrientationEvent) => {
      let compassDir = 0
      const webkitHeading = (e as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading
      if (typeof webkitHeading === 'number') {
        compassDir = webkitHeading
      } else if (e.alpha != null) {
        compassDir = (360 - e.alpha) % 360
      }
      setHeading(compassDir)
      if (!draggingRef.current) {
        setDialRotation(-compassDir)
      }
    }

    window.addEventListener('deviceorientation', onOrient, true)
    return () => {
      window.removeEventListener('deviceorientation', onOrient, true)
    }
  }, [gyroActive])

  const requestGyro = async () => {
    if (gyroActive) {
      setGyroActive(false)
      setGyroLabel('Compass paused')
      return
    }
    if (typeof DeviceOrientationEvent === 'undefined') {
      setGyroLabel('Compass sensor unavailable')
      return
    }
    const DOE = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<PermissionState>
    }
    try {
      if (typeof DOE.requestPermission === 'function') {
        const res = await DOE.requestPermission()
        if (res !== 'granted') {
          setGyroLabel('Gyro permission denied')
          setGyroActive(false)
          return
        }
      }
      setGyroActive(true)
      setGyroLabel('Live gyro active')
    } catch {
      setGyroActive(false)
      setGyroLabel('Compass sensor unavailable')
    }
  }

  const getCenterAngle = (clientX: number, clientY: number) => {
    const el = touchAreaRef.current
    if (!el) return 0
    const rect = el.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    return toDeg(Math.atan2(clientY - cy, clientX - cx))
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if (gyroActive) return
    draggingRef.current = true
    setDragging(true)
    dragStartRef.current = getCenterAngle(e.clientX, e.clientY) - dialRotation
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return
    setDialRotation(Math.round(getCenterAngle(e.clientX, e.clientY) - dragStartRef.current))
  }

  const onPointerUp = () => {
    draggingRef.current = false
    setDragging(false)
  }

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

  const rows: PrayerRowKey[] = ['tahajjud', 'fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']

  return (
    <div className="flex flex-col gap-5 w-full">
      {/* Location banner */}
      <section className="san-qibla-banner">
        <div className="san-qibla-banner-glow" aria-hidden="true" />
        <div className="flex items-center justify-between pb-3 border-b border-[color-mix(in_srgb,var(--san-outline-variant)_20%,transparent)]">
          <div className="flex items-start gap-2.5 min-w-0 flex-1 pr-2">
            <div className="w-9 h-9 rounded-2xl bg-[var(--san-container)] flex items-center justify-center text-[var(--san-primary)]">
              <MsIcon name="near_me" className="text-[20px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h1 className="text-[17px] font-bold text-[var(--san-on-surface)] leading-tight">
                  {geoLocation ? 'Your location' : geoError ? 'Location unavailable' : 'Detecting location…'}
                </h1>
                <span
                  className={`w-2 h-2 rounded-full flex-shrink-0 ${
                    geoLocation ? 'bg-[var(--san-primary)] animate-pulse' : 'bg-[var(--san-secondary)]'
                  }`}
                  title={geoLocation ? 'Location connected' : 'Locating'}
                />
              </div>
              <p className="text-[11px] text-[var(--san-on-surface-variant)] leading-snug mt-1 break-words">{cityLabel}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Refresh geolocation"
            className="san-qibla-icon-btn"
            onClick={onRefreshLocation}
          >
            <MsIcon name="my_location" className="text-[18px]" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between py-2 px-3 rounded-2xl bg-[color-mix(in_srgb,var(--san-container-high)_80%,transparent)] border border-[color-mix(in_srgb,var(--san-outline-variant)_20%,transparent)]">
          <div className="flex items-center gap-2 min-w-0">
            <MsIcon name="bedtime" className="text-[20px] text-[var(--san-secondary)] flex-shrink-0" />
            <div className="truncate">
              <span className="text-[13px] text-[var(--san-secondary)] font-bold block truncate">
                {hijriLabel}
              </span>
              <span className="text-[11px] text-[var(--san-on-surface-variant)] block truncate">
                {gregorianLabel}
              </span>
            </div>
          </div>
          <span className="san-arabic text-[15px] text-[var(--san-secondary)] font-semibold shrink-0 pl-2">
            تقويم هجري
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <span className="san-qibla-chip">
            <MsIcon name="verified" className="text-[14px] text-[var(--san-primary)]" />
            {conventionMeta.label.split('(')[0].trim()}
          </span>
          <span className="san-qibla-chip">
            <MsIcon name="balance" className="text-[14px] text-[var(--san-secondary)]" />
            Asr: {asrSchool === 'Hanafi' ? "Hanafi (2×)" : "Shafi'i (1×)"}
          </span>
        </div>
      </section>

      {/* Compass astrolabe */}
      <section className="san-qibla-compass">
        <div className="w-full flex items-center justify-between mb-3 z-10 relative">
          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full border ${
              aligned
                ? 'bg-[color-mix(in_srgb,var(--san-secondary)_20%,transparent)] border-[color-mix(in_srgb,var(--san-secondary)_40%,transparent)] text-[var(--san-secondary)]'
                : 'bg-[color-mix(in_srgb,var(--san-primary-container)_20%,transparent)] border-[color-mix(in_srgb,var(--san-primary)_30%,transparent)] text-[var(--san-primary)]'
            }`}
          >
            <MsIcon name="explore" className="text-[15px] animate-pulse" />
            <span className="text-[11px] font-semibold">
              {!hasBearing ? 'Location needed' : aligned ? 'Aligned with Kaaba' : gyroActive ? 'Aligning Kaaba' : 'Qibla bearing'}
            </span>
          </div>
          <div className="flex items-center gap-1 text-[var(--san-secondary)]">
            <MsIcon name="distance" className="text-[16px]" />
            <span className="text-[12px] font-medium">
              {distanceKm != null ? `${distanceKm.toLocaleString()} km to Makkah` : '— km to Makkah'}
            </span>
          </div>
        </div>

        <div
          ref={touchAreaRef}
          className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center select-none my-1 mx-auto touch-none"
          id="astrolabe-touch-area"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[color-mix(in_srgb,var(--san-primary)_10%,transparent)] via-[color-mix(in_srgb,var(--san-secondary)_15%,transparent)] to-transparent blur-2xl" />
          <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 280 280">
            <defs>
              <linearGradient id="astroGrad-qibla" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#2fe59a" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#e9c349" stopOpacity="0.6" />
              </linearGradient>
            </defs>
            <polygon
              fill="none"
              opacity="0.3"
              points="140,22 173,55 218,55 218,100 258,140 218,180 218,225 173,225 140,258 107,225 62,225 62,180 22,140 62,100 62,55 107,55"
              stroke="url(#astroGrad-qibla)"
              strokeWidth="0.8"
            />
            <circle cx="140" cy="140" r="130" fill="none" stroke="#3c4a40" strokeDasharray="3 6" strokeWidth="1.2" />
            <circle cx="140" cy="140" r="114" fill="none" opacity="0.4" stroke="#2fe59a" strokeWidth="0.75" />
            <circle cx="140" cy="140" r="95" fill="none" opacity="0.5" stroke="#e9c349" strokeDasharray="2 8" strokeWidth="1" />
          </svg>

          <div
            className={`relative w-56 h-56 rounded-full bg-[color-mix(in_srgb,var(--san-container-high)_70%,transparent)] backdrop-blur-md flex items-center justify-center border border-[color-mix(in_srgb,var(--san-outline-variant)_40%,transparent)] shadow-[inset_0_0_30px_rgba(0,0,0,0.85)] ${
              dragging ? '' : 'san-compass-transition'
            }`}
            data-dragging={dragging ? 'true' : 'false'}
            style={{ transform: `rotate(${dialRotation}deg)` }}
          >
            <span className="absolute top-2.5 text-[11px] font-bold text-[var(--san-primary)] tracking-widest">N</span>
            <span className="absolute bottom-2.5 text-[11px] font-bold text-[var(--san-on-surface-variant)]">S</span>
            <span className="absolute right-3 text-[11px] font-bold text-[var(--san-on-surface-variant)]">E</span>
            <span className="absolute left-3 text-[11px] font-bold text-[var(--san-on-surface-variant)]">W</span>

            {hasBearing && <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
              style={{ transform: `rotate(${bearing}deg)` }}
            >
              <div className="h-full w-0.5 bg-gradient-to-t from-transparent via-[color-mix(in_srgb,var(--san-primary)_40%,transparent)] to-[var(--san-secondary)] relative">
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-8 h-8 rounded-xl bg-[var(--san-container-lowest)] flex items-center justify-center border border-[var(--san-secondary)] san-gold-glow">
                  <MsIcon name="apartment" className="text-[20px] text-[var(--san-secondary)]" />
                </div>
              </div>
            </div>}

            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="h-32 w-1 rounded-full bg-gradient-to-t from-red-400/80 via-[var(--san-primary)] to-[var(--san-primary)] opacity-60" />
            </div>

            <div className="relative w-28 h-28 rounded-full bg-[var(--san-container-lowest)] flex flex-col items-center justify-center z-10 border border-[color-mix(in_srgb,var(--san-outline-variant)_50%,transparent)] shadow-[0_0_25px_rgba(0,0,0,0.95)]">
              <span className="text-3xl font-bold text-[var(--san-primary)] leading-none tracking-tight">
                {hasBearing ? `${Math.round(bearing)}°` : '—°'}
              </span>
              <span className="text-[10px] text-[var(--san-secondary)] font-semibold tracking-wider uppercase mt-1">
                {hasBearing ? `${cardinal} · Makkah` : 'Location needed'}
              </span>
              <span className="san-arabic text-xs text-[var(--san-on-surface-variant)] leading-none pt-0.5">
                اتجاه القبلة
              </span>
            </div>
          </div>
        </div>

        <div className="w-full flex items-center justify-between pt-3 mt-1 border-t border-[color-mix(in_srgb,var(--san-outline-variant)_20%,transparent)]">
          <button type="button" className="flex items-center gap-1.5 text-xs text-[var(--san-on-surface)]" onClick={() => void requestGyro()}>
            <span
              className={`w-2 h-2 rounded-full ${
                gyroActive ? 'bg-[var(--san-primary)] animate-ping' : 'bg-[var(--san-outline-variant)]'
              }`}
            />
            <span className="text-[12px] font-medium">{gyroLabel}</span>
          </button>
          <div className="flex items-center gap-2">
            <button type="button" className="san-qibla-chip" onClick={() => setArOpen(true)}>
              <MsIcon name="explore" className="text-[15px] text-[var(--san-primary)]" />
              Guide
            </button>
            <button
              type="button"
              aria-label="Calibrate compass"
              className="san-qibla-icon-btn !w-8 !h-8"
              onClick={() => setDialRotation(0)}
            >
              <MsIcon name="tune" className="text-[16px]" />
            </button>
          </div>
        </div>

        {arOpen ? (
          <div className="absolute inset-0 z-30 rounded-3xl bg-[color-mix(in_srgb,var(--san-container-lowest)_92%,transparent)] backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="w-16 h-16 rounded-full bg-[color-mix(in_srgb,var(--san-primary)_20%,transparent)] flex items-center justify-center text-[var(--san-primary)] mb-3">
              <MsIcon name="explore" className="text-3xl" />
            </div>
            <h3 className="text-base font-bold text-[var(--san-on-surface)]">Qibla guide</h3>
            <p className="text-xs text-[var(--san-on-surface-variant)] max-w-xs mt-1">
              Hold your device upright and pan toward{' '}
              <span className="text-[var(--san-secondary)] font-bold">
                {Math.round(bearing)}° {cardinal}
              </span>{' '}
              to face the Kaaba.
            </p>
            <button type="button" className="san-cta mt-4 !max-w-[200px]" onClick={() => setArOpen(false)}>
              Close guide
            </button>
          </div>
        ) : null}
      </section>

      {/* Prayer horizon */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-[18px] font-bold text-[var(--san-on-surface)]">Prayer Times Horizon</h2>
            <p className="text-[11px] text-[var(--san-on-surface-variant)]">
              {timezone} · {nextPrayerLeft ? `Next in ${nextPrayerLeft}` : 'Awqat'}
            </p>
          </div>
          <span className="san-arabic text-xl text-[var(--san-primary)] font-bold">مواقيت الصلاة</span>
        </div>

        <div className="san-qibla-hero">
          <div className="relative flex items-center justify-between pb-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[var(--san-primary-container)] via-[var(--san-primary)] to-[var(--san-secondary)] flex items-center justify-center text-[var(--san-on-primary)] shadow-[0_0_20px_rgba(47,229,154,0.45)] flex-shrink-0">
                <MsIcon name={PRAYER_META[nextKey].icon} className="text-[24px]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[19px] font-bold text-[var(--san-on-surface)]">
                    {PRAYER_META[nextKey].name}
                  </span>
                  {prayerTimings && <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--san-primary)] text-[var(--san-on-primary)] font-bold tracking-wider animate-pulse">
                    UPCOMING
                  </span>}
                </div>
                <p className="text-[12px] text-[var(--san-secondary)] font-semibold pt-0.5 truncate">
                  {PRAYER_META[nextKey].sub}
                </p>
              </div>
            </div>
            <div className="text-right flex-shrink-0">
              <span className="text-3xl font-bold text-[var(--san-primary)] tracking-tight block">
                {heroClock.time}
              </span>
              <span className="text-[11px] text-[var(--san-primary)] font-semibold block">{heroClock.ampm}</span>
              <span className="san-arabic text-lg text-[var(--san-secondary)] leading-none">
                {HERO_ARABIC[nextPrayerName] || PRAYER_META[nextKey].arabic}
              </span>
            </div>
          </div>
          <div className="pt-3 border-t border-[color-mix(in_srgb,var(--san-outline-variant)_30%,transparent)] flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <MsIcon name="timer" className="text-[18px] text-[var(--san-primary)]" />
              <div className="flex items-center gap-1 text-xs">
                <span className="text-[var(--san-on-surface-variant)]">Remaining:</span>
                <span className="font-mono text-sm text-[var(--san-primary)] font-bold tracking-wider">
                  {countdown}
                </span>
              </div>
            </div>
            <button
              type="button"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-semibold transition-colors ${
                adhanPlaying
                  ? 'bg-[var(--san-secondary)] text-[var(--san-on-secondary)] border-transparent'
                  : 'bg-[var(--san-container-lowest)] text-[var(--san-secondary)] border-[color-mix(in_srgb,var(--san-secondary)_20%,transparent)]'
              }`}
              onClick={() => {
                if (!soundEnabled) onToggleSound()
                setAdhanPlaying(true)
                playAdhanChime()
                window.setTimeout(() => setAdhanPlaying(false), 3800)
              }}
            >
              <MsIcon name={adhanPlaying ? 'pause' : 'play_arrow'} className="text-[16px]" />
              Play chime
            </button>
          </div>
        </div>

        {rows.map((key) => {
          const meta = PRAYER_META[key]
          const t = times[key]
          const isNext = key === nextKey
          const muted = key === 'tahajjud' || key === 'sunrise'
          const asrBadge =
            key === 'asr'
              ? asrSchool === 'Hanafi'
                ? 'Hanafi Mithl 2'
                : "Shafi'i Mithl 1"
              : meta.badge
          return (
            <div
              key={key}
              className={`san-qibla-row ${isNext ? 'san-qibla-row-active' : ''} ${muted && !isNext ? 'opacity-75' : ''}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    isNext
                      ? 'bg-[var(--san-container-high)] text-[var(--san-primary)]'
                      : 'bg-[var(--san-container-high)] text-[var(--san-on-surface-variant)]'
                  }`}
                >
                  <MsIcon name={meta.icon} className="text-[20px]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[15px] font-medium text-[var(--san-on-surface)]">{meta.name}</span>
                    {asrBadge ? (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--san-container-high)] text-[var(--san-on-surface-variant)] font-medium">
                        {asrBadge}
                      </span>
                    ) : null}
                  </div>
                  <span className="text-[11px] text-[var(--san-on-surface-variant)] block truncate">{meta.sub}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <div className="text-right">
                  <span className="text-[15px] font-semibold text-[var(--san-on-surface)] block">
                    {formatAmPm(t)}
                  </span>
                  <span className="san-arabic text-xs text-[var(--san-on-surface-variant)] block leading-tight">
                    {meta.arabic}
                  </span>
                </div>
              </div>
            </div>
          )
        })}
      </section>

      {/* Calculation preferences */}
      <section className="san-card flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MsIcon name="tune" className="text-[20px] text-[var(--san-primary)]" />
            <span className="text-[16px] font-semibold text-[var(--san-on-surface)]">Sunni calculation</span>
          </div>
          <span className="text-xs text-[var(--san-secondary)] font-semibold">Consensus</span>
        </div>
        <p className="text-[12px] text-[var(--san-on-surface-variant)]">
          Times from Aladhan using your GPS and selected convention.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <label className="p-3 rounded-2xl bg-[var(--san-container)] border border-[color-mix(in_srgb,var(--san-outline-variant)_20%,transparent)] flex flex-col gap-1">
            <span className="text-[11px] text-[var(--san-on-surface-variant)] flex items-center justify-between">
              Convention
              <MsIcon name="verified" className="text-[15px] text-[var(--san-primary)]" />
            </span>
            <select
              className="san-qibla-select"
              value={convention}
              onChange={(e) => onConventionChange(e.target.value as PrayerConvention)}
            >
              {PRAYER_CONVENTIONS.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
            <span className="text-[10px] text-[var(--san-on-surface-variant)]">{conventionMeta.note}</span>
          </label>
          <label className="p-3 rounded-2xl bg-[var(--san-container)] border border-[color-mix(in_srgb,var(--san-outline-variant)_20%,transparent)] flex flex-col gap-1">
            <span className="text-[11px] text-[var(--san-on-surface-variant)] flex items-center justify-between">
              Asr jurisprudence
              <MsIcon name="balance" className="text-[15px] text-[var(--san-secondary)]" />
            </span>
            <select
              className="san-qibla-select"
              value={asrSchool}
              onChange={(e) => onAsrSchoolChange(e.target.value as AsrSchool)}
            >
              <option value="Shafii">Shafi&apos;i / Maliki / Hanbali</option>
              <option value="Hanafi">Hanafi (double shadow)</option>
            </select>
            <span className="text-[10px] text-[var(--san-on-surface-variant)]">
              {asrSchool === 'Hanafi' ? 'Mithl 2 (double shadow)' : 'Mithl 1 (shadow = object)'}
            </span>
          </label>
          <div className="p-3 rounded-2xl bg-[var(--san-container)] border border-[color-mix(in_srgb,var(--san-outline-variant)_20%,transparent)]">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-[var(--san-on-surface-variant)]">Pre-Iftar reminder</span>
              <MsIcon name="notifications" className="text-[15px] text-[var(--san-primary)]" />
            </div>
            <span className="text-xs text-[var(--san-on-surface)] font-semibold">15 min before Maghrib</span>
            <span className="text-[10px] text-[var(--san-secondary)] block">Evening dhikr window</span>
          </div>
          <div className="p-3 rounded-2xl bg-[var(--san-container)] border border-[color-mix(in_srgb,var(--san-outline-variant)_20%,transparent)]">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-[var(--san-on-surface-variant)]">High latitude</span>
              <MsIcon name="public" className="text-[15px] text-[var(--san-on-surface-variant)]" />
            </div>
            <span className="text-xs text-[var(--san-on-surface)] font-semibold">Angle-based</span>
            <span className="text-[10px] text-[var(--san-on-surface-variant)] block">Auto-adjusted by API</span>
          </div>
        </div>
      </section>
    </div>
  )
}
