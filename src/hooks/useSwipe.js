import { useEffect } from 'react'

const MIN_DISTANCE = 24 // px — below this it's a tap, not a swipe
const MAX_DURATION = 900 // ms — a slow drag isn't a swipe either

/**
 * Swipe-to-turn on a given element.
 *
 * Attached with { passive: false } so we can suppress the pull-to-refresh and
 * rubber-band scrolling that otherwise fire while you're steering.
 */
export function useSwipe(ref, onSwipe) {
  useEffect(() => {
    const node = ref.current
    if (!node) return undefined

    let startX = 0
    let startY = 0
    let startTime = 0
    let tracking = false

    const onTouchStart = (event) => {
      if (event.touches.length !== 1) return
      const touch = event.touches[0]
      startX = touch.clientX
      startY = touch.clientY
      startTime = Date.now()
      tracking = true
    }

    const onTouchMove = (event) => {
      // Stop the page from scrolling under the player's thumb.
      if (tracking) event.preventDefault()
    }

    const onTouchEnd = (event) => {
      if (!tracking) return
      tracking = false

      const touch = event.changedTouches[0]
      if (!touch) return
      if (Date.now() - startTime > MAX_DURATION) return

      const dx = touch.clientX - startX
      const dy = touch.clientY - startY
      const absX = Math.abs(dx)
      const absY = Math.abs(dy)

      if (Math.max(absX, absY) < MIN_DISTANCE) return

      if (absX > absY) onSwipe(dx > 0 ? 'right' : 'left')
      else onSwipe(dy > 0 ? 'down' : 'up')
    }

    node.addEventListener('touchstart', onTouchStart, { passive: true })
    node.addEventListener('touchmove', onTouchMove, { passive: false })
    node.addEventListener('touchend', onTouchEnd, { passive: true })
    node.addEventListener('touchcancel', onTouchEnd, { passive: true })

    return () => {
      node.removeEventListener('touchstart', onTouchStart)
      node.removeEventListener('touchmove', onTouchMove)
      node.removeEventListener('touchend', onTouchEnd)
      node.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [ref, onSwipe])
}
