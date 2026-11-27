import { useCallback, useEffect, useRef, useState } from 'react'
import { haptic } from '../haptics'

type EdgeSwipeOptions = {
  enabled?: boolean
  edgeWidth?: number
  threshold?: number
  maxPull?: number
  onBack: () => boolean
}

type SwipeVisual = {
  active: boolean
  progress: number
  offset: number
}

/**
 * iOS-style left-edge swipe to go back.
 * Intentionally does not transform the app shell (that breaks page scroll).
 */
export function useEdgeSwipeBack({
  enabled = true,
  edgeWidth = 18,
  threshold = 80,
  maxPull = 120,
  onBack,
}: EdgeSwipeOptions): SwipeVisual {
  const [visual, setVisual] = useState<SwipeVisual>({
    active: false,
    progress: 0,
    offset: 0,
  })

  const tracking = useRef(false)
  const startX = useRef(0)
  const startY = useRef(0)
  const lastX = useRef(0)
  const decided = useRef(false)
  const onBackRef = useRef(onBack)

  useEffect(() => {
    onBackRef.current = onBack
  }, [onBack])

  const reset = useCallback(() => {
    tracking.current = false
    decided.current = false
    setVisual({ active: false, progress: 0, offset: 0 })
  }, [])

  useEffect(() => {
    if (!enabled) return

    const isInteractive = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false
      return Boolean(
        target.closest(
          'input, textarea, select, [contenteditable="true"], .san-zikr-picker-panel, .reader-scroll, .overlay-modal',
        ),
      )
    }

    const isRtl = () => document.documentElement.dir === 'rtl'

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return
      const touch = event.touches[0]
      if (!touch) return
      if (isInteractive(event.target)) return
      const rtl = isRtl()
      const fromEdge = rtl
        ? touch.clientX >= window.innerWidth - edgeWidth
        : touch.clientX <= edgeWidth
      if (!fromEdge) return

      tracking.current = true
      decided.current = false
      startX.current = touch.clientX
      startY.current = touch.clientY
      lastX.current = touch.clientX
    }

    const onTouchMove = (event: TouchEvent) => {
      if (!tracking.current) return
      const touch = event.touches[0]
      if (!touch) return

      const rawDx = touch.clientX - startX.current
      const dx = isRtl() ? -rawDx : rawDx
      const dy = touch.clientY - startY.current
      lastX.current = touch.clientX

      if (!decided.current) {
        // Prefer scroll: any clear vertical intent cancels the gesture.
        if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) {
          reset()
          return
        }
        // Only lock into back-swipe after clear horizontal intent.
        if (dx > 28 && dx > Math.abs(dy) * 1.6) {
          decided.current = true
          haptic('selection')
        } else {
          return
        }
      }

      // Only block native scroll after the gesture is clearly a back-swipe.
      if (event.cancelable) event.preventDefault()

      const clamped = Math.max(0, Math.min(maxPull, dx))
      const progress = Math.min(1, clamped / threshold)
      setVisual({ active: true, progress, offset: clamped })
    }

    const onTouchEnd = () => {
      if (!tracking.current) return
      const rawDx = lastX.current - startX.current
      const dx = isRtl() ? -rawDx : rawDx
      const shouldBack = decided.current && dx >= threshold

      if (shouldBack) {
        haptic('back')
        onBackRef.current()
      }

      reset()
    }

    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchEnd, { passive: true })

    return () => {
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [edgeWidth, enabled, maxPull, reset, threshold])

  return visual
}
