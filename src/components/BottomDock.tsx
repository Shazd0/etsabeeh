import { MsIcon } from './MsIcon'
import type { TabName } from '../types'
import { haptic } from '../haptics'

type BottomDockProps = {
  tab: TabName
  setTab: (tab: TabName) => void
  labels?: Partial<Record<TabName, string>>
}

/** Classic 5-slot sanctuary dock — Qibla lives in the header chip. */
const SIDE_ITEMS: Array<{ tab: TabName; icon: string; labelKey: TabName; fallback: string }> = [
  { tab: 'home', icon: 'mosque', labelKey: 'home', fallback: 'Home' },
  { tab: 'library', icon: 'menu_book', labelKey: 'library', fallback: 'Library' },
  { tab: 'history', icon: 'history', labelKey: 'history', fallback: 'History' },
  { tab: 'settings', icon: 'tune', labelKey: 'settings', fallback: 'Settings' },
]

export function BottomDock({ tab, setTab, labels }: BottomDockProps) {
  const left = SIDE_ITEMS.slice(0, 2)
  const right = SIDE_ITEMS.slice(2)
  const labelFor = (key: TabName, fallback: string) => labels?.[key] || fallback

  const go = (next: TabName) => {
    if (next === tab) {
      haptic('selection')
      return
    }
    haptic('navigation')
    setTab(next)
  }

  return (
    <div className="san-dock-wrap pb-safe">
      <nav className="san-dock" aria-label="Primary">
        {left.map((item) => {
          const label = labelFor(item.labelKey, item.fallback)
          return (
            <button
              key={item.tab}
              type="button"
              aria-label={label}
              className="san-dock-item"
              data-active={tab === item.tab}
              aria-current={tab === item.tab ? 'page' : undefined}
              onClick={() => go(item.tab)}
            >
              <MsIcon name={item.icon} fill={tab === item.tab} className="text-[22px]" />
              <small>{label}</small>
            </button>
          )
        })}

        <div className="san-dock-orb-wrap">
          <button
            type="button"
            className="san-dock-orb"
            data-active={tab === 'counter'}
            aria-label={labelFor('counter', 'Counter')}
            aria-current={tab === 'counter' ? 'page' : undefined}
            onClick={() => go('counter')}
          >
            <MsIcon name="radio_button_checked" fill className="text-[26px]" />
          </button>
        </div>

        {right.map((item) => {
          const label = labelFor(item.labelKey, item.fallback)
          return (
            <button
              key={item.tab}
              type="button"
              aria-label={label}
              className="san-dock-item"
              data-active={tab === item.tab}
              aria-current={tab === item.tab ? 'page' : undefined}
              onClick={() => go(item.tab)}
            >
              <MsIcon name={item.icon} fill={tab === item.tab} className="text-[22px]" />
              <small>{label}</small>
            </button>
          )
        })}
      </nav>
    </div>
  )
}
