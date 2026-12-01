import { COLS, ROWS, DIRECTIONS, INITIAL_DIRECTION, INITIAL_HEAD } from './constants.js'

// The snake is an array of grid cells, head first, tail last.
// Length 1 at the start, +1 cell per food — same as the original.

const same = (a, b) => a.x === b.x && a.y === b.y

/**
 * Toroidal wrap. The original intended this but checked the *previous*
 * position, which let the snake spend a tick off-canvas before reappearing.
 * A plain modulo gives the same wrap-around feel with no off-board frame.
 */
function wrap({ x, y }) {
  return {
    x: (x + COLS) % COLS,
    y: (y + ROWS) % ROWS,
  }
}

/**
 * Pick a free cell for the next food.
 *
 * The original only avoided the head, so food could spawn underneath the
 * body and be impossible to reach. We build the set of occupied cells and
 * choose uniformly from what's left.
 */
export function spawnFood(snake, random = Math.random) {
  const occupied = new Set(snake.map((cell) => cell.y * COLS + cell.x))
  const free = []
  for (let i = 0; i < COLS * ROWS; i++) {
    if (!occupied.has(i)) free.push(i)
  }
  if (free.length === 0) return null // board full — a perfect game
  const index = free[Math.floor(random() * free.length)]
  return { x: index % COLS, y: Math.floor(index / COLS) }
}

export function createInitialSnake() {
  return [{ ...INITIAL_HEAD }]
}

/**
 * Advance the game one tick.
 *
 * Returns { snake, food, ate, dead } — pure, so the reducer stays trivial.
 */
export function step(snake, direction, food, random = Math.random) {
  const vector = DIRECTIONS[direction]
  const head = wrap({ x: snake[0].x + vector.x, y: snake[0].y + vector.y })

  const ate = food !== null && same(head, food)

  // The tail vacates its cell on this same tick, so moving into it is legal —
  // unless we just ate, in which case the tail stays put and it is a crash.
  const blocking = ate ? snake : snake.slice(0, -1)
  if (blocking.some((cell) => same(cell, head))) {
    return { snake, food, ate: false, dead: true }
  }

  const next = ate ? [head, ...snake] : [head, ...snake.slice(0, -1)]

  return {
    snake: next,
    food: ate ? spawnFood(next, random) : food,
    ate,
    dead: false,
  }
}

export { INITIAL_DIRECTION }
