import { useMemo, useState } from 'react'
import { MsIcon } from './MsIcon'
import type { Zikr } from '../types'
import { haptic } from '../haptics'
import { matchesSearch, normalizeForSearch, zikrSearchHaystack } from '../lib/searchNormalize'

export type CollectionGroup = {
  id: string
  name: string
  zikrIds: string[]
  createdAt: number
}

type CircleFilter = 'all' | 'sunnah' | 'custom' | 'weekly'

type CircleAccent = 'primary' | 'secondary' | 'tertiary'

type CircleCard = {
  id: string
  title: string
  arabic: string
  subtitle: string
  kind: CircleFilter
  icon: string
  accent: CircleAccent
  items: Zikr[]
  badge?: string
  defaultOpen?: boolean
}

type CollectionsTabProps = {
  zikrs: Zikr[]
  groups: CollectionGroup[]
  todayTotal: number
  dailyGoal: number
  nextPrayerLeft?: string
  nextPrayerName?: string
  onOpenZikr: (item: Zikr) => void
  onIncrement: (zikrId: string) => void
  onSpeak: (item: Zikr) => void
  onLaunchCircle: (items: Zikr[], title: string) => void
  onCreateCircle: (name: string) => string | void | undefined
  onCreateZikr: () => void
  onDeleteCircle?: (groupId: string) => void
  onShareCircleQr?: (circleId: string, title: string, items: Zikr[]) => void
  onJoinCircleQr?: () => void
  onStartLiveRoom?: (title: string) => void
  onAssignToGroup?: (zikrId: string, groupId: string) => void
  onRemoveFromGroup?: (zikrId: string) => void
}

const SUNNAH_GROUP_IDS = new Set([
  'group-wird-latif-morning',
  'group-wird-latif-evening',
])

const CIRCLE_META: Record<
  string,
  { title: string; arabic: string; icon: string; accent: CircleAccent; kind: CircleFilter; badge?: string }
> = {
  'group-wird-latif-morning': {
    title: 'Wird al-Latif (Morning)',
    arabic: 'الورد اللطيف',
    icon: 'wb_twilight',
    accent: 'primary',
    kind: 'sunnah',
    badge: 'After Fajr',
  },
  'group-wird-latif-evening': {
    title: 'Wird al-Latif (Evening)',
    arabic: 'الورد اللطيف مساءً',
    icon: 'nights_stay',
    accent: 'tertiary',
    kind: 'sunnah',
    badge: 'Before Maghrib',
  },
  'circle-hisn-morning': {
    title: 'Morning Adhkar (Hisn)',
    arabic: 'أذكار الصباح',
    icon: 'wb_sunny',
    accent: 'primary',
    kind: 'sunnah',
    badge: 'Sunnah morning',
  },
  'circle-hisn-evening': {
    title: 'Evening Adhkar (Hisn)',
    arabic: 'أذكار المساء',
    icon: 'dark_mode',
    accent: 'tertiary',
    kind: 'sunnah',
    badge: 'Sunnah evening',
  },
  'circle-friday': {
    title: 'Friday Special Awrad',
    arabic: 'أوراد الجمعة المباركة',
    icon: 'mosque',
    accent: 'secondary',
    kind: 'weekly',
    badge: 'Friday Sunnah',
  },
  'circle-post-salah': {
    title: 'Post-Salah Prescribed Awrad',
    arabic: 'أذكار دبر الصلوات',
    icon: 'front_hand',
    accent: 'primary',
    kind: 'sunnah',
    badge: 'After prayer',
  },
  'circle-sleep': {
    title: 'Sleep & Night Protection',
    arabic: 'أذكار النوم',
    icon: 'bedtime',
    accent: 'tertiary',
    kind: 'sunnah',
    badge: 'Before sleep',
  },
}

const POST_SALAH_IDS = [
  'post-salah-istighfar',
  'post-salah-salam',
  'post-salah-subhanallah',
  'post-salah-alhamdulillah',
  'post-salah-allahu-akbar',
  'post-salah-tahlil',
  'quran-ayatul-kursi',
] as const

const SLEEP_IDS = [
  'dua-before-sleep',
  'quran-ayatul-kursi',
  'quran-last-2-baqarah',
  'quran-surah-mulk',
  'sleep-muawwidhat',
  'protect-3-quls',
] as const

const HISN_MORNING_IDS = [
  'morning-dhikr',
  'morning-sayyidul',
  'morning-ayatul-kursi',
  'morning-la-ilaha-10',
  'subhanallah-wabihamdihi',
] as const

const HISN_EVENING_IDS = [
  'evening-dhikr',
  'evening-sayyidul',
  'evening-ayatul-kursi',
  'evening-hasbi',
  'evening-la-ilaha-10',
  'evening-muawwidhat',
] as const

function isDone(z: Zikr): boolean {
  if (z.unlimited) return z.count > 0
  return z.count >= Math.max(1, z.target)
}

function circleProgress(items: Zikr[]) {
  if (items.length === 0) return { done: 0, total: 0, pct: 0, beadsDone: 0, beadsTarget: 0 }
  const done = items.filter(isDone).length
  const beadsDone = items.reduce((s, z) => s + z.count, 0)
  const beadsTarget = items.reduce((s, z) => s + (z.unlimited ? Math.max(z.count, 33) : Math.max(1, z.target)), 0)
  return {
    done,
    total: items.length,
    pct: Math.round((done / items.length) * 100),
    beadsDone,
    beadsTarget,
  }
}

function itemLabel(z: Zikr): string {
  if (z.mode === 'reader') {
    return isDone(z) ? 'Done' : `0 / ${z.target}`
  }
  if (z.unlimited) return `${z.count} · ∞`
  return `${z.count} / ${z.target}`
}

export function CollectionsTab({
  zikrs,
  groups,
  todayTotal,
  dailyGoal,
  nextPrayerLeft,
  nextPrayerName,
  onOpenZikr,
  onIncrement,
  onSpeak,
  onLaunchCircle,
  onCreateCircle,
  onCreateZikr,
  onDeleteCircle,
  onShareCircleQr,
  onJoinCircleQr,
  onStartLiveRoom,
  onAssignToGroup,
  onRemoveFromGroup,
}: CollectionsTabProps) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<CircleFilter>('all')
  const [openId, setOpenId] = useState<string | null>('group-wird-latif-morning')
  const [modalOpen, setModalOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [menuId, setMenuId] = useState<string | null>(null)
  const [pickerGroupId, setPickerGroupId] = useState<string | null>(null)
  const [pickerSearch, setPickerSearch] = useState('')

  const goalPct = Math.min(100, Math.round((todayTotal / Math.max(1, dailyGoal)) * 100))
  const ring = 2 * Math.PI * 15.9155
  const ringOffset = ring - (ring * goalPct) / 100

  const circles = useMemo((): CircleCard[] => {
    const byId = new Map(zikrs.map((z) => [z.id, z]))
    const used = new Set<string>()
    const list: CircleCard[] = []

    const pushGroup = (group: CollectionGroup, forceMeta?: (typeof CIRCLE_META)[string]) => {
      const items = group.zikrIds.map((id) => byId.get(id)).filter((z): z is Zikr => Boolean(z))
      items.forEach((z) => used.add(z.id))
      const meta =
        forceMeta ||
        CIRCLE_META[group.id] ||
        ({
          title: group.name,
          arabic: 'دائرة مخصصة',
          icon: 'stars',
          accent: 'secondary' as const,
          kind: SUNNAH_GROUP_IDS.has(group.id) ? ('sunnah' as const) : ('custom' as const),
        } as const)
      list.push({
        id: group.id,
        title: meta.title,
        arabic: meta.arabic,
        subtitle: `${items.length} invocation${items.length === 1 ? '' : 's'} · ${meta.badge || 'Circle'}`,
        kind: meta.kind,
        icon: meta.icon,
        accent: meta.accent,
        items,
        badge: meta.badge,
        defaultOpen: group.id === 'group-wird-latif-morning',
      })
    }

    for (const g of groups) {
      pushGroup(g)
    }

    // Enrich evening badge with Maghrib countdown only when Maghrib is next
    const evening = list.find((c) => c.id === 'group-wird-latif-evening')
    if (
      evening &&
      nextPrayerLeft &&
      nextPrayerName &&
      nextPrayerName.toLowerCase().includes('maghrib')
    ) {
      evening.badge = `In ${nextPrayerLeft}`
      evening.subtitle = `${evening.items.length} invocations · Before Maghrib`
    }

    const pushIdCircle = (circleId: string, ids: readonly string[]) => {
      const items = ids.map((id) => byId.get(id)).filter((z): z is Zikr => Boolean(z))
      if (!items.length) return
      items.forEach((z) => used.add(z.id))
      const meta = CIRCLE_META[circleId]
      list.push({
        id: circleId,
        title: meta.title,
        arabic: meta.arabic,
        subtitle: `${items.length} invocation${items.length === 1 ? '' : 's'} · ${meta.badge || 'Circle'}`,
        kind: meta.kind,
        icon: meta.icon,
        accent: meta.accent,
        items,
        badge: meta.badge,
      })
    }

    pushIdCircle('circle-hisn-morning', HISN_MORNING_IDS)
    pushIdCircle('circle-hisn-evening', HISN_EVENING_IDS)

    const friday = zikrs.filter(
      (z) => (z.category === 'friday' || z.specialDay === 'friday') && !used.has(z.id),
    )
    if (friday.length) {
      friday.forEach((z) => used.add(z.id))
      const meta = CIRCLE_META['circle-friday']
      list.push({
        id: 'circle-friday',
        title: meta.title,
        arabic: meta.arabic,
        subtitle: friday.map((z) => z.title).slice(0, 3).join(' · '),
        kind: 'weekly',
        icon: meta.icon,
        accent: meta.accent,
        items: friday,
        badge: meta.badge,
      })
    }

    const postSalah = POST_SALAH_IDS.map((id) => byId.get(id)).filter((z): z is Zikr => Boolean(z))
    if (postSalah.length) {
      postSalah.forEach((z) => used.add(z.id))
      const meta = CIRCLE_META['circle-post-salah']
      list.push({
        id: 'circle-post-salah',
        title: meta.title,
        arabic: meta.arabic,
        subtitle: 'Istighfar · Salam · 33/33/34 · Kursi · Tahlil',
        kind: 'sunnah',
        icon: meta.icon,
        accent: meta.accent,
        items: postSalah,
        badge: meta.badge,
      })
    }

    const sleepItems = SLEEP_IDS.map((id) => byId.get(id)).filter((z): z is Zikr => Boolean(z))
    if (sleepItems.length >= 2) {
      sleepItems.forEach((z) => used.add(z.id))
      const meta = CIRCLE_META['circle-sleep']
      list.push({
        id: 'circle-sleep',
        title: meta.title,
        arabic: meta.arabic,
        subtitle: `${sleepItems.length} invocations · Before rest`,
        kind: 'sunnah',
        icon: meta.icon,
        accent: meta.accent,
        items: sleepItems,
        badge: meta.badge,
      })
    }

    // Remaining custom-ish items without a group → one catch-all custom circle if any
    const orphanCustom = zikrs.filter((z) => !used.has(z.id) && (z.category === 'custom' || z.isFavorite))
    if (orphanCustom.length) {
      list.push({
        id: 'circle-favorites-custom',
        title: 'Pinned & Custom Awrad',
        arabic: 'أوراد مخصصة ومفضلة',
        subtitle: `${orphanCustom.length} personal remembrances`,
        kind: 'custom',
        icon: 'auto_awesome',
        accent: 'secondary',
        items: orphanCustom,
        badge: 'Yours',
      })
    }

    return list
  }, [groups, nextPrayerLeft, nextPrayerName, zikrs])

  const filtered = useMemo(() => {
    return circles.filter((c) => {
      if (filter !== 'all' && c.kind !== filter) return false
      if (!query.trim()) return true
      const hay = normalizeForSearch(
        [c.title, c.arabic, c.subtitle, ...c.items.map((i) => zikrSearchHaystack(i))].join(' '),
      )
      return matchesSearch(hay, query)
    })
  }, [circles, filter, query])

  const prophetic = filtered.filter((c) => c.kind === 'sunnah' || c.kind === 'weekly')
  const custom = filtered.filter((c) => c.kind === 'custom')

  const counts = {
    all: circles.length,
    sunnah: circles.filter((c) => c.kind === 'sunnah').length,
    custom: circles.filter((c) => c.kind === 'custom').length,
    weekly: circles.filter((c) => c.kind === 'weekly').length,
  }

  const toggle = (id: string) => {
    haptic('selection')
    setOpenId((cur) => (cur === id ? null : id))
    setMenuId(null)
  }

  const saveCircle = () => {
    const name = newName.trim()
    if (!name) return
    const createdId = onCreateCircle(name)
    haptic('success')
    setNewName('')
    setModalOpen(false)
    setFilter('custom')
    if (typeof createdId === 'string') {
      setOpenId(createdId)
    }
  }

  const renderCard = (circle: CircleCard) => {
    const open = openId === circle.id
    const prog = circleProgress(circle.items)
    const accentClass =
      circle.accent === 'secondary' ? 'san-coll-accent-secondary' : circle.accent === 'tertiary' ? 'san-coll-accent-tertiary' : 'san-coll-accent-primary'

    return (
      <article key={circle.id} className={`san-coll-card ${accentClass}`} data-open={open}>
        <div className="san-coll-card-head">
          <button type="button" className="san-coll-card-toggle" onClick={() => toggle(circle.id)}>
            <div className="san-coll-icon" aria-hidden>
              <MsIcon name={circle.icon} className="text-[20px]" />
            </div>
            <div className="san-coll-head-text">
              <div className="san-coll-title-row">
                <h3 className="san-coll-title">{circle.title}</h3>
                {circle.badge ? <span className="san-coll-badge">{circle.badge}</span> : null}
              </div>
              <p className="san-coll-arabic-meta san-arabic" dir="rtl">{circle.arabic}</p>
              <p className="san-coll-sub">{circle.subtitle}</p>
              {prog.total > 0 ? (
                <>
                  <div className="san-coll-progress-meta">
                    <span>
                      {prog.done}/{prog.total} complete
                    </span>
                    <span>{prog.pct}%</span>
                  </div>
                  <div className="san-coll-bar">
                    <div style={{ width: `${prog.pct}%` }} />
                  </div>
                </>
              ) : null}
            </div>
            <span className="san-coll-chevron" aria-hidden>
              <MsIcon
                name="expand_more"
                className={`text-[22px] transition-transform ${open ? 'rotate-180' : ''}`}
              />
            </span>
          </button>
          {circle.items[0] ? (
            <button
              type="button"
              className="san-coll-icon-btn"
              aria-label="Play recitation"
              onClick={() => {
                haptic('selection')
                onSpeak(circle.items[0]!)
              }}
            >
              <MsIcon name="volume_up" className="text-[18px]" />
            </button>
          ) : null}
        </div>

        {open ? (
          <div className="san-coll-body">
            {circle.items.length === 0 ? (
              <p className="san-coll-empty-line">
                Empty circle — add dhikr below, then assign it here.
              </p>
            ) : (
              <ul className="san-coll-list">
                {circle.items.map((item, index) => {
                  const done = isDone(item)
                  const active = !done && circle.items.findIndex((z) => !isDone(z)) === index
                  const shortTitle = item.title
                    .replace(/^Wird al-Latif:\s*/i, '')
                    .replace(/^Evening Wird:\s*/i, '')
                  return (
                    <li
                      key={item.id}
                      className={`san-coll-item ${active ? 'san-coll-item-active' : ''} ${done ? 'is-done' : ''}`}
                    >
                      <span className={`san-coll-step ${done ? 'done' : ''}`} aria-hidden>
                        {done ? <MsIcon name="check" className="text-[15px]" /> : index + 1}
                      </span>
                      <button
                        type="button"
                        className="san-coll-item-copy"
                        onClick={() => {
                          haptic('selection')
                          onOpenZikr(item)
                        }}
                      >
                        <span className="san-coll-item-title">{shortTitle}</span>
                        <span className="san-coll-item-ar san-arabic" dir="rtl">{item.arabic}</span>
                      </button>
                      <div className="san-coll-item-actions">
                        {item.mode !== 'reader' ? (
                          <>
                            <span className="san-coll-count">{itemLabel(item)}</span>
                            <button
                              type="button"
                              className="san-coll-add"
                              aria-label={`Count ${item.title}`}
                              onClick={() => onIncrement(item.id)}
                            >
                              <MsIcon name="add" className="text-[18px]" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="san-coll-read"
                            onClick={() => onOpenZikr(item)}
                          >
                            Open
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}

            <div className="san-coll-footer">
              <button
                type="button"
                className="san-coll-ghost"
                aria-label="Circle options"
                onClick={() => setMenuId((m) => (m === circle.id ? null : circle.id))}
              >
                <MsIcon name="more_vert" className="text-[18px]" />
              </button>
              <button
                type="button"
                className="san-coll-cta"
                disabled={circle.items.length === 0}
                onClick={() => {
                  haptic('navigation')
                  onLaunchCircle(circle.items, circle.title)
                }}
              >
                <span>{prog.done > 0 && prog.done < prog.total ? 'Resume' : 'Begin'}</span>
                <MsIcon name="arrow_forward" className="text-[16px]" />
              </button>
            </div>
          </div>
        ) : null}
      </article>
    )
  }

  return (
    <div className="san-coll">
      <header className="san-coll-hero">
        <div className="san-coll-hero-top">
          <div className="san-coll-hero-copy">
            <h1 className="san-coll-heading">Awrad &amp; Dhikr</h1>
            <p className="san-coll-arabic-line san-arabic">مجموعات الأوراد النبوية وأدعية السكينة</p>
            <div className="san-coll-hero-meta">
              <span className="san-coll-badge san-coll-badge-quiet">{counts.all} circles</span>
              {nextPrayerLeft ? (
                <span className="san-coll-lede">Next prayer {nextPrayerLeft}</span>
              ) : (
                <span className="san-coll-lede">Prophetic routines &amp; your circles</span>
              )}
            </div>
          </div>
          <button
            type="button"
            className="san-coll-new"
            onClick={() => {
              haptic('selection')
              setModalOpen(true)
            }}
          >
            <MsIcon name="add" className="text-[18px]" />
            <span>New</span>
          </button>
        </div>

        <div className="san-coll-search">
          <MsIcon name="search" className="san-coll-search-icon" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search awrad or adhkār…"
            aria-label="Search collections"
          />
          {query ? (
            <button type="button" className="san-coll-search-clear" onClick={() => setQuery('')} aria-label="Clear">
              <MsIcon name="close" className="text-[18px]" />
            </button>
          ) : null}
        </div>

        <div className="san-coll-filters" role="tablist" aria-label="Filter circles">
          {(
            [
              { key: 'all', label: `All · ${counts.all}` },
              { key: 'sunnah', label: `Sunnah · ${counts.sunnah}` },
              { key: 'custom', label: `Custom · ${counts.custom}` },
              { key: 'weekly', label: `Friday · ${counts.weekly}` },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              className="san-coll-pill"
              aria-selected={filter === f.key}
              data-active={filter === f.key}
              onClick={() => {
                haptic('selection')
                setFilter(f.key)
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </header>

      <section className="san-coll-goal" aria-label="Daily progress">
        <div className="san-coll-goal-row">
          <div className="san-coll-goal-icon" aria-hidden>
            <MsIcon name="all_inclusive" className="text-[20px]" />
          </div>
          <div className="san-coll-goal-copy">
            <p className="san-coll-goal-count">
              {todayTotal.toLocaleString()}
              <span> beads today</span>
            </p>
            <p className="san-coll-goal-meta">
              {goalPct}% of {dailyGoal.toLocaleString()} niyyah
            </p>
          </div>
          <div className="san-coll-ring" aria-hidden>
            <svg viewBox="0 0 36 36">
              <path
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                className="track"
                strokeWidth="2.8"
              />
              <path
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                className="value"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeDasharray={`${ring} ${ring}`}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <span>{goalPct}%</span>
          </div>
        </div>
      </section>

      {prophetic.length > 0 ? (
        <section className="san-coll-section">
          <div className="san-coll-section-head">
            <MsIcon name="auto_stories" className="text-[18px] text-[var(--san-primary)]" />
            <h2 className="san-coll-section-title">
              Prophetic Portals
              <span className="san-arabic">الأوراد المأثورة</span>
            </h2>
          </div>
          <div className="san-coll-stack">{prophetic.map(renderCard)}</div>
        </section>
      ) : null}

      <section className="san-coll-section">
        <div className="san-coll-section-head">
          <MsIcon name="stars" className="text-[18px] text-[var(--san-secondary)]" />
          <h2 className="san-coll-section-title">
            My Circles
            <span className="san-arabic">دوائري</span>
          </h2>
          <div className="san-coll-section-actions">
            {onJoinCircleQr ? (
              <button type="button" className="san-coll-text-btn" onClick={onJoinCircleQr}>
                Join
              </button>
            ) : null}
            <button type="button" className="san-coll-text-btn primary" onClick={() => setModalOpen(true)}>
              Create
            </button>
          </div>
        </div>
        {custom.length === 0 ? (
          <div className="san-coll-empty">
            <p>No custom circles yet.</p>
            <button type="button" className="san-coll-cta" onClick={() => setModalOpen(true)}>
              Create circle
            </button>
          </div>
        ) : (
          <div className="san-coll-stack">{custom.map(renderCard)}</div>
        )}
      </section>

      <section className="san-coll-wisdom">
        <MsIcon name="lightbulb" className="text-[20px] text-[var(--san-secondary)] shrink-0" />
        <div>
          <p className="san-coll-wisdom-label">Consistent dhikr</p>
          <p className="san-arabic san-coll-wisdom-ar">«أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ»</p>
          <p className="san-coll-wisdom-en">
            The deeds most beloved by Allah are those that are constant, even if few.
          </p>
        </div>
      </section>

      <div className="san-coll-bottom-actions">
        <button type="button" className="san-coll-ghost" onClick={onCreateZikr}>
          <MsIcon name="edit_note" className="text-[18px]" />
          Forge dhikr
        </button>
        <button type="button" className="san-coll-ghost" onClick={() => setModalOpen(true)}>
          <MsIcon name="add" className="text-[18px]" />
          New circle
        </button>
      </div>

      {menuId ? (() => {
        const menuCircle = circles.find((c) => c.id === menuId)
        if (!menuCircle) return null
        return (
          <div className="san-coll-modal-backdrop" role="presentation" onClick={() => setMenuId(null)}>
            <div
              className="san-coll-menu"
              role="dialog"
              aria-modal="true"
              aria-label={`${menuCircle.title} options`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="san-coll-menu-handle" aria-hidden="true" />
              <p className="san-coll-menu-title">{menuCircle.title}</p>
              {onAssignToGroup && !menuCircle.id.startsWith('circle-') ? (
                <button
                  type="button"
                  onClick={() => {
                    setPickerGroupId(menuCircle.id)
                    setPickerSearch('')
                    setMenuId(null)
                  }}
                >
                  <MsIcon name="playlist_add" className="text-[18px]" />
                  Add from library
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  onCreateZikr()
                  setMenuId(null)
                }}
              >
                <MsIcon name="edit_note" className="text-[18px]" />
                Create new dhikr
              </button>
              {onShareCircleQr ? (
                <button
                  type="button"
                  onClick={() => {
                    onShareCircleQr(menuCircle.id, menuCircle.title, menuCircle.items)
                    setMenuId(null)
                  }}
                >
                  <MsIcon name="qr_code_2" className="text-[18px]" />
                  QR invite
                </button>
              ) : null}
              {onStartLiveRoom ? (
                <button
                  type="button"
                  onClick={() => {
                    onStartLiveRoom(menuCircle.title)
                    setMenuId(null)
                  }}
                >
                  <MsIcon name="sensors" className="text-[18px]" />
                  Start live room
                </button>
              ) : null}
              {onDeleteCircle && menuCircle.kind === 'custom' && !menuCircle.id.startsWith('circle-') ? (
                <button
                  type="button"
                  className="danger"
                  onClick={() => {
                    onDeleteCircle(menuCircle.id)
                    setMenuId(null)
                  }}
                >
                  <MsIcon name="delete" className="text-[18px]" />
                  Delete circle
                </button>
              ) : null}
            </div>
          </div>
        )
      })() : null}

      {pickerGroupId && onAssignToGroup ? (() => {
        const targetCircle = circles.find((c) => c.id === pickerGroupId)
        const alreadyInGroup = new Set(targetCircle?.items.map((z) => z.id) || [])
        const searchLower = pickerSearch.trim().toLowerCase()
        const available = zikrs.filter((z) => {
          if (alreadyInGroup.has(z.id)) return false
          if (!searchLower) return true
          return `${z.title} ${z.arabic} ${z.transliteration || ''} ${z.category}`.toLowerCase().includes(searchLower)
        })
        return (
          <div className="san-coll-modal-backdrop" role="presentation" onClick={() => setPickerGroupId(null)}>
            <div
              className="picker-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Add zikrs to circle"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="picker-handle" aria-hidden="true" />
              <h3 className="picker-title">
                Add to {targetCircle?.title || 'Circle'}
              </h3>
              <input
                className="picker-search"
                type="search"
                placeholder="Search zikrs…"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                autoFocus
              />
              <div className="picker-list">
                {available.length === 0 ? (
                  <p className="picker-empty">
                    {searchLower ? 'No matching zikrs found.' : 'All zikrs already in this circle.'}
                  </p>
                ) : (
                  available.map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      className="picker-item"
                      onClick={() => {
                        onAssignToGroup(z.id, pickerGroupId)
                        haptic('selection')
                      }}
                    >
                      <div className="picker-item-info">
                        <span className="picker-item-title">{z.title}</span>
                        <span className="picker-item-ar" dir="rtl">{z.arabic.slice(0, 50)}</span>
                      </div>
                      <MsIcon name="add_circle" className="text-[22px] text-[var(--san-primary)]" />
                    </button>
                  ))
                )}
              </div>
              {alreadyInGroup.size > 0 && onRemoveFromGroup ? (
                <details className="picker-current">
                  <summary className="picker-current-head">
                    Currently in circle ({alreadyInGroup.size})
                  </summary>
                  <div className="picker-current-list">
                    {targetCircle?.items.map((z) => (
                      <div key={z.id} className="picker-current-item">
                        <span>{z.title}</span>
                        <button
                          type="button"
                          className="picker-remove"
                          aria-label={`Remove ${z.title}`}
                          onClick={() => {
                            onRemoveFromGroup(z.id)
                            haptic('selection')
                          }}
                        >
                          <MsIcon name="remove_circle" className="text-[18px]" />
                        </button>
                      </div>
                    )) || null}
                  </div>
                </details>
              ) : null}
              <button type="button" className="picker-done" onClick={() => setPickerGroupId(null)}>
                Done
              </button>
            </div>
          </div>
        )
      })() : null}

      {modalOpen ? (
        <div className="san-coll-modal-backdrop" role="presentation" onClick={() => setModalOpen(false)}>
          <div
            className="san-coll-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Create circle"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-[var(--san-on-surface)]">New Dhikr Circle</h3>
            <p className="san-arabic text-sm text-[var(--san-primary)] mb-3">إنشاء ورد جديد</p>
            <label className="block text-xs text-[var(--san-on-surface-variant)] mb-1">Circle name</label>
            <input
              className="san-coll-modal-input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Tahajjud & Needs"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveCircle()
              }}
            />
            <div className="flex gap-2 mt-4">
              <button type="button" className="san-coll-ghost flex-1 justify-center" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="button" className="san-coll-cta flex-1 justify-center" onClick={saveCircle}>
                Create
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
