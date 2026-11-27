import { useMemo, useState } from 'react'
import { MsIcon } from './MsIcon'
import type { LibraryFilter, Zikr } from '../types'

type FilterChip = { key: LibraryFilter; label: string; icon?: string }

type LibraryTabProps = {
  searchText: string
  onSearchChange: (value: string) => void
  filters: FilterChip[]
  activeFilter: LibraryFilter
  onFilterChange: (filter: LibraryFilter) => void
  getFilterLabel: (filter: FilterChip) => string
  items: Zikr[]
  morningItems: Zikr[]
  onOpenZikr: (item: Zikr) => void
  onStartMorning: (item: Zikr) => void
  onToggleFavorite: (id: string) => void
  onSpeak: (item: Zikr) => void
  onCreate: () => void
  onCreateWithTarget?: (target: number | 'unlimited') => void
  getProgressPercent: (item: Zikr) => number
  onContextMenu?: (item: Zikr) => void
  onLongPressStart?: (id: string) => void
  onLongPressEnd?: () => void
  filterCounts?: Partial<Record<LibraryFilter, number>>
  groups?: Array<{ id: string; name: string }>
  activeGroupFilter?: string
  onGroupFilterChange?: (groupId: string) => void
  language?: 'en' | 'ml'
}

const FILTER_ICONS: Partial<Record<LibraryFilter, string>> = {
  all: 'apps',
  sunnimanzil: 'auto_stories',
  morning: 'wb_sunny',
  evening: 'nights_stay',
  daily: 'today',
  swalath: 'favorite',
  dua: 'volunteer_activism',
  ramadan: 'brightness_2',
  friday: 'event',
  protection: 'shield',
  favorites: 'star',
  recent: 'history',
  custom: 'edit',
}

const TARGET_PRESETS = [33, 99, 100, 1000] as const

type SpeechRecognitionLike = {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition || w.webkitSpeechRecognition || null
}

function truncateArabic(text: string, max = 120): string {
  const t = text.trim()
  if (t.length <= max) return t
  return `${t.slice(0, max).trim()}…`
}

function isMorningIncomplete(z: Zikr): boolean {
  if (z.mode === 'reader') return (z.count || 0) < 1
  if (z.unlimited) return z.count === 0
  return z.count < z.target
}

export function LibraryTab({
  searchText,
  onSearchChange,
  filters,
  activeFilter,
  onFilterChange,
  getFilterLabel,
  items,
  morningItems,
  onOpenZikr,
  onStartMorning,
  onToggleFavorite,
  onSpeak,
  onCreate,
  onCreateWithTarget,
  getProgressPercent,
  onContextMenu,
  onLongPressStart,
  onLongPressEnd,
  filterCounts,
  groups = [],
  activeGroupFilter = 'all',
  onGroupFilterChange,
  language = 'en',
}: LibraryTabProps) {
  const [presetTarget, setPresetTarget] = useState<number | 'custom'>(99)
  const [speechSupported] = useState(() => Boolean(getSpeechRecognitionCtor()))
  const [listening, setListening] = useState(false)

  const morningDone = morningItems.filter((z) =>
    z.unlimited ? z.count > 0 : z.count >= z.target,
  ).length
  const morningTotal = morningItems.length
  const morningPct =
    morningTotal > 0 ? Math.round((morningDone / morningTotal) * 100) : 0

  const showMorning =
    morningItems.length > 0 && (activeFilter === 'all' || activeFilter === 'morning')

  const featuredLabel = useMemo(() => {
    if (items.length === 0) return 'No items'
    if (items.length === 1) return '1 invocation'
    return `${items.length} invocations`
  }, [items.length])

  const startVoiceSearch = () => {
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) return
    try {
      const recognition = new Ctor()
      recognition.lang = typeof navigator !== 'undefined' ? navigator.language || 'en-US' : 'en-US'
      recognition.interimResults = false
      recognition.maxAlternatives = 1
      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript?.trim()
        if (transcript) onSearchChange(transcript)
      }
      recognition.onerror = () => setListening(false)
      recognition.onend = () => setListening(false)
      setListening(true)
      recognition.start()
    } catch {
      setListening(false)
    }
  }

  return (
    <div className="san-library">
      <div className="san-library-banner">
        <div className="san-library-banner-row">
          <div className="inline-flex items-center gap-2 min-w-0">
            <span className="san-library-accent-bar" aria-hidden="true" />
            <h1 className="san-library-title">Dhikr &amp; Du&apos;a Sanctuary</h1>
          </div>
          <span className="san-library-ar-title">رَوْضَةُ الأَذْكَار</span>
        </div>
        <p className="san-library-subtitle">
          Illuminated prophetic invocations & fortress of daily remembrance
        </p>
      </div>

      <div className="san-search san-search-lux">
        <MsIcon name="search" className="text-[20px] text-[var(--san-secondary)] flex-shrink-0" />
        <input
          id="san-library-search"
          type="search"
          placeholder="Search dhikr, du'a, meaning, or source..."
          value={searchText}
          onChange={(e) => onSearchChange(e.target.value)}
          aria-label="Search library"
        />
        {searchText ? (
          <button
            type="button"
            className="san-icon-btn"
            aria-label="Clear search"
            onClick={() => onSearchChange('')}
          >
            <MsIcon name="close" className="text-[16px]" />
          </button>
        ) : null}
        {speechSupported ? (
          <button
            type="button"
            className="san-icon-btn san-icon-btn-mic"
            aria-label="Voice search"
            aria-pressed={listening}
            onClick={startVoiceSearch}
          >
            <MsIcon name={listening ? 'mic' : 'mic'} className="text-[17px]" />
          </button>
        ) : null}
      </div>

      <div className="san-chip-row scrollbar-none" role="tablist" aria-label="Categories">
        {filters.map((filter) => {
          const count = filterCounts?.[filter.key]
          const iconName = FILTER_ICONS[filter.key] ?? filter.icon ?? 'label'
          return (
            <button
              key={filter.key}
              type="button"
              role="tab"
              className="san-chip san-chip-rich"
              data-active={activeFilter === filter.key}
              aria-selected={activeFilter === filter.key}
              onClick={() => onFilterChange(filter.key)}
            >
              <MsIcon name={iconName} className="text-[15px]" />
              <span>{getFilterLabel(filter)}</span>
              {typeof count === 'number' ? (
                <span className="san-chip-count">{count}</span>
              ) : null}
            </button>
          )
        })}
      </div>

      {groups.length > 0 && onGroupFilterChange ? (
        <div className="san-chip-row scrollbar-none" role="tablist" aria-label="Groups">
          <button
            type="button"
            role="tab"
            className="san-chip"
            data-active={activeGroupFilter === 'all'}
            aria-selected={activeGroupFilter === 'all'}
            onClick={() => onGroupFilterChange('all')}
          >
            All groups
          </button>
          {groups.map((group) => (
            <button
              key={group.id}
              type="button"
              role="tab"
              className="san-chip"
              data-active={activeGroupFilter === group.id}
              aria-selected={activeGroupFilter === group.id}
              onClick={() => onGroupFilterChange(group.id)}
            >
              {group.name}
            </button>
          ))}
        </div>
      ) : null}

      {showMorning ? (
        <section className="san-fortress">
          <div className="san-fortress-glow" aria-hidden="true" />
          <div className="san-fortress-inner">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="san-pill san-pill-secondary">
                <MsIcon name="verified" className="text-[13px]" />
                Prophetic Routine • Sunnah
              </span>
              <span className="san-pill san-pill-primary">
                <span className="san-pulse-dot" aria-hidden="true" />
                {morningPct >= 100 ? 'Complete' : 'In Progress'}
              </span>
            </div>

            <div className="san-fortress-titles">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-white tracking-tight">Morning Fortress</h2>
                <p className="text-xs text-[var(--san-on-surface-variant)] font-medium mt-0.5">
                  {morningDone} of {morningTotal} Completed • {morningPct}% Finished
                </p>
              </div>
              <span className="san-arabic text-2xl text-[var(--san-primary)] font-bold leading-none drop-shadow-[0_0_8px_rgba(40,225,151,0.4)]">
                أذكار الصباح
              </span>
            </div>

            <div className="san-fortress-bar">
              <div style={{ width: `${morningPct}%` }} />
            </div>

            <div className="san-fortress-player">
              <button
                type="button"
                className="san-fortress-play"
                aria-label="Play next incomplete morning dhikr"
                onClick={() => {
                  const next =
                    morningItems.find(isMorningIncomplete) || morningItems[0]
                  if (next) onSpeak(next)
                }}
              >
                <MsIcon name="play_arrow" className="text-[20px]" />
              </button>
              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <span className="text-[11px] text-[var(--san-on-surface)] font-medium truncate">
                  {(morningItems.find(isMorningIncomplete) || morningItems[0])?.title ||
                    'Morning Adhkar'}
                </span>
                <span className="text-[10px] text-[var(--san-on-surface-variant)]">
                  Listen or continue from your next unfinished zikr
                </span>
              </div>
              <button
                type="button"
                className="san-fortress-continue"
                onClick={() => {
                  const next =
                    morningItems.find(isMorningIncomplete) || morningItems[0]
                  if (next) onStartMorning(next)
                }}
              >
                Continue
                <MsIcon name="arrow_forward" className="text-[15px]" />
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <div className="flex items-center justify-between gap-2 pt-1">
        <h3 className="text-base font-semibold text-white tracking-tight flex items-center gap-2 min-w-0">
          <MsIcon name="auto_awesome" fill className="text-[18px] text-[var(--san-primary)] flex-shrink-0" />
          <span className="truncate">Illuminated Invocations</span>
        </h3>
        <span className="san-library-count-pill flex-shrink-0">{featuredLabel}</span>
      </div>

      <div className="lib-list" id="dhikr-card-list">
        {items.map((item) => {
          const pct = getProgressPercent(item)
          return (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              className="lib-item"
              data-favorite={item.isFavorite ? 'true' : undefined}
              onClick={() => onOpenZikr(item)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onOpenZikr(item)
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault()
                onContextMenu?.(item)
              }}
              onPointerDown={() => onLongPressStart?.(item.id)}
              onPointerUp={() => onLongPressEnd?.()}
              onPointerLeave={() => onLongPressEnd?.()}
            >
              <div className="lib-item-top">
                <div className="lib-item-info">
                  <h4>
                    {language === 'ml' && item.titleMl ? item.titleMl : item.title}
                  </h4>
                  {item.collection === 'sunnimanzil' ? (
                    <p className="lib-item-meta muted">
                      Sunni Manzil
                      {item.smCategory ? ` · ${item.smCategory}` : ''}
                      {item.mode === 'reader' ? ' · Reader' : ''}
                    </p>
                  ) : null}
                  <p className="lib-item-arabic" dir="rtl">{truncateArabic(item.arabic, 60)}</p>
                </div>
                <div className="lib-item-count flex items-center gap-1">
                  <button
                    type="button"
                    className="san-icon-btn"
                    aria-label={item.isFavorite ? 'Remove favorite' : 'Add favorite'}
                    aria-pressed={Boolean(item.isFavorite)}
                    onClick={(e) => {
                      e.stopPropagation()
                      onToggleFavorite(item.id)
                    }}
                  >
                    <MsIcon
                      name="star"
                      fill={item.isFavorite}
                      className={`text-[16px] ${item.isFavorite ? 'text-[var(--san-secondary)]' : 'text-[var(--san-on-surface-variant)]'}`}
                    />
                  </button>
                  {item.mode === 'reader' ? (
                    <MsIcon name="menu_book" className="text-[18px]" />
                  ) : item.unlimited ? (
                    <span className="lib-count-num">{item.count}</span>
                  ) : (
                    <span className="lib-count-num">{item.count}<small>/{item.target}</small></span>
                  )}
                </div>
              </div>
              {item.mode !== 'reader' && !item.unlimited && item.target > 0 ? (
                <div className="lib-item-bar"><div style={{ width: `${pct}%` }} /></div>
              ) : null}
            </div>
          )
        })}

        {items.length === 0 ? (
          <div className="san-empty san-card">
            <p>
              {activeFilter === 'favorites'
                ? 'No favorites yet — tap the star on any dhikr to pin it here.'
                : 'No dhikr found in this collection.'}
            </p>
            <button
              type="button"
              className="san-cta"
              style={{ maxWidth: 240, marginInline: 'auto' }}
              onClick={activeFilter === 'favorites' ? () => onFilterChange('all') : onCreate}
            >
              {activeFilter === 'favorites' ? 'Browse library' : 'Create custom dhikr'}
            </button>
          </div>
        ) : null}
      </div>

      <section className="san-custom-forge">
        <div className="flex items-start gap-3">
          <div className="san-custom-icon">
            <MsIcon name="edit_square" className="text-[24px]" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-white tracking-tight">Artisanal Custom Dhikr</h4>
            <p className="text-xs text-[var(--san-on-surface-variant)] mt-0.5">
              Forge personal prayers with haptic bead counting
            </p>
          </div>
        </div>

        <div className="san-preset-row">
          <span className="text-xs font-medium text-[var(--san-secondary)] flex items-center gap-1 flex-shrink-0">
            <MsIcon name="adjust" className="text-[14px]" />
            Target:
          </span>
          <div className="san-preset-chips scrollbar-none">
            {TARGET_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                className="san-preset-chip"
                data-active={presetTarget === n}
                onClick={() => setPresetTarget(n)}
              >
                {n}×
              </button>
            ))}
            <button
              type="button"
              className="san-preset-chip"
              data-active={presetTarget === 'custom'}
              onClick={() => setPresetTarget('custom')}
            >
              Custom
            </button>
          </div>
        </div>

        <button
          type="button"
          className="san-forge-cta"
          onClick={() => {
            if (onCreateWithTarget && presetTarget !== 'custom') {
              onCreateWithTarget(presetTarget)
            } else {
              onCreate()
            }
          }}
        >
          <MsIcon name="add_circle" className="text-[18px]" />
          + Forge Custom Dhikr or Du&apos;a
        </button>
      </section>
    </div>
  )
}
