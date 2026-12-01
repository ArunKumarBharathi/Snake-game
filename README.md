<h1 align="center">Snakeyy</h1>

<p align="center">
  A wrap-around snake game — rose on blue-black, lit rather than flat.<br />
  <a href="https://snakeyy.web.app/">snakeyy.web.app</a>
</p>

---

## About

Originally a vanilla-JS canvas game; rebuilt as a **Vite + React** app with a
design refresh, mobile controls, and the original's rough edges fixed. The game
itself still plays exactly the same: a 30 × 30 board, one cell per tick, edges
that wrap.

## Controls

| Input | Action |
| --- | --- |
| <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> or <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> | Steer |
| Swipe anywhere on the board | Steer (touch) |
| On-screen D-pad | Steer (touch) |
| <kbd>Space</kbd> / <kbd>Enter</kbd> | Start, pause, restart |
| <kbd>P</kbd> | Pause |

Touch is fully supported — swipe gestures plus a D-pad fallback, and the board
scales to the viewport instead of sitting at a fixed 450 × 450.

## Rules

- **The edges wrap.** Running off the right side brings you back on the left.
  The only thing that can kill you is yourself.
- Each food grows the snake by one cell and adds a point.
- **The game speeds up as you score** — 200 ms per tick at the start, tightening
  by 4 ms per point down to a floor of 85 ms.

## What changed from the original

| | Before | Now |
| --- | --- | --- |
| Food spawning | Could land under the snake's own body (only the head was checked) | Chosen uniformly from the unoccupied cells |
| Difficulty | Flat 200 ms forever | Tightens with score, with a playable floor |
| Touch | None | Swipe + on-screen D-pad |
| Board size | Fixed 450 × 450 | Fits the viewport, device-pixel sharp |
| Wrapping | Spent a tick off-canvas before reappearing | Wraps in a single tick |
| Restart | `location.reload()` | Resets React state in place |
| Sound | Two Mario mp3s | Synthesised with the Web Audio API |
| Score | `<h1>Score : n</h1>` | Mono HUD with score, best, length and a speed meter |

Best score persists in `localStorage`, as does the mute setting.

## Development

```bash
npm install
npm run dev      # vite dev server on :5173
npm test         # engine checks — pure logic, no test runner needed
npm run build    # production build into dist/
npm run preview  # serve the built output
```

In development only, live game state is exposed on `window.__snakeyy` for
debugging. It is stripped from production builds.

### Structure

```
src/
  game/
    constants.js     board geometry, direction vectors, difficulty curve
    engine.js        pure step / spawn / collision logic
    useSnakeGame.js  reducer, tick clock, keyboard input
    render.js        canvas painter — glows, gradients, grid
    audio.js         Web Audio synthesis
  components/
    GameBoard.jsx    canvas, DPR and viewport sizing
    Scoreboard.jsx   HUD
    GameOverModal.jsx
    TouchControls.jsx
  hooks/
    useSwipe.js
    useElementSize.js
public/
  icon.svg            favicon, drawn to stay legible at 16px
  favicon-32.png      PNG fallback for older Safari
  apple-touch-icon.png
  icon-192.png        \
  icon-512.png        /  manifest icons
  manifest.webmanifest
  404.html
```

The icon is an SVG rendered to PNG at the sizes iOS and the manifest need. The
manifest makes the game installable to a phone home screen, which is why the
raster sizes exist at all.

Game logic lives in `engine.js` as pure functions, so `npm test` can exercise
wrapping, growth, self-collision and food spawning without a browser.

## Deployment

Static, client-only, hosted on Firebase Hosting (`snakeyy` target, serving
`dist/`). Pushes to `main` build and deploy via GitHub Actions; pull requests
get a preview channel.

```bash
npm run deploy
```
