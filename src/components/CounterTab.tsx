import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { MsIcon } from './MsIcon'
import type { Zikr } from '../types'

type CounterTabProps = {
  selectedZikr: Zikr | null
  zikrs: Zikr[]
  soundEnabled: boolean
  hapticsEnabled: boolean
  zenMode?: boolean
  autoAddEnabled?: boolean
  isCelebrating: boolean
  sessionTimeLabel: string
  streak: number
  volumeCountEnabled?: boolean
  voiceCountEnabled?: boolean
  voiceSupported?: boolean
  liveRoomActive?: boolean
  onSelectZikr: (id: string) => void
  onIncrement: () => void
  onDecrement: () => void
  onReset: () => void
  onAdvance: () => void
  advanceLabel?: string
  onToggleSound: () => void
  onToggleHaptics: () => void
  onToggleZen?: () => void
  onToggleAutoAdd?: () => void
  onToggleVolumeCount?: () => void
  onToggleVoiceCount?: () => void
  onOpenLiveRoom?: () => void
  onSpeak: () => void
  onGoLibrary: () => void
  onPointerDown?: (e: PointerEvent<HTMLElement>) => void
  onPointerUp?: (e: PointerEvent<HTMLElement>) => void
  stopPropagation?: (e: PointerEvent<HTMLElement>) => void
}

function beadCountForDisplay(zikr: Zikr): number {
  if (zikr.unlimited) return 33
  return Math.min(33, Math.max(1, zikr.target))
}

function cycleInfo(zikr: Zikr) {
  const cycleSize = zikr.target === 99 || zikr.target === 100 ? 33 : Math.min(33, Math.max(1, zikr.target))
  const totalCycles = zikr.unlimited ? 3 : Math.max(1, Math.ceil(zikr.target / cycleSize))
  const currentCycle = zikr.unlimited
    ? (Math.floor(zikr.count / cycleSize) % totalCycles) + 1
    : Math.min(totalCycles, Math.floor(zikr.count / cycleSize) + 1)
  const inCycle = zikr.count % cycleSize || (zikr.count > 0 && zikr.count % cycleSize === 0 ? cycleSize : zikr.count % cycleSize)
  return { cycleSize, totalCycles, currentCycle, inCycle: zikr.count === 0 ? 0 : inCycle }
}

function resolveNextZikr(selected: Zikr, zikrs: Zikr[]): Zikr | null {
  const counterMode = zikrs.filter((z) => z.mode !== 'reader')
  if (selected.groupId) {
    const group = counterMode.filter((z) => z.groupId === selected.groupId)
    const gIdx = group.findIndex((z) => z.id === selected.id)
    if (gIdx >= 0 && gIdx < group.length - 1) {
      return group[gIdx + 1] ?? null
    }
  }
  if (counterMode.length === 0) return null
  const index = counterMode.findIndex((z) => z.id === selected.id)
  if (index < 0) return counterMode[0] ?? null
  const next = counterMode[(index + 1) % counterMode.length]
  return next && next.id !== selected.id ? next : null
}

export function CounterTab({
  selectedZikr,
  zikrs,
  soundEnabled,
  hapticsEnabled,
  zenMode = false,
  autoAddEnabled = false,
  isCelebrating,
  sessionTimeLabel,
  streak,
  volumeCountEnabled = false,
  voiceCountEnabled = false,
  voiceSupported = false,
  liveRoomActive = false,
  onSelectZikr,
  onIncrement,
  onDecrement,
  onReset,
  onAdvance,
  advanceLabel,
  onToggleSound,
  onToggleHaptics,
  onToggleZen,
  onToggleAutoAdd,
  onToggleVolumeCount,
  onToggleVoiceCount,
  onOpenLiveRoom,
  onSpeak,
  onGoLibrary,
  onPointerDown,
  onPointerUp,
  stopPropagation,
}: CounterTabProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const pickerRef = useRef<HTMLDivElement | null>(null)
  const counterZikrs = useMemo(
    () => zikrs.filter((z) => z.mode !== 'reader'),
    [zikrs],
  )

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    const onDoc = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDoc)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDoc)
    }
  }, [menuOpen])

  if (!selectedZikr) {
    return (
      <div className="san-empty san-card">
        <MsIcon name="radio_button_checked" className="text-4xl text-[var(--san-primary)]" />
        <p className="mt-3 text-[var(--san-on-surface)] font-semibold">No dhikr selected</p>
        <p className="text-sm mt-1">Open the library to choose a remembrance.</p>
        <button type="button" className="san-cta" style={{ maxWidth: 220, marginInline: 'auto' }} onClick={onGoLibrary}>
          Browse Library
        </button>
      </div>
    )
  }

  const beads = beadCountForDisplay(selectedZikr)
  const cycle = cycleInfo(selectedZikr)
  const progressPct = selectedZikr.unlimited
    ? selectedZikr.count <= 0
      ? 0
      : (() => {
          const loop = selectedZikr.count % beads
          return ((loop === 0 ? beads : loop) / beads) * 100
        })()
    : Math.min(100, (selectedZikr.count / Math.max(1, selectedZikr.target)) * 100)
  const arcCirc = 2 * Math.PI * 102
  const arcOffset = arcCirc - (arcCirc * progressPct) / 100
  const filledBeads = selectedZikr.unlimited
    ? selectedZikr.count % beads || (selectedZikr.count > 0 ? beads : 0)
    : Math.min(beads, selectedZikr.count % beads || (selectedZikr.count > 0 && selectedZikr.count % beads === 0 ? beads : selectedZikr.count % beads))

  const nextZikr = resolveNextZikr(selectedZikr, zikrs)

  return (
    <div
      className={`flex flex-col gap-3 w-full relative ${menuOpen ? 'overflow-visible' : 'overflow-x-hidden'}`}
      data-zen={zenMode}
    >
      {isCelebrating && (
        <div className="san-celebration-toast" role="status">
          مَاشَاءَ ٱللَّٰه — Target complete
        </div>
      )}

      {/* Ambient glow */}
      <div className="absolute top-8 left-1/2 -translate-x-1/2 w-[340px] h-[340px] rounded-full bg-gradient-to-b from-[color-mix(in_srgb,var(--san-primary-container)_20%,transparent)] to-transparent blur-[70px] animate-sacred-pulse pointer-events-none -z-0" />

      {menuOpen ? (
        <button
          type="button"
          aria-label="Close dhikr list"
          className="san-zikr-picker-backdrop"
          data-counter-control="true"
          onClick={() => setMenuOpen(false)}
          onPointerDown={stopPropagation}
        />
      ) : null}

      {/* Top ritual bar */}
      <section
        className={`flex flex-col gap-2 relative san-zen-chrome ${menuOpen ? 'z-[70]' : 'z-10'}`}
        data-counter-control="true"
        onPointerDown={stopPropagation}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="relative" ref={pickerRef}>
            <button
              type="button"
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[color-mix(in_srgb,var(--san-container-low)_90%,transparent)] border border-[color-mix(in_srgb,var(--san-primary)_25%,transparent)] text-[var(--san-on-surface)] shadow-lg"
              aria-expanded={menuOpen}
              aria-haspopup="listbox"
              onClick={() => setMenuOpen((v) => !v)}
            >
              <span className="w-2 h-2 rounded-full bg-[var(--san-primary)] shadow-[0_0_8px_var(--san-primary)]" />
              <span className="text-xs font-semibold tracking-wide truncate max-w-[140px]">
                {selectedZikr.title}
              </span>
              <MsIcon name="unfold_more" className="text-[15px] text-[var(--san-secondary)]" />
            </button>
            {menuOpen && (
              <div
                className="san-zikr-picker-panel"
                role="listbox"
                aria-label="Choose dhikr"
                data-counter-control="true"
                onPointerDown={stopPropagation}
                onWheel={(e) => e.stopPropagation()}
              >
                {counterZikrs.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-[var(--san-on-surface-variant)]">
                    No counter dhikr yet — add some from the library.
                  </p>
                ) : (
                  counterZikrs.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={item.id === selectedZikr.id}
                      className={`san-zikr-picker-item ${
                        item.id === selectedZikr.id ? 'san-zikr-picker-item-active' : ''
                      }`}
                      onClick={() => {
                        onSelectZikr(item.id)
                        setMenuOpen(false)
                      }}
                    >
                      <span className="truncate font-medium">{item.title}</span>
                      <span className="san-arabic text-sm opacity-80 shrink-0 max-w-[45%] truncate text-right" dir="rtl">
                        {item.arabic}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 bg-[color-mix(in_srgb,var(--san-container-low)_80%,transparent)] border border-[color-mix(in_srgb,var(--san-outline-variant)_30%,transparent)] rounded-full p-1 san-zen-secondary">
            <button
              type="button"
              aria-label="Haptics"
              className={`w-7 h-7 rounded-full flex items-center justify-center border-0 cursor-pointer ${
                hapticsEnabled
                  ? 'text-[var(--san-primary)] bg-[var(--san-container-high)] shadow-[0_0_8px_rgba(120,255,187,0.3)]'
                  : 'text-[var(--san-on-surface-variant)] bg-transparent'
              }`}
              onClick={onToggleHaptics}
            >
              <MsIcon name="vibration" className="text-[15px]" />
            </button>
            <button
              type="button"
              aria-label="Sound"
              className={`w-7 h-7 rounded-full flex items-center justify-center border-0 cursor-pointer ${
                soundEnabled
                  ? 'text-[var(--san-primary)] bg-[var(--san-container-high)]'
                  : 'text-[var(--san-on-surface-variant)] bg-transparent'
              }`}
              onClick={onToggleSound}
            >
              <MsIcon name={soundEnabled ? 'volume_up' : 'volume_off'} className="text-[15px]" />
            </button>
            {onToggleAutoAdd && (
              <button
                type="button"
                aria-label={autoAddEnabled ? 'Auto-count running' : 'Auto-count'}
                aria-pressed={autoAddEnabled}
                className={`w-7 h-7 rounded-full flex items-center justify-center border-0 cursor-pointer relative ${
                  autoAddEnabled
                    ? 'text-[var(--san-primary)] bg-[var(--san-container-high)]'
                    : 'text-[var(--san-on-surface-variant)] bg-transparent'
                }`}
                onClick={onToggleAutoAdd}
              >
                <MsIcon name="timer" className="text-[15px]" />
                {autoAddEnabled ? (
                  <span
                    className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[var(--san-primary)] animate-pulse"
                    aria-hidden
                  />
                ) : null}
              </button>
            )}
            <button
              type="button"
              aria-label="Zen mode"
              className={`w-7 h-7 rounded-full flex items-center justify-center border-0 cursor-pointer ${
                zenMode
                  ? 'text-[var(--san-secondary)]'
                  : 'text-[var(--san-on-surface-variant)]'
              }`}
              onClick={onToggleZen}
            >
              <MsIcon name="bedtime" fill={zenMode} className="text-[15px]" />
            </button>
          </div>
        </div>

        {/* Feature chips: Live · Voice · Volume */}
        <div className="san-counter-feat-row san-zen-secondary">
          {onOpenLiveRoom ? (
            <button
              type="button"
              className="san-counter-feat-chip"
              data-active={liveRoomActive}
              onClick={onOpenLiveRoom}
            >
              <MsIcon name="groups" className="text-[15px]" />
              Live
            </button>
          ) : null}
          {onToggleVoiceCount ? (
            <button
              type="button"
              className="san-counter-feat-chip"
              data-active={voiceCountEnabled}
              disabled={!voiceSupported}
              title={
                voiceSupported
                  ? selectedZikr.transliteration
                    ? `Listens for ${selectedZikr.transliteration}`
                    : 'Say the selected phrase to count'
                  : 'Voice not supported here'
              }
              onClick={onToggleVoiceCount}
            >
              <MsIcon name="mic" className="text-[15px]" fill={voiceCountEnabled} />
              Voice
            </button>
          ) : null}
          {onToggleVolumeCount ? (
            <button
              type="button"
              className="san-counter-feat-chip"
              data-active={volumeCountEnabled}
              title="Volume + counts as a bead"
              onClick={onToggleVolumeCount}
            >
              <MsIcon name="volume_up" className="text-[15px]" />
              Vol+
            </button>
          ) : null}
        </div>

        {/* Cycle strip */}
        <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[color-mix(in_srgb,var(--san-container-low)_70%,transparent)] border border-[color-mix(in_srgb,var(--san-primary)_15%,transparent)]">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 san-zen-cycle-dots">
              {Array.from({ length: Math.min(3, cycle.totalCycles) }).map((_, i) => (
                <span
                  key={i}
                  className={`rounded-full ${
                    i < cycle.currentCycle
                      ? 'w-2.5 h-2.5 bg-[var(--san-primary)] ring-2 ring-[color-mix(in_srgb,var(--san-primary)_30%,transparent)] shadow-[0_0_8px_var(--san-primary)]'
                      : 'w-2 h-2 bg-[var(--san-container-highest)] border border-[var(--san-outline-variant)]'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs text-[var(--san-on-surface)] font-semibold">
              {selectedZikr.unlimited
                ? `Cycle ${cycle.currentCycle}`
                : `Cycle ${cycle.currentCycle} of ${cycle.totalCycles}`}
            </span>
            <span className="text-[11px] text-[var(--san-on-surface-variant)] san-zen-cycle-extra">
              • {selectedZikr.unlimited ? '∞' : selectedZikr.target} target
            </span>
          </div>
          {nextZikr && (
            <span className="flex items-center gap-1 text-[var(--san-secondary)] text-[11px] font-medium truncate max-w-[110px] san-zen-cycle-extra">
              <MsIcon name="auto_awesome" fill className="text-[13px]" />
              {nextZikr.title} next
            </span>
          )}
        </div>
      </section>

      {/* Arabic display */}
      <section className="flex flex-col items-center text-center mt-1 relative z-[1]">
        <div className="w-5 h-5 mb-1 text-[color-mix(in_srgb,var(--san-secondary)_70%,transparent)] animate-slow-spin san-zen-secondary">
          <svg className="w-full h-full fill-current" viewBox="0 0 24 24">
            <path d="M12 2l2.3 4.7 5.1.8-3.7 3.6.9 5.1-4.6-2.4-4.6 2.4.9-5.1-3.7-3.6 5.1-.8L12 2zm0 4.1l-1.4 2.8-3 .5 2.2 2.1-.5 3 2.7-1.4 2.7 1.4-.5-3 2.2-2.1-3-.5L12 6.1z" />
          </svg>
        </div>
        <h1
          className="san-arabic-display text-emerald-gold-shimmer drop-shadow-[0_0_25px_rgba(120,255,187,0.5)]"
          dir="rtl"
        >
          {selectedZikr.arabic || 'ذِكْر'}
        </h1>
        <div className="font-semibold text-base text-[var(--san-on-surface)] tracking-wider mt-1">
          {selectedZikr.transliteration || selectedZikr.title}
        </div>
        <p className="text-xs text-[var(--san-on-surface-variant)] italic max-w-[320px] leading-snug mt-0.5 san-zen-secondary">
          {selectedZikr.meaning ? `"${selectedZikr.meaning}"` : ''}
        </p>
      </section>

      {/* Central orb */}
      <section
        className="relative flex flex-col items-center justify-center my-2 z-[1]"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <div className="san-counter-orb-wrap">
          <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" viewBox="0 0 300 300">
            <circle cx="150" cy="150" r="132" fill="none" stroke="rgba(233,195,73,0.15)" strokeDasharray="2 4" strokeWidth="1.5" />
            <circle cx="150" cy="150" r="114" fill="none" stroke="rgba(120,255,187,0.12)" strokeWidth="1" />
            {Array.from({ length: beads }).map((_, i) => {
              const angle = (i / beads) * Math.PI * 2 - Math.PI / 2
              const cx = 150 + Math.cos(angle) * 132
              const cy = 150 + Math.sin(angle) * 132
              const lit = i < filledBeads
              return (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={lit ? 4.5 : 3.2}
                  fill={lit ? 'var(--san-primary)' : 'var(--san-container-highest)'}
                  stroke={lit ? 'color-mix(in srgb, var(--san-primary) 50%, white)' : 'var(--san-outline-variant)'}
                  strokeWidth="0.8"
                  style={lit ? { filter: 'drop-shadow(0 0 4px var(--san-primary))' } : undefined}
                />
              )
            })}
          </svg>
          <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 300 300">
            <circle cx="150" cy="150" r="102" fill="none" stroke="rgba(36,54,48,0.5)" strokeWidth="6" />
            <circle
              cx="150"
              cy="150"
              r="102"
              fill="none"
              stroke="url(#celestialMintGradient)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={arcCirc}
              strokeDashoffset={arcOffset}
              className="transition-all duration-200 ease-out"
            />
            <defs>
              <linearGradient id="celestialMintGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#2fe59a" />
                <stop offset="70%" stopColor="#78ffbb" />
                <stop offset="100%" stopColor="#ffe088" />
              </linearGradient>
            </defs>
          </svg>

          <button
            type="button"
            className="san-counter-orb-btn"
            data-counter-control="true"
            aria-label="Tap to count"
            onPointerDown={stopPropagation}
            onPointerUp={stopPropagation}
            onClick={(e) => {
              e.stopPropagation()
              onIncrement()
            }}
          >
            <div className="absolute inset-2 rounded-full bg-gradient-to-b from-[color-mix(in_srgb,var(--san-primary)_20%,transparent)] to-transparent pointer-events-none" />
            <div className="absolute inset-3 rounded-full border border-[color-mix(in_srgb,var(--san-secondary)_30%,transparent)] pointer-events-none" />
            <div className="absolute top-2.5 w-2 h-2 rounded-full bg-[var(--san-secondary)] shadow-[0_0_10px_#ffe088]" />
            <div className="relative z-10 flex flex-col items-center">
              <span className="text-5xl font-bold tracking-tight leading-none text-[var(--san-primary)] drop-shadow-[0_0_20px_rgba(120,255,187,0.7)]">
                {selectedZikr.count}
              </span>
              <div className="flex items-center gap-1 mt-1.5">
                <span className="text-[10px] text-[var(--san-on-surface-variant)] font-bold uppercase tracking-wider">
                  OF
                </span>
                <span className="text-sm text-[var(--san-secondary)] font-bold">
                  {selectedZikr.unlimited ? '∞' : selectedZikr.target}
                </span>
              </div>
            </div>
          </button>
        </div>

        <div className="san-counter-controls san-zen-secondary" data-counter-control="true" onPointerDown={stopPropagation}>
          <button type="button" className="san-ctrl-btn" aria-label="Decrement" onClick={onDecrement}>
            <MsIcon name="remove" className="text-[22px]" />
          </button>
          <button type="button" className="san-ctrl-btn" aria-label="Reset" onClick={onReset}>
            <MsIcon name="restart_alt" className="text-[20px]" />
          </button>
          <button type="button" className="san-ctrl-btn primary" aria-label="Increment" onClick={onIncrement}>
            <MsIcon name="add" className="text-[26px]" />
          </button>
          <button type="button" className="san-ctrl-btn" aria-label={advanceLabel || 'Next dhikr'} title={advanceLabel || 'Next dhikr'} onClick={onAdvance}>
            <MsIcon name="skip_next" className="text-[22px]" />
          </button>
          <button type="button" className="san-ctrl-btn" aria-label="Play sound" onClick={onSpeak}>
            <MsIcon name="volume_up" className="text-[20px]" />
          </button>
        </div>
        {advanceLabel && (
          <button type="button" className="san-cta mt-3" onClick={onAdvance}>
            {advanceLabel}
            <MsIcon name="arrow_forward" className="text-[18px]" />
          </button>
        )}
      </section>

      {/* Today's devotion footer */}
      <footer className="san-card san-card-low flex items-center justify-between relative z-10 mt-1 san-zen-secondary">
        <div className="flex items-center gap-2">
          <MsIcon name="local_fire_department" fill className="text-[var(--san-secondary)] text-[20px]" />
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[var(--san-on-surface-variant)]">Today&apos;s devotion</p>
            <p className="text-sm font-semibold text-[var(--san-on-surface)]">{streak} day streak</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-wider text-[var(--san-on-surface-variant)]">Session</p>
          <p className="text-sm font-semibold text-[var(--san-primary)]">{sessionTimeLabel}</p>
        </div>
      </footer>
    </div>
  )
}
