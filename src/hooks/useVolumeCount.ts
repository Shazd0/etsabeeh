import { useEffect, useRef } from 'react'

type Options = {
  enabled: boolean
  active: boolean
  onIncrement: () => void
}

/** Treat hardware / media volume-up as a bead tap while Counter is active. */
export function useVolumeCount({ enabled, active, onIncrement }: Options): void {
  const onIncRef = useRef(onIncrement)

  useEffect(() => {
    onIncRef.current = onIncrement
  }, [onIncrement])

  useEffect(() => {
    if (!enabled || !active) return

    const isTypingTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false
      const tag = el.tagName
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
    }

    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || isTypingTarget(document.activeElement)) return
      const key = e.key
      const code = e.code
      const isVolUp =
        key === 'AudioVolumeUp' ||
        key === 'VolumeUp' ||
        code === 'AudioVolumeUp' ||
        code === 'VolumeUp' ||
        (key === '=' && e.shiftKey) ||
        key === '+'
      if (!isVolUp) return
      e.preventDefault()
      e.stopPropagation()
      onIncRef.current()
    }

    window.addEventListener('keydown', onKey, { capture: true })
    return () => window.removeEventListener('keydown', onKey, { capture: true })
  }, [enabled, active])
}
