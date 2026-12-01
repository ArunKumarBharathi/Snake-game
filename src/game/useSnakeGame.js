import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import {
  BEST_SCORE_KEY,
  DIRECTIONS,
  INITIAL_DIRECTION,
  OPPOSITE,
  tickIntervalFor,
} from './constants.js'
import { createInitialSnake, spawnFood, step } from './engine.js'
import { playEat, playGameOver, playStart, unlockAudio } from './audio.js'

function readBestScore() {
  try {
    return Number(window.localStorage.getItem(BEST_SCORE_KEY)) || 0
  } catch {
    return 0
  }
}

function writeBestScore(score) {
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(score))
  } catch {
    /* private mode / blocked storage — the score just doesn't persist */
  }
}

function freshState() {
  const snake = createInitialSnake()
  return {
    status: 'idle', // idle | running | paused | over
    snake,
    direction: INITIAL_DIRECTION,
    // Turns are queued rather than applied immediately: pressing up-then-left
    // inside a single tick used to let you fold the snake back into itself.
    queue: [],
    food: spawnFood(snake),
    score: 0,
  }
}

export function init() {
  return { ...freshState(), best: readBestScore() }
}

export function reducer(state, action) {
  switch (action.type) {
    case 'start': {
      if (state.status === 'running') return state
      // Only a finished run resets. Resuming from a pause must keep the run:
      // the paused overlay says "tap the board to resume", and tapping it used
      // to throw the run away.
      if (state.status === 'idle' || state.status === 'paused') {
        return { ...state, status: 'running' }
      }
      return { ...freshState(), best: state.best, status: 'running' }
    }

    case 'reset':
      return { ...freshState(), best: state.best }

    case 'pause':
      return state.status === 'running' ? { ...state, status: 'paused' } : state

    case 'resume':
      return state.status === 'paused' ? { ...state, status: 'running' } : state

    case 'togglePause': {
      if (state.status === 'running') return { ...state, status: 'paused' }
      if (state.status === 'paused') return { ...state, status: 'running' }
      return state
    }

    case 'turn': {
      const next = action.direction
      if (!DIRECTIONS[next]) return state

      // A direction press also starts or resumes the game — and that has to
      // happen before the no-op checks below. The snake opens facing right, so
      // pressing the right arrow on the "press any direction to begin" screen
      // is a turn into the direction we're already heading: rejected as a
      // no-op, which left the game sitting in idle forever. Same for pressing
      // left, which is the opposite direction. Start first, then decide about
      // the turn itself.
      const status =
        state.status === 'idle' || state.status === 'paused' ? 'running' : state.status
      const started = status === state.status ? state : { ...state, status }

      // Compare against the last queued turn, not the rendered direction, so a
      // fast double-tap can't sneak a reversal through.
      const last = state.queue.length ? state.queue[state.queue.length - 1] : state.direction
      if (next === last || next === OPPOSITE[last]) return started
      if (state.queue.length >= 2) return started

      return { ...started, queue: [...state.queue, next] }
    }

    case 'tick': {
      if (state.status !== 'running') return state

      const [nextDirection, ...rest] =
        state.queue.length > 0 ? state.queue : [state.direction]
      const queue = state.queue.length > 0 ? rest : []

      const result = step(state.snake, nextDirection, state.food)

      if (result.dead) {
        const best = Math.max(state.best, state.score)
        if (best !== state.best) writeBestScore(best)
        return { ...state, direction: nextDirection, queue: [], status: 'over', best }
      }

      const score = state.score + (result.ate ? 1 : 0)
      return {
        ...state,
        direction: nextDirection,
        queue,
        snake: result.snake,
        food: result.food,
        score,
      }
    }

    default:
      return state
  }
}

export function useSnakeGame({ muted }) {
  const [state, dispatch] = useReducer(reducer, undefined, init)
  const { status, score } = state

  // -- the clock -------------------------------------------------------
  // A self-rescheduling timeout rather than setInterval, so the interval can
  // tighten as the score climbs without tearing down a fixed-rate timer.
  useEffect(() => {
    if (status !== 'running') return undefined

    let timer
    let cancelled = false
    const schedule = () => {
      timer = window.setTimeout(() => {
        if (cancelled) return
        dispatch({ type: 'tick' })
        schedule()
      }, tickIntervalFor(score))
    }
    schedule()

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [status, score])

  // -- sound -----------------------------------------------------------
  const prevScore = useRef(score)
  const prevStatus = useRef(status)

  useEffect(() => {
    if (!muted) {
      if (score > prevScore.current) playEat(score)
      if (status === 'over' && prevStatus.current !== 'over') playGameOver()
      if (status === 'running' && prevStatus.current === 'idle') playStart()
    }
    prevScore.current = score
    prevStatus.current = status
  }, [score, status, muted])

  // -- pause when the tab goes away -------------------------------------
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) dispatch({ type: 'pause' })
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // -- keyboard ----------------------------------------------------------
  const KEY_MAP = useMemo(
    () => ({
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
    }),
    [],
  )

  useEffect(() => {
    const onKeyDown = (event) => {
      const direction = KEY_MAP[event.code]
      if (direction) {
        event.preventDefault()
        unlockAudio()
        if (state.status === 'over') return
        dispatch({ type: 'turn', direction })
        return
      }

      if (event.code === 'Space' || event.code === 'Enter') {
        event.preventDefault()
        unlockAudio()
        if (state.status === 'over' || state.status === 'idle') dispatch({ type: 'start' })
        else dispatch({ type: 'togglePause' })
        return
      }

      if (event.code === 'KeyP') {
        event.preventDefault()
        dispatch({ type: 'togglePause' })
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [KEY_MAP, state.status])

  const turn = useCallback((direction) => {
    unlockAudio()
    dispatch({ type: 'turn', direction })
  }, [])

  const start = useCallback(() => {
    unlockAudio()
    dispatch({ type: 'start' })
  }, [])

  const restart = useCallback(() => {
    unlockAudio()
    dispatch({ type: 'start' })
  }, [])

  const togglePause = useCallback(() => dispatch({ type: 'togglePause' }), [])

  return { state, turn, start, restart, togglePause }
}
