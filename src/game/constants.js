// ---------------------------------------------------------------------------
// Board geometry
//
// The original game was a fixed 450x450 canvas with 15px cells, i.e. a 30x30
// grid. We keep the grid identical so the game *feel* (how far a turn carries
// you, how much room you have) is unchanged, and let the pixel size of a cell
// float with the viewport instead.
// ---------------------------------------------------------------------------
export const COLS = 30
export const ROWS = 30

// ---------------------------------------------------------------------------
// Direction vectors, in grid units.
// ---------------------------------------------------------------------------
export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

export const OPPOSITE = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
}

// The original snake started at the top-left moving right (long=0, lat=1).
export const INITIAL_DIRECTION = 'right'
export const INITIAL_HEAD = { x: 0, y: 0 }

// ---------------------------------------------------------------------------
// Difficulty curve
//
// The original ran at a flat 200ms forever. We keep 200ms as the opening tempo
// and tighten it as the score climbs, with a floor that stays playable.
// ---------------------------------------------------------------------------
export const BASE_TICK_MS = 200
export const MIN_TICK_MS = 85
export const MS_PER_POINT = 4

export function tickIntervalFor(score) {
  return Math.max(MIN_TICK_MS, BASE_TICK_MS - score * MS_PER_POINT)
}

/** 0 → opening tempo, 1 → fastest the game ever gets. Used by the HUD meter. */
export function speedProgress(score) {
  const span = BASE_TICK_MS - MIN_TICK_MS
  return Math.min(1, (BASE_TICK_MS - tickIntervalFor(score)) / span)
}

export const BEST_SCORE_KEY = 'snakeyy.bestScore'
