import { COLS, ROWS } from './constants.js'

// ---------------------------------------------------------------------------
// Canvas painter.
//
// Nothing here is flat-filled. Every moving element gets a bloom pass before
// its body pass, the snake tapers and shifts hue from head to tail, and the
// board carries a vignette plus a hairline grid so the glow has something to
// sit against.
// ---------------------------------------------------------------------------

/**
 * Read the palette straight out of the CSS custom properties, so index.css
 * stays the single source of truth for colour.
 */
export function readTheme(element) {
  const style = getComputedStyle(element)
  const get = (name, fallback) => style.getPropertyValue(name).trim() || fallback
  return {
    board: get('--board', '#0A1018'),
    grid: get('--grid', 'rgba(146,186,196,.16)'),
    snakeHead: get('--snake-head', '#FF7D94'),
    snakeTail: get('--snake-tail', '#B8415C'),
    snakeCore: get('--snake-core', '#FFD7DF'),
    food: get('--food', '#45E0A8'),
    foodCore: get('--food-core', '#DFFFF2'),
  }
}

const TAU = Math.PI * 2

/** Blend two hex colours. t=0 → a, t=1 → b. */
function mix(a, b, t) {
  const pa = parseHex(a)
  const pb = parseHex(b)
  const ch = (i) => Math.round(pa[i] + (pb[i] - pa[i]) * t)
  return `rgb(${ch(0)}, ${ch(1)}, ${ch(2)})`
}

function parseHex(hex) {
  let h = hex.replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ]
}

function withAlpha(hex, alpha) {
  const [r, g, b] = parseHex(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** Grid cell → pixel centre. */
const centre = (cell, size) => ({ x: cell.x * size + size / 2, y: cell.y * size + size / 2 })

/** Two cells are drawable as a straight link only if they're actually neighbours. */
const adjacent = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1

// ---------------------------------------------------------------------------

function drawBoard(ctx, { width, height, theme }) {
  ctx.fillStyle = theme.board
  ctx.fillRect(0, 0, width, height)

  // A faint pool of light from the centre so the board isn't a dead rectangle.
  const bloom = ctx.createRadialGradient(
    width / 2, height / 2, 0,
    width / 2, height / 2, Math.max(width, height) * 0.7,
  )
  bloom.addColorStop(0, 'rgba(69, 224, 168, 0.045)')
  bloom.addColorStop(0.55, 'rgba(69, 224, 168, 0.014)')
  bloom.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = bloom
  ctx.fillRect(0, 0, width, height)
}

function drawGrid(ctx, { size, theme, dpr }) {
  ctx.save()
  ctx.strokeStyle = theme.grid
  ctx.lineWidth = Math.max(0.5, 1 / dpr)
  ctx.globalAlpha = 0.5
  ctx.beginPath()
  for (let c = 1; c < COLS; c++) {
    const x = Math.round(c * size) + 0.5 / dpr
    ctx.moveTo(x, 0)
    ctx.lineTo(x, ROWS * size)
  }
  for (let r = 1; r < ROWS; r++) {
    const y = Math.round(r * size) + 0.5 / dpr
    ctx.moveTo(0, y)
    ctx.lineTo(COLS * size, y)
  }
  ctx.stroke()
  ctx.restore()
}

function drawVignette(ctx, { width, height }) {
  const v = ctx.createRadialGradient(
    width / 2, height / 2, Math.min(width, height) * 0.32,
    width / 2, height / 2, Math.max(width, height) * 0.78,
  )
  v.addColorStop(0, 'rgba(0, 0, 0, 0)')
  v.addColorStop(1, 'rgba(2, 4, 8, 0.55)')
  ctx.fillStyle = v
  ctx.fillRect(0, 0, width, height)
}

// ---------------------------------------------------------------------------

function drawFood(ctx, { food, size, theme, time }) {
  if (!food) return

  const { x, y } = centre(food, size)
  // Breathe, so it reads as alive next to the snake's hard motion.
  const pulse = 0.5 + 0.5 * Math.sin(time / 420)
  const radius = size * (0.3 + 0.05 * pulse)

  ctx.save()

  // Outer halo.
  const halo = ctx.createRadialGradient(x, y, radius * 0.4, x, y, size * (1.5 + 0.35 * pulse))
  halo.addColorStop(0, withAlpha(theme.food, 0.42))
  halo.addColorStop(0.45, withAlpha(theme.food, 0.11))
  halo.addColorStop(1, withAlpha(theme.food, 0))
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(x, y, size * 1.9, 0, TAU)
  ctx.fill()

  // The orb itself, lit from the top-left.
  ctx.shadowColor = withAlpha(theme.food, 0.95)
  ctx.shadowBlur = size * (1.0 + 0.3 * pulse)
  const body = ctx.createRadialGradient(
    x - radius * 0.34, y - radius * 0.4, radius * 0.08,
    x, y, radius,
  )
  body.addColorStop(0, theme.foodCore)
  body.addColorStop(0.42, theme.food)
  body.addColorStop(1, mix(theme.food, '#0A1018', 0.42))
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, TAU)
  ctx.fill()

  // Specular pip.
  ctx.shadowBlur = 0
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'
  ctx.beginPath()
  ctx.arc(x - radius * 0.32, y - radius * 0.38, radius * 0.17, 0, TAU)
  ctx.fill()

  ctx.restore()
}

// ---------------------------------------------------------------------------

/**
 * Split the snake into runs of cells that are actually touching. A run ends
 * wherever the body crosses a board edge, so nothing is ever drawn straight
 * across the board to the opposite side.
 */
function runsOf(snake) {
  const runs = []
  let run = [0]
  for (let i = 1; i < snake.length; i++) {
    if (adjacent(snake[i - 1], snake[i])) run.push(i)
    else {
      runs.push(run)
      run = [i]
    }
  }
  runs.push(run)
  return runs
}

/**
 * Stroke the body tail-first.
 *
 * Two modes, because semi-transparent passes can't be drawn link by link: the
 * round caps of neighbouring links overlap, and at alpha < 1 every overlap
 * stacks into a bright dot, which reads as a dashed line. So a uniform pass
 * strokes each run as one continuous polyline (one composite per run), while
 * the tapering pass — which needs a different width and colour per link — is
 * drawn fully opaque, where overlap is invisible.
 */
function strokeBody(ctx, { snake, size, widthScale, colourAt, alpha, uniform }) {
  const n = snake.length
  if (n === 0) return

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  // t: 0 at the tail, 1 at the head.
  const tOf = (i) => (n === 1 ? 1 : 1 - i / (n - 1))

  if (uniform) {
    for (const run of runsOf(snake)) {
      // Size each run by its head-most cell (lowest index). A glow that
      // slightly over-covers the thin end is fine; one that under-covers the
      // thick end would leave the body poking out of its own bloom.
      const t = tOf(run[0])
      ctx.strokeStyle = colourAt(t)
      ctx.lineWidth = size * widthScale(t)

      if (run.length === 1) {
        const p = centre(snake[run[0]], size)
        ctx.fillStyle = ctx.strokeStyle
        ctx.beginPath()
        ctx.arc(p.x, p.y, ctx.lineWidth / 2, 0, TAU)
        ctx.fill()
      } else {
        ctx.beginPath()
        run.forEach((index, k) => {
          const p = centre(snake[index], size)
          if (k === 0) ctx.moveTo(p.x, p.y)
          else ctx.lineTo(p.x, p.y)
        })
        ctx.stroke()
      }
    }
    ctx.restore()
    return
  }

  for (let i = n - 1; i >= 0; i--) {
    const t = tOf(i)
    const lineWidth = size * widthScale(t)
    const colour = colourAt(t)
    const a = centre(snake[i], size)

    if (i > 0 && adjacent(snake[i], snake[i - 1])) {
      const b = centre(snake[i - 1], size)
      ctx.strokeStyle = colour
      ctx.lineWidth = lineWidth
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
    } else {
      // Tail cap, or the cell on the far side of a wrap — draw it as a dot.
      ctx.fillStyle = colour
      ctx.beginPath()
      ctx.arc(a.x, a.y, lineWidth / 2, 0, TAU)
      ctx.fill()
    }
  }

  ctx.restore()
}

function drawSnake(ctx, { snake, direction, size, theme, dead }) {
  if (snake.length === 0) return

  const headColour = dead ? mix(theme.snakeHead, '#6C8490', 0.5) : theme.snakeHead
  const tailColour = dead ? mix(theme.snakeTail, '#6C8490', 0.55) : theme.snakeTail

  // Pass 1 — bloom. Wide, soft, low alpha, with a canvas shadow on top.
  ctx.save()
  ctx.shadowColor = withAlpha(theme.snakeHead, dead ? 0.3 : 0.85)
  ctx.shadowBlur = size * (dead ? 0.7 : 1.7)
  strokeBody(ctx, {
    snake, size,
    widthScale: (t) => 0.62 + 0.3 * t,
    colourAt: () => withAlpha(theme.snakeHead, dead ? 0.22 : 0.4),
    alpha: 1,
    uniform: true,
  })
  ctx.restore()

  // Pass 2 — the body, tapering and warming toward the head.
  strokeBody(ctx, {
    snake, size,
    widthScale: (t) => 0.5 + 0.34 * t,
    colourAt: (t) => mix(tailColour, headColour, Math.pow(t, 0.75)),
    alpha: 1,
  })

  // Pass 3 — a bright core highlight along the front third only.
  const frontCount = Math.max(1, Math.ceil(snake.length * 0.34))
  strokeBody(ctx, {
    snake: snake.slice(0, frontCount),
    size,
    widthScale: () => 0.2,
    colourAt: () => theme.snakeCore,
    alpha: dead ? 0.1 : 0.32,
    uniform: true,
  })

  drawHead(ctx, { head: snake[0], direction, size, theme, dead })
}

function drawHead(ctx, { head, direction, size, theme, dead }) {
  const { x, y } = centre(head, size)
  const radius = size * 0.42

  ctx.save()

  // A tight glint on the crown.
  ctx.shadowColor = withAlpha(theme.snakeHead, dead ? 0.25 : 0.9)
  ctx.shadowBlur = size * (dead ? 0.6 : 1.3)
  const dome = ctx.createRadialGradient(
    x - radius * 0.3, y - radius * 0.35, radius * 0.1,
    x, y, radius,
  )
  dome.addColorStop(0, dead ? mix(theme.snakeCore, '#6C8490', 0.5) : theme.snakeCore)
  dome.addColorStop(0.5, dead ? mix(theme.snakeHead, '#6C8490', 0.5) : theme.snakeHead)
  dome.addColorStop(1, mix(theme.snakeHead, '#0A1018', 0.3))
  ctx.fillStyle = dome
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, TAU)
  ctx.fill()

  // Eyes, set either side of the direction of travel.
  ctx.shadowBlur = 0
  const dirs = {
    up: { fx: 0, fy: -1, px: 1, py: 0 },
    down: { fx: 0, fy: 1, px: 1, py: 0 },
    left: { fx: -1, fy: 0, px: 0, py: 1 },
    right: { fx: 1, fy: 0, px: 0, py: 1 },
  }
  const d = dirs[direction] || dirs.right
  const forward = radius * 0.3
  const spread = radius * 0.42
  const eyeR = Math.max(1, radius * 0.19)

  for (const side of [-1, 1]) {
    const ex = x + d.fx * forward + d.px * spread * side
    const ey = y + d.fy * forward + d.py * spread * side
    ctx.fillStyle = dead ? 'rgba(10, 16, 24, 0.85)' : '#0A1018'
    ctx.beginPath()
    ctx.arc(ex, ey, eyeR, 0, TAU)
    ctx.fill()
    if (!dead) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
      ctx.beginPath()
      ctx.arc(ex - eyeR * 0.25, ey - eyeR * 0.3, eyeR * 0.4, 0, TAU)
      ctx.fill()
    }
  }

  ctx.restore()
}

// ---------------------------------------------------------------------------

/**
 * Paint one frame. `size` is the pixel size of a grid cell; the caller has
 * already scaled the context for devicePixelRatio.
 */
export function render(ctx, { snake, food, direction, size, theme, time, dead, dpr }) {
  const width = COLS * size
  const height = ROWS * size

  drawBoard(ctx, { width, height, theme })
  drawGrid(ctx, { size, theme, dpr })
  drawFood(ctx, { food, size, theme, time })
  drawSnake(ctx, { snake, direction, size, theme, dead })
  drawVignette(ctx, { width, height })
}
