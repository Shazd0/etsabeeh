import { useEffect, useMemo, useState } from 'react'
import { MsIcon } from './MsIcon'
import type { DashboardStats, RecitationEvent, Zikr } from '../types'

type RangeKey = 'week' | 'month' | 'all'

const REFLECTION_NOTE_KEY = 'etsabeeh_reflection_note'

type HistoryTabProps = {
  dashboardStats: DashboardStats
  sevenDayBars: Array<{ label: string; value: number }>
  events: RecitationEvent[]
  zikrs: Zikr[]
  hijriMonth: number
  hijriDay: number
  dailyGoal?: number
  onExport?: () => void
}

function dayKeyFromTimestamp(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function computeBestStreak(dayKeys: Set<string>): number {
  if (dayKeys.size === 0) return 0
  const sorted = [...dayKeys].sort()
  let best = 1
  let current = 1
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = new Date(sorted[i - 1] + 'T12:00:00')
    const curr = new Date(sorted[i] + 'T12:00:00')
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000)
    if (diffDays === 1) {
      current += 1
      best = Math.max(best, current)
    } else if (diffDays > 1) {
      current = 1
    }
  }
  return best
}

function rangeStartMs(range: RangeKey): number | null {
  if (range === 'all') return null
  const now = Date.now()
  if (range === 'week') return now - 7 * 86400000
  return now - 30 * 86400000
}

export function HistoryTab({
  dashboardStats,
  sevenDayBars,
  events,
  zikrs,
  hijriMonth,
  hijriDay,
  dailyGoal = 1000,
  onExport,
}: HistoryTabProps) {
  const [range, setRange] = useState<RangeKey>('week')
  const [note, setNote] = useState(() => {
    try {
      return localStorage.getItem(REFLECTION_NOTE_KEY) || ''
    } catch {
      return ''
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(REFLECTION_NOTE_KEY, note)
    } catch {
      /* ignore quota */
    }
  }, [note])

  const weeklyMax = Math.max(...sevenDayBars.map((b) => b.value), 1)
  const lifetime =
    range === 'week'
      ? dashboardStats.weeklyTotal
      : range === 'month'
        ? dashboardStats.monthlyTotal
        : events.reduce((sum, e) => sum + e.amount, 0)

  const sacredMinutes = Math.max(0, Math.round(lifetime / 40))
  const isRamadan = hijriMonth === 9

  const activeDays = useMemo(() => {
    const set = new Set(events.map((e) => e.dayKey || dayKeyFromTimestamp(e.timestamp)))
    return set
  }, [events])

  const bestStreak = useMemo(() => computeBestStreak(activeDays), [activeDays])

  const consistencyCells = useMemo(() => {
    const cells: Array<{ key: string; done: boolean; today: boolean }> = []
    const today = new Date()
    for (let i = 29; i >= 0; i -= 1) {
      const d = new Date(today)
      d.setDate(today.getDate() - i)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      cells.push({
        key,
        done: activeDays.has(key),
        today: i === 0,
      })
    }
    return cells
  }, [activeDays])

  const distribution = useMemo(() => {
    const start = rangeStartMs(range)
    const byId = new Map<string, number>()
    for (const event of events) {
      if (start !== null && event.timestamp < start) continue
      byId.set(event.zikrId, (byId.get(event.zikrId) || 0) + event.amount)
    }
    return [...byId.entries()]
      .map(([id, amount]) => {
        const zikr = zikrs.find((z) => z.id === id)
        return { title: zikr?.title || 'Unknown', amount, category: zikr?.category || 'daily' }
      })
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6)
  }, [events, zikrs, range])

  const distMax = Math.max(...distribution.map((d) => d.amount), 1)

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="san-label text-[var(--san-secondary)]">Devotional Journey</p>
          <h2 className="text-xl font-bold text-[var(--san-on-surface)]">Spiritual Balance</h2>
        </div>
        <div className="san-segmented">
          {(['week', 'month', 'all'] as RangeKey[]).map((key) => (
            <button
              key={key}
              type="button"
              data-active={range === key}
              onClick={() => setRange(key)}
            >
              {key === 'week' ? 'Week' : key === 'month' ? 'Month' : 'All'}
            </button>
          ))}
        </div>
      </div>

      <div className="san-bento">
        <div className="san-metric">
          <span className="text-[10px] text-[var(--san-on-surface-variant)] flex items-center gap-1">
            <MsIcon name="touch_app" className="text-[14px]" />{' '}
            {range === 'week' ? 'Weekly Dhikr' : range === 'month' ? 'Monthly Dhikr' : 'Lifetime Dhikr'}
          </span>
          <strong>{lifetime.toLocaleString()}</strong>
          <span className="text-[10px] text-[var(--san-primary)] flex items-center gap-0.5">
            <MsIcon name="trending_up" className="text-[12px]" />
            {range === 'week' ? 'this week' : range === 'month' ? 'this month' : 'all time'}
          </span>
        </div>
        <div className="san-metric">
          <span className="text-[10px] text-[var(--san-on-surface-variant)] flex items-center gap-1">
            <MsIcon name="hourglass_top" className="text-[14px]" /> Sacred Time
          </span>
          <strong className="!text-[var(--san-secondary-fixed)]">~{sacredMinutes}m</strong>
          <span className="text-[10px] text-[var(--san-on-surface-variant)]">estimated</span>
        </div>
        <div className="san-metric">
          <span className="text-[10px] text-[var(--san-on-surface-variant)] flex items-center gap-1">
            <MsIcon name="nights_stay" className="text-[14px]" /> Active Streak
          </span>
          <strong>{dashboardStats.streak}</strong>
          <span className="text-[10px] text-[var(--san-on-surface-variant)]">days consistent</span>
        </div>
        <div className="san-metric">
          <span className="text-[10px] text-[var(--san-on-surface-variant)] flex items-center gap-1">
            <MsIcon name="military_tech" className="text-[14px]" /> Best Cadence
          </span>
          <strong className="!text-[var(--san-tertiary)]">{bestStreak}</strong>
          <span className="text-[10px] text-[var(--san-on-surface-variant)]">day peak streak</span>
        </div>
      </div>

      <div className="san-card">
        <div className="flex items-center justify-between mb-2">
          <h3 className="san-section-title">Weekly Cadence</h3>
          <span className="san-pill san-pill-primary">
            <MsIcon name="local_fire_department" fill className="text-[14px]" />
            Goal {Math.min(100, Math.round((dashboardStats.todayTotal / Math.max(1, dailyGoal)) * 100))}%
          </span>
        </div>
        <p className="text-[11px] text-[var(--san-on-surface-variant)] mb-2">
          Paced at ~{Math.round(dashboardStats.weeklyTotal / 7).toLocaleString()} recitations daily
        </p>
        <div className="san-bar-chart">
          {sevenDayBars.map((bar) => {
            const height = Math.max(8, Math.round((bar.value / weeklyMax) * 100))
            return (
              <div key={bar.label} className="san-bar-col">
                <span className="text-[9px] text-[var(--san-on-surface-variant)]">{bar.value || ''}</span>
                <div className="san-bar-track">
                  <div className="san-bar-fill" style={{ height: `${height}%` }} />
                </div>
                <small className="text-[10px] text-[var(--san-on-surface-variant)]">{bar.label}</small>
              </div>
            )
          })}
        </div>
      </div>

      <div className="san-card">
        <div className="flex items-center justify-between mb-3">
          <h3 className="san-section-title">
            {isRamadan ? 'Ramadan Tracker' : 'Last 30 Days'}
          </h3>
          {isRamadan && (
            <span className="text-[11px] text-[var(--san-secondary)]">
              Day {hijriDay} · last 30 calendar days
            </span>
          )}
        </div>
        <div className="san-ramadan-grid">
          {consistencyCells.map((cell, i) => (
            <div
              key={cell.key}
              className="san-ramadan-cell"
              data-done={cell.done}
              data-today={cell.today}
              title={`${cell.key}: ${cell.done ? 'done' : 'missed'}`}
              aria-label={`${cell.key}: ${cell.done ? 'done' : 'missed'}`}
              style={{ animationDelay: `${i * 8}ms` }}
            />
          ))}
        </div>
      </div>

      {distribution.length > 0 && (
        <div className="san-card">
          <h3 className="san-section-title mb-3">Dhikr Distribution</h3>
          <div className="flex flex-col gap-2.5">
            {distribution.map((row) => (
              <div key={row.title}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[var(--san-on-surface)] truncate font-medium">{row.title}</span>
                  <span className="text-[var(--san-primary)] font-semibold">{row.amount}</span>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--san-container-lowest)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[var(--san-primary-container)] to-[var(--san-secondary)]"
                    style={{ width: `${Math.round((row.amount / distMax) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="san-card">
        <h3 className="san-section-title mb-3">Spiritual Goal Badges</h3>
        <div className="flex flex-wrap gap-2">
          <span className="san-badge" data-earned={dashboardStats.streak >= 7}>
            <MsIcon name="military_tech" className="text-[14px]" /> 7-day streak
          </span>
          <span className="san-badge" data-earned={dashboardStats.todayTotal >= 100}>
            100 today
          </span>
          <span className="san-badge" data-earned={dashboardStats.monthlyTotal >= 1000}>
            1000 month
          </span>
          <span className="san-badge" data-earned={bestStreak >= 30}>
            30-day consistency
          </span>
          <span
            className="san-badge"
            data-earned={
              Boolean(dashboardStats.mostRecitedTitle) &&
              dashboardStats.mostRecitedTitle !== 'None yet'
            }
          >
            Most recited: {dashboardStats.mostRecitedTitle || '—'}
          </span>
        </div>
      </div>

      <div className="san-card san-card-low">
        <div className="flex items-center justify-between mb-2">
          <h3 className="san-section-title">Quiet Reflections</h3>
          {onExport && (
            <button
              type="button"
              className="san-pill san-pill-primary border-0 cursor-pointer"
              onClick={onExport}
            >
              <MsIcon name="download" className="text-[14px]" /> Export
            </button>
          )}
        </div>
        <textarea
          className="w-full min-h-[88px] rounded-lg bg-[var(--san-container-lowest)] border border-[var(--san-outline-variant)] text-[var(--san-on-surface)] text-sm p-3 font-inherit resize-y"
          placeholder="A private note for tonight's remembrance…"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
    </div>
  )
}
