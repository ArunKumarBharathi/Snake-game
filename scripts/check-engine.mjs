// Engine checks for the pure game logic — no test runner, no bundler:
// `npm test` runs this straight through Node.
import { COLS, ROWS, tickIntervalFor, BASE_TICK_MS, MIN_TICK_MS } from '../src/game/constants.js'
import { step, spawnFood, createInitialSnake } from '../src/game/engine.js'
import { reducer, init } from '../src/game/useSnakeGame.js'

let pass = 0, fail = 0
const ok = (name, cond) => { cond ? (pass++, console.log('  ok  ', name)) : (fail++, console.log('  FAIL', name)) }

// --- wrapping -------------------------------------------------------------
let r = step([{ x: COLS - 1, y: 5 }], 'right', null)
ok('wraps right edge -> x=0 in one tick', r.snake[0].x === 0 && r.snake[0].y === 5)

r = step([{ x: 0, y: 5 }], 'left', null)
ok('wraps left edge -> x=COLS-1', r.snake[0].x === COLS - 1)

r = step([{ x: 7, y: 0 }], 'up', null)
ok('wraps top edge -> y=ROWS-1', r.snake[0].y === ROWS - 1)

r = step([{ x: 7, y: ROWS - 1 }], 'down', null)
ok('wraps bottom edge -> y=0', r.snake[0].y === 0)

// --- eating & growth ------------------------------------------------------
r = step([{ x: 4, y: 4 }], 'right', { x: 5, y: 4 })
ok('eats food on the head cell', r.ate === true)
ok('grows by exactly one cell', r.snake.length === 2)
ok('respawns food', r.food !== null)

r = step([{ x: 4, y: 4 }, { x: 3, y: 4 }], 'right', { x: 20, y: 20 })
ok('length is preserved when not eating', r.snake.length === 2 && r.ate === false)
ok('tail follows the head', r.snake[1].x === 4 && r.snake[1].y === 4)

// --- self collision -------------------------------------------------------
// U-turn into the second segment.
const coiled = [{ x: 5, y: 5 }, { x: 5, y: 4 }, { x: 4, y: 4 }, { x: 4, y: 5 }]
// (5,5) -> (5,4) runs straight into the segment behind the head.
ok('dies turning into its own body', step(coiled, 'up', null).dead === true)
ok('does not die moving into open space', step(coiled, 'right', null).dead === false)
// (5,5) -> (4,5) is the tail cell, which vacates on this same tick, so it's legal.
ok('may follow its own vacating tail', step(coiled, 'left', null).dead === false)
// Defensive guard: if growth pinned the tail in place, that same move is a crash.
ok('growth pinning the tail makes it a crash', step(coiled, 'left', { x: 4, y: 5 }).dead === true)
ok('single-cell snake never self-collides', step([{ x: 0, y: 0 }], 'right', null).dead === false)

// --- food never spawns on the snake (the original bug) --------------------
const bodyCells = []
for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) bodyCells.push({ x, y })
const occupied = new Set(bodyCells.map(c => `${c.x},${c.y}`))
let collisions = 0
for (let i = 0; i < 20000; i++) {
  const f = spawnFood(bodyCells)
  if (occupied.has(`${f.x},${f.y}`)) collisions++
}
ok('20k spawns against a 400-cell body never land on it', collisions === 0)

// Full board -> no food possible, no crash.
const full = []
for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) full.push({ x, y })
ok('full board returns null instead of looping forever', spawnFood(full) === null)

// Spawn is reachable for every free cell (uniform over the complement).
const almost = full.slice(0, COLS * ROWS - 3)
const seen = new Set()
for (let i = 0; i < 500; i++) { const f = spawnFood(almost); seen.add(`${f.x},${f.y}`) }
ok('covers all 3 remaining free cells', seen.size === 3)

// --- difficulty curve -----------------------------------------------------
ok('opens at the original 200ms', tickIntervalFor(0) === BASE_TICK_MS)
ok('speeds up with score', tickIntervalFor(10) < tickIntervalFor(0))
ok('is monotonic', [...Array(60).keys()].every(s => tickIntervalFor(s + 1) <= tickIntervalFor(s)))
ok('never drops below the floor', tickIntervalFor(10000) === MIN_TICK_MS)

// --- initial state matches the original ----------------------------------
const s0 = createInitialSnake()
ok('starts as one cell at the top-left', s0.length === 1 && s0[0].x === 0 && s0[0].y === 0)

// --- reducer: starting, turning, restarting ------------------------------
const fresh = init()
const send = (state, ...actions) => actions.reduce((s, a) => reducer(s, a), state)
const turn = (direction) => ({ type: 'turn', direction })

ok('starts in idle', fresh.status === 'idle' && fresh.score === 0)
ok('idle board already has food', fresh.food !== null)

// The snake opens facing right, so these two presses are a no-op turn and a
// reversal respectively — but both still have to start the game.
ok('pressing the current direction starts the game',
  send(fresh, turn('right')).status === 'running')
ok('pressing the opposite direction starts the game',
  send(fresh, turn('left')).status === 'running')
ok('pressing a new direction starts the game and queues the turn', (() => {
  const s = send(fresh, turn('down'))
  return s.status === 'running' && s.queue.length === 1
})())
ok('a no-op turn queues nothing', send(fresh, turn('right')).queue.length === 0)
ok('a reversal queues nothing', send(fresh, turn('left')).queue.length === 0)

// Ticks only advance a running game.
ok('ticking an idle game does nothing', send(fresh, { type: 'tick' }) === fresh)
ok('ticking a paused game does nothing', (() => {
  const paused = send(fresh, turn('down'), { type: 'pause' })
  return send(paused, { type: 'tick' }) === paused
})())

// Two turns inside one tick must not fold the snake back on itself.
ok('a double turn cannot become a reversal', (() => {
  const s = send(fresh, turn('down'), turn('right'), turn('left'))
  return !s.queue.includes('left')
})())
ok('the turn queue is capped at two', (() => {
  const s = send(fresh, turn('down'), turn('right'), turn('up'), turn('left'))
  return s.queue.length <= 2
})())

// Pause round-trips.
ok('space toggles pause both ways', (() => {
  const running = send(fresh, turn('down'))
  const paused = send(running, { type: 'togglePause' })
  return paused.status === 'paused' && send(paused, { type: 'togglePause' }).status === 'running'
})())

// Resuming is not restarting.
ok('resuming from a pause keeps the run', (() => {
  const mid = { ...fresh, status: 'paused', score: 9, snake: [{ x: 4, y: 4 }, { x: 3, y: 4 }] }
  const resumed = send(mid, { type: 'start' })
  return resumed.status === 'running' && resumed.score === 9 && resumed.snake.length === 2
})())
ok('resuming keeps the same food', (() => {
  const mid = { ...fresh, status: 'paused', score: 9, food: { x: 11, y: 12 } }
  const f = send(mid, { type: 'start' }).food
  return f.x === 11 && f.y === 12
})())

ok('a direction press resumes a pause without resetting', (() => {
  const mid = { ...fresh, status: 'paused', score: 5, snake: [{ x: 4, y: 4 }, { x: 3, y: 4 }] }
  const s = send(mid, turn('down'))
  return s.status === 'running' && s.score === 5 && s.snake.length === 2
})())

// Restarting resets the run but keeps the record, and never touches the page.
ok('restart clears the run but keeps the best', (() => {
  const over = { ...fresh, status: 'over', score: 7, best: 7, snake: [{ x: 3, y: 3 }, { x: 2, y: 3 }] }
  const again = send(over, { type: 'start' })
  return again.status === 'running' && again.score === 0 && again.snake.length === 1 && again.best === 7
})())
ok('restart gives the new run its own food', (() => {
  const over = { ...fresh, status: 'over', score: 7, best: 7 }
  return send(over, { type: 'start' }).food !== null
})())
ok('a direction press is ignored once the game is over', (() => {
  const over = { ...fresh, status: 'over' }
  return send(over, turn('down')).status === 'over'
})())

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
