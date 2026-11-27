import { MsIcon } from './MsIcon'
import type { TabName } from '../types'
import { haptic } from '../haptics'

type AppHeaderProps = {
  tab: TabName
  hijriLabel: string
  hijriDay?: number
  hijriMonth?: number
  hijriYear?: number
  qiblaDirection: number | null
  geoError?: string
  soundEnabled?: boolean
  onSoundscapeClick?: () => void
  onProfileClick?: () => void
  onQiblaClick?: () => void
}

export function AppHeader({
  tab,
  hijriLabel,
  hijriDay,
  hijriMonth,
  hijriYear,
  qiblaDirection,
  geoError,
  soundEnabled = true,
  onSoundscapeClick,
  onProfileClick,
  onQiblaClick,
}: AppHeaderProps) {
  const hasQibla = qiblaDirection !== null && Number.isFinite(qiblaDirection)
  const dateLabel =
    hijriDay && hijriMonth && hijriYear
      ? `${hijriDay}/${hijriMonth}/${hijriYear}`
      : hijriLabel.replace(/\s*AH\s*$/i, '').trim()

  return (
    <header className="san-header pt-safe">
      <div className="san-header-inner">
        <div className="san-header-brand min-w-0 flex-1">
          <div className="san-header-logo">
            <img
              src="/logo.svg"
              alt="Etsabeeh"
              className="h-5 w-5 object-contain relative z-10"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
                const fallback = e.currentTarget.nextElementSibling as HTMLElement | null
                if (fallback) fallback.style.display = 'inline-block'
              }}
            />
            <MsIcon name="spa" fill className="text-[18px] text-[var(--san-primary)]" style={{ display: 'none' }} />
          </div>
          <div className="san-header-brand-text min-w-0">
            <p className="san-header-title">Etsabeeh</p>
            <p className="san-header-date" title={hijriLabel}>
              {dateLabel}
            </p>
          </div>
        </div>

        <div className="san-header-actions" data-tab={tab}>
          <button
            type="button"
            className="san-header-icon-btn san-header-qibla"
            data-active={tab === 'qibla'}
            title={
              geoError ||
              (hasQibla ? `Qibla ${qiblaDirection!.toFixed(0)}°` : 'Awqat & Qibla')
            }
            aria-label="Open Awqat and Qibla"
            aria-current={tab === 'qibla' ? 'page' : undefined}
            onClick={() => {
              haptic('navigation')
              onQiblaClick?.()
            }}
          >
            <MsIcon name="explore" className="text-[20px]" />
          </button>
          <button
            type="button"
            aria-label="Bead click sound"
            aria-pressed={soundEnabled}
            className="san-header-icon-btn"
            data-on={soundEnabled}
            onClick={() => {
              haptic('toggle')
              onSoundscapeClick?.()
            }}
          >
            <MsIcon name={soundEnabled ? 'volume_up' : 'volume_off'} className="text-[18px]" />
          </button>
          <button
            type="button"
            aria-label="Settings"
            className="san-header-profile"
            onClick={() => {
              haptic('navigation')
              onProfileClick?.()
            }}
          >
            <MsIcon name="person" className="text-[18px] text-[var(--san-on-primary)]" />
          </button>
        </div>
      </div>
    </header>
  )
}
