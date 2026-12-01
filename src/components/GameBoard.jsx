import { useCallback, useEffect, useRef } from 'react'
import { COLS, ROWS } from '../game/constants'
import { readTheme, render } from '../game/render'
import { useElementSize } from '../hooks/useElementSize'
import { useSwipe } from '../hooks/useSwipe'

/**
 * The canvas and its chrome.
 *
 * Game state arrives as props but painting runs on its own rAF loop reading a
 * ref, so the food keeps breathing at 60fps no matter how slow the tick is.
 */
export default function GameBoard({ snake, food, direction, status, score, onTurn, onStart }) {
  const fitRef = useRef(null)
  const frameRef = useRef(null)
  const canvasRef = useRef(null)
  const themeRef = useRef(null)
  const stateRef = useRef({ snake, food, direction, status })

  stateRef.current = { snake, food, direction, status }

  // Measure the available box and derive the largest square that fits, rather
  // than asking CSS for a square via aspect-ratio: once a max-width or
  // max-height clamps one axis, the other keeps its size and the "square"
  // quietly becomes a rectangle. The frame gets its size from here instead.
  const { width, height } = useElementSize(fitRef)
  const side = Math.floor(Math.max(0, Math.min(width, height)))

  useSwipe(frameRef, onTurn)

  // Size the backing store for the display density, then work in CSS pixels.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || side <= 0) return

    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    canvas.width = Math.round(side * dpr)
    canvas.height = Math.round(side * dpr)
    canvas.style.width = `${side}px`
    canvas.style.height = `${side}px`

    const ctx = canvas.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    themeRef.current = readTheme(canvas)
  }, [side])

  // Paint loop.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || side <= 0) return undefined

    const ctx = canvas.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    const size = side / COLS
    let raf

    const paint = (time) => {
      const current = stateRef.current
      render(ctx, {
        snake: current.snake,
        food: current.food,
        direction: current.direction,
        dead: current.status === 'over',
        size,
        theme: themeRef.current || readTheme(canvas),
        time,
        dpr,
      })
      raf = window.requestAnimationFrame(paint)
    }

    raf = window.requestAnimationFrame(paint)
    return () => window.cancelAnimationFrame(raf)
  }, [side])

  const handleClick = useCallback(() => {
    if (status === 'idle' || status === 'paused') onStart()
  }, [status, onStart])

  return (
    <div className="board">
      <div className="board__fit" ref={fitRef}>
        <div
          className="board__frame"
          ref={frameRef}
          onClick={handleClick}
          style={{ width: side || undefined, height: side || undefined }}
        >
          <canvas
            ref={canvasRef}
            className="board__canvas"
            role="img"
            aria-label={`Snake game board, ${COLS} by ${ROWS} cells. Score ${score}.`}
          />

          {status === 'idle' && (
            <div className="board__overlay">
              <p className="board__kicker">Ready</p>
              <p className="board__hint">
                <span className="board__hint-desktop">Arrow keys or WASD to steer</span>
                <span className="board__hint-touch">Swipe anywhere, or use the pad</span>
              </p>
              <span className="board__cta">Press any direction to begin</span>
            </div>
          )}

          {status === 'paused' && (
            <div className="board__overlay">
              <p className="board__kicker">Paused</p>
              <span className="board__cta">Tap the board or press space to resume</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
