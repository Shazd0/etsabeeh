import type { CSSProperties } from 'react'

type MsIconProps = {
  name: string
  fill?: boolean
  className?: string
  style?: CSSProperties
}

/** Material Symbols ligature icon — never rely on inherited body fonts. */
export function MsIcon({ name, fill = false, className = '', style }: MsIconProps) {
  return (
    <span
      className={`material-symbols-outlined ${className}`.trim()}
      data-icon={name}
      style={{
        fontFamily: "'Material Symbols Outlined'",
        fontVariationSettings: fill ? "'FILL' 1, 'wght' 500, 'GRAD' 0, 'opsz' 24" : undefined,
        ...style,
      }}
      aria-hidden="true"
    >
      {name}
    </span>
  )
}
