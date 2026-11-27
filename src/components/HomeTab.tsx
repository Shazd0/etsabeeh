import { MsIcon } from './MsIcon'
import type { DashboardStats, LibraryFilter, PrayerTimings, Zikr } from '../types'

const PORTALS: Array<{
  filter: LibraryFilter
  icon: string
  badge: string
  title: string
  arabic: string
  desc: string
  meta: string
  tone: 'secondary' | 'primary' | 'tertiary' | 'gold'
}> = [
  {
    filter: 'morning',
    icon: 'light_mode',
    badge: 'Morning',
    title: 'Al-Adhkar As-Sabah',
    arabic: 'الأذكار الصباحية',
    desc: 'Shield your morning with prophetic sunnah prayers.',
    meta: 'Morning collection',
    tone: 'secondary',
  },
  {
    filter: 'evening',
    icon: 'dark_mode',
    badge: 'Evening',
    title: 'Al-Adhkar Al-Masa',
    arabic: 'الأذكار المسائية',
    desc: 'Close the day under divine protection and calm.',
    meta: 'Evening shield',
    tone: 'primary',
  },
  {
    filter: 'ramadan',
    icon: 'nightlight_round',
    badge: 'Ramadan',
    title: 'Laylat Istighfar',
    arabic: 'سيد الاستغفار والليالي',
    desc: 'Deep repentance and nocturnal contemplation.',
    meta: 'Seasonal',
    tone: 'primary',
  },
  {
    filter: 'swalath',
    icon: 'radio_button_checked',
    badge: 'Swalath',
    title: 'Salawat upon the Prophet',
    arabic: 'الصلاة على النبي',
    desc: 'Send blessings upon the Messenger ﷺ.',
    meta: 'Sacred cadence',
    tone: 'gold',
  },
]

type HomeTabProps = {
  greeting: string
  hijriLabel: string
  selectedZikr: Zikr | null
  dashboardStats: DashboardStats
  prayerTimings: PrayerTimings | null
  nextPrayerName: string
  nextPrayerLeft: string
  activeZikrCount: number
  sessionMinutes: number
  fajrProgressPercent: number
  dailyGoal?: number
  onTap: () => void
  onSpeak: () => void
  onOpen: (filter: LibraryFilter) => void
  onShare: () => void
  onViewAll?: () => void
  onOpenQibla?: () => void
}

function nextPrayerCountdown(
  prayerTimings: PrayerTimings | null,
  _nextPrayerName: string,
  nextPrayerLeft: string,
): string | null {
  if (!prayerTimings) return null
  return nextPrayerLeft || null
}

export function HomeTab({
  greeting,
  hijriLabel,
  selectedZikr,
  dashboardStats,
  prayerTimings,
  nextPrayerName,
  nextPrayerLeft,
  activeZikrCount,
  sessionMinutes,
  fajrProgressPercent,
  dailyGoal = 1000,
  onTap,
  onSpeak,
  onOpen,
  onShare,
  onViewAll,
  onOpenQibla,
}: HomeTabProps) {
  const goalPct = Math.min(100, Math.round((dashboardStats.todayTotal / Math.max(1, dailyGoal)) * 100))
  const circumference = 2 * Math.PI * 68
  const dashOffset = circumference - (circumference * goalPct) / 100
  const spotlightPct = selectedZikr
    ? selectedZikr.unlimited
      ? selectedZikr.count <= 0
        ? 0
        : (() => {
            const loop = selectedZikr.count % 100
            return loop === 0 ? 100 : loop
          })()
      : Math.min(100, Math.round((selectedZikr.count / Math.max(1, selectedZikr.target)) * 100))
    : 0
  const countdown = nextPrayerCountdown(prayerTimings, nextPrayerName, nextPrayerLeft)

  return (
    <div className="flex flex-col gap-5 w-full">
      {/* Spiritual hero */}
      <div className="san-card san-card-low">
        <div
          className="san-hero-aura w-48 h-48 bg-[color-mix(in_srgb,var(--san-primary)_10%,transparent)]"
          style={{ right: '-4rem', top: '-4rem' }}
        />
        <div
          className="san-hero-aura w-40 h-40 bg-[color-mix(in_srgb,var(--san-secondary)_5%,transparent)]"
          style={{ left: '-2.5rem', bottom: '-2.5rem' }}
        />
        <div className="relative z-10 flex flex-col items-center text-center gap-2 pt-1">
          <p className="san-arabic text-xl text-[var(--san-secondary-fixed)] drop-shadow-[0_2px_12px_rgba(233,195,73,0.35)] select-none">
            بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
          </p>
          <p className="text-base font-semibold text-[var(--san-on-surface)]">{greeting}</p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <span className="san-pill">
              <MsIcon name="calendar_month" className="text-[16px] text-[var(--san-primary)]" />
              {hijriLabel}
            </span>
            {countdown && (
              <button
                type="button"
                className="san-pill san-pill-secondary border-0 cursor-pointer"
                onClick={onOpenQibla}
              >
                <MsIcon name="explore" className="text-[14px]" />
                {nextPrayerName ? `${nextPrayerName} in ` : ''}
                <strong className="text-[var(--san-secondary-fixed)]">{countdown}</strong>
              </button>
            )}
            {!countdown && onOpenQibla ? (
              <button
                type="button"
                className="san-pill san-pill-secondary border-0 cursor-pointer"
                onClick={onOpenQibla}
              >
                <MsIcon name="explore" className="text-[14px]" />
                Awqat & Qibla
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Daily Dhikr Journey */}
      <div className="san-card">
        <div className="flex items-center justify-between pb-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--san-primary)] animate-pulse" />
            <h2 className="san-section-title">Daily Dhikr Journey</h2>
          </div>
          <span className="san-pill san-pill-secondary">
            <MsIcon name="local_fire_department" fill className="text-[15px]" />
            {dashboardStats.streak} Day Streak
          </span>
        </div>

        <div className="san-gauge-wrap my-2">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160">
            <circle
              cx="80"
              cy="80"
              r="68"
              fill="transparent"
              stroke="color-mix(in srgb, var(--san-container-highest) 60%, transparent)"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <circle
              cx="80"
              cy="80"
              r="68"
              fill="transparent"
              stroke="var(--san-primary-container)"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{
                filter: 'drop-shadow(0 0 8px rgba(47, 229, 154, 0.45))',
                transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-3xl font-bold text-[var(--san-on-surface)] tracking-tight">
              {dashboardStats.todayTotal.toLocaleString()}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-[var(--san-on-surface-variant)] -mt-0.5">
              of {dailyGoal.toLocaleString()} Beads
            </span>
            <span className="san-pill san-pill-primary mt-1">{goalPct}% Goal</span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-2 rounded-lg bg-[color-mix(in_srgb,var(--san-container-lowest)_60%,transparent)] p-3">
          <div className="flex flex-col items-center text-center">
            <span className="font-semibold text-[var(--san-primary)]">{activeZikrCount}</span>
            <span className="text-[10px] text-[var(--san-on-surface-variant)]">Active Dhikr</span>
          </div>
          <div className="flex flex-col items-center text-center">
            <span className="font-semibold text-[var(--san-secondary-fixed)]">{sessionMinutes}m</span>
            <span className="text-[10px] text-[var(--san-on-surface-variant)]">Devotion</span>
          </div>
          <div className="flex flex-col items-center text-center">
            <span className="font-semibold text-[var(--san-tertiary)]">{fajrProgressPercent}%</span>
            <span className="text-[10px] text-[var(--san-on-surface-variant)]">Fajr Adhkar</span>
          </div>
        </div>
      </div>

      {/* Spotlight Focus */}
      <div className="san-card san-card-high">
        <div className="flex items-center justify-between pb-2">
          <div className="flex items-center gap-1.5">
            <MsIcon name="auto_awesome" fill className="text-[18px] text-[var(--san-primary)]" />
            <span className="san-label text-[var(--san-primary)]">Spotlight Focus</span>
          </div>
          <span className="san-pill san-pill-secondary">Daily Loop</span>
        </div>
        <div className="flex flex-col items-center text-center my-3 gap-1">
          <p className="san-arabic-display text-2xl text-[var(--san-on-surface)] select-none">
            {selectedZikr?.arabic || 'ذِكْر'}
          </p>
          <p className="text-base font-medium text-[var(--san-primary)] tracking-tight">
            {selectedZikr?.transliteration || selectedZikr?.title || 'Choose a dhikr'}
          </p>
          <p className="text-sm text-[var(--san-on-surface-variant)] italic max-w-xs">
            {selectedZikr?.meaning ? `"${selectedZikr.meaning}"` : 'Open the library to begin.'}
          </p>
        </div>
        {selectedZikr && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-[11px] text-[var(--san-on-surface-variant)] px-1">
              <span>Target: {selectedZikr.unlimited ? '∞' : selectedZikr.target}</span>
              <span className="text-[var(--san-primary)] font-semibold">
                {selectedZikr.count} completed
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[var(--san-container-lowest)] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[var(--san-primary-container)] to-[var(--san-primary)] transition-all duration-300"
                style={{ width: `${spotlightPct}%` }}
              />
            </div>
          </div>
        )}
        <div className="pt-4 flex gap-2">
          <button type="button" className="san-cta flex-1" onClick={onTap}>
            <MsIcon name={selectedZikr?.mode === 'reader' ? 'menu_book' : 'fingerprint'} fill className="text-[20px]" />
            {selectedZikr?.mode === 'reader' ? 'Open to read' : 'Tap Count Bead'}
          </button>
          <button
            type="button"
            aria-label="Play recitation"
            className="w-12 h-12 rounded-lg bg-[var(--san-container)] text-[var(--san-on-surface)] flex items-center justify-center border-0 cursor-pointer"
            onClick={onSpeak}
          >
            <MsIcon name="volume_up" className="text-[20px]" />
          </button>
        </div>
      </div>

      {onOpenQibla ? (
        <button type="button" className="san-home-prayer" onClick={onOpenQibla}>
          <div className="san-home-prayer-icon">
            <MsIcon name="explore" className="text-[22px]" />
          </div>
          <div className="min-w-0 flex-1 text-left">
            <p className="text-sm font-semibold text-[var(--san-on-surface)]">Awqat & Qibla</p>
            <p className="text-[11px] text-[var(--san-on-surface-variant)] truncate">
              {nextPrayerName && countdown
                ? `${nextPrayerName} in ${countdown}`
                : 'Prayer times, compass, and Kaaba direction'}
            </p>
          </div>
          <span className="san-arabic text-sm text-[var(--san-secondary)] flex-shrink-0">مواقيت</span>
          <MsIcon name="chevron_right" className="text-[20px] text-[var(--san-primary)] flex-shrink-0" />
        </button>
      ) : null}

      {/* Sacred Portals */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="san-section-title">Sacred Portals</h3>
          <button
            type="button"
            className="text-[11px] text-[var(--san-primary)] font-medium flex items-center gap-0.5 bg-transparent border-0 cursor-pointer"
            onClick={onViewAll ?? (() => onOpen('all'))}
          >
            View all <MsIcon name="chevron_right" className="text-[14px]" />
          </button>
        </div>
        <div className="san-portal-row scrollbar-none">
          {PORTALS.map((portal) => (
            <button
              key={portal.filter}
              type="button"
              className="san-portal-card group"
              onClick={() => onOpen(portal.filter)}
            >
              <div
                className="absolute -right-6 -top-6 w-24 h-24 rounded-full blur-xl pointer-events-none"
                style={{
                  background:
                    portal.tone === 'secondary'
                      ? 'color-mix(in srgb, var(--san-secondary) 10%, transparent)'
                      : portal.tone === 'tertiary'
                        ? 'color-mix(in srgb, var(--san-tertiary) 10%, transparent)'
                        : portal.tone === 'gold'
                          ? 'color-mix(in srgb, var(--san-secondary-fixed) 10%, transparent)'
                          : 'color-mix(in srgb, var(--san-primary) 10%, transparent)',
                }}
              />
              <div>
                <div className="flex items-center justify-between pb-3">
                  <div className="w-9 h-9 rounded-full bg-[color-mix(in_srgb,var(--san-container-highest)_80%,transparent)] text-[var(--san-primary)] flex items-center justify-center">
                    <MsIcon name={portal.icon} fill={portal.filter === 'ramadan'} className="text-[20px]" />
                  </div>
                  <span className="san-pill san-pill-primary">{portal.badge}</span>
                </div>
                <h4 className="text-sm font-semibold text-[var(--san-on-surface)]">{portal.title}</h4>
                <p className="san-arabic text-sm text-[var(--san-secondary)] pt-0.5">{portal.arabic}</p>
                <p className="text-xs text-[var(--san-on-surface-variant)] pt-1 leading-snug">{portal.desc}</p>
              </div>
              <div className="pt-4 flex items-center justify-between text-[11px] text-[var(--san-on-surface-variant)]">
                <span>{portal.meta}</span>
                <span className="text-[var(--san-primary)] font-medium flex items-center">
                  Open <MsIcon name="arrow_forward" className="text-[14px]" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Hadith reflection */}
      <div className="san-card san-card-low">
        <div className="flex items-center justify-between pb-3">
          <div className="flex items-center gap-2">
            <MsIcon name="format_quote" fill className="text-[20px] text-[var(--san-secondary)]" />
            <span className="san-label text-[var(--san-secondary)]">Spiritual Reflection</span>
          </div>
          <button
            type="button"
            aria-label="Share Hadith"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--san-on-surface-variant)] bg-transparent border-0 cursor-pointer"
            onClick={onShare}
          >
            <MsIcon name="share" className="text-[18px]" />
          </button>
        </div>
        <p className="san-arabic text-base text-[var(--san-secondary-fixed)] leading-loose text-right" dir="rtl">
          «كَلِمَتَانِ خَفِيفَتَانِ عَلَى اللِّسَانِ، ثَقِيلَتَانِ فِي الْمِيزَانِ، حَبِيبَتَانِ إِلَى الرَّحْمَٰنِ: سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ»
        </p>
        <blockquote className="text-sm text-[var(--san-on-surface)] leading-relaxed italic pt-2 m-0">
          &ldquo;Two words are light on the tongue, heavy on the balance, and beloved to the Most Merciful:
          &apos;Subhan-Allahi wa bihamdihi&apos; and &apos;Subhan-Allahil-Azim&apos;.&rdquo;
        </blockquote>
        <div className="pt-2 flex items-center justify-between text-[var(--san-on-surface-variant)]">
          <span className="text-[11px] text-[var(--san-primary)] font-medium">Sahih al-Bukhari 6406</span>
          <span className="text-[11px]">Book of Invocations</span>
        </div>
      </div>

      <p className="text-center text-[9px] text-[var(--san-on-surface-variant)] opacity-25 pb-1 tracking-wider">
        Etsabeeh
      </p>
    </div>
  )
}
