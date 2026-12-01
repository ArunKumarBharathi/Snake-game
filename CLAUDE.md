# Snakeyy — migrate to React + modern UI

## Context

This is a vanilla JS canvas snake game (Firebase-hosted, static) that I'm
migrating to React with a design refresh to match my portfolio site's visual
language. The current repo has: index.html, index.js, snake.js, Food.js,
index.css, firebase.json, 404.html, audio files, and a favicon image.

## Goal

1. Rebuild as a Vite + React app (plain JS, not TypeScript — keep it simple).
2. Preserve the exact game logic/feel, fixing the known bugs below.
3. Give it a modern, sleek dark UI matching my portfolio's design system
   (tokens below) — glowing/soft-lit visual style, not flat shapes on a plain
   background.
4. Add mobile support: touch/swipe controls plus an on-screen D-pad fallback,
   and a canvas that resizes to fit the viewport instead of a fixed 450x450.
5. Keep it deployable as a static site to Firebase Hosting (existing
   firebase.json targets "snakeyy" — update `public` to Vite's `dist` output;
   drop the unused "snake-game-207d1" hosting target, it's a leftover and
   both targets point at the same thing).

## Preserve exactly (game feel)

- Toroidal movement: snake wraps around the canvas edge instead of dying on
  the wall (see the x/y wrap logic in the original `snake.js` update()).
- Direction can't reverse directly into itself (can't go left while moving
  right, etc. — see the keydown handler in the original index.js).
- Self-collision ends the game (snake head overlapping its own body).
- Score increments per food eaten, snake grows by one segment per food.
- Sound on eat and on game over (Mariocoin.mp3 / Mario Game Over.mp3 —
  double check the actual filenames in the repo match what the code
  references; there's a space-vs-underscore mismatch to resolve one way or
  the other).
- Game-over shows score and offers a restart, without a full page reload —
  reset game state in React instead of calling location.reload().

## Known bugs to actually fix (not just carry over)

- Food can currently spawn on top of the snake's own body (only checked
  against the head, not the full body array) — fix the spawn logic to avoid
  snake-occupied cells.
- No difficulty scaling — tick interval is a flat 200ms forever. Add a
  gentle speed increase as score climbs (with a sane floor so it doesn't
  become unplayable).
- No touch support at all currently — this is the main gap, not an
  afterthought.

## Design system to match (from my portfolio, deep-teal-on-blue-black mix)

Fonts (Google Fonts):
- Headings/UI: Archivo (variable wdth/wght axis), weight ~700, letter-spacing
  about -0.03em
- Small labels/mono/HUD text: Spline Sans Mono

Colors (dark theme, CSS custom properties):
```css
:root {
  --void: #06090E;
  --panel: #0C121B;
  --panel-2: #101823;
  --board: #0A1018;
  --grid: rgba(146,186,196,.16);
  --edge: rgba(146,186,196,.15);
  --hair: rgba(146,186,196,.11);

  --text: #E9EFF7;
  --dim: #9BB2BC;
  --faint: #6C8490;

  --snake-head: #FF7D94;   /* rose */
  --snake-body: #FF7D94;
  --snake-glow: #FF7D94;

  --food: #45E0A8;         /* mint */
  --food-glow: #45E0A8;

  --score-accent: #45E0A8;
}
```
Snakeyy's card on my portfolio uses `--rose` as its accent (food/score/glow),
against the dark void/panel background. Carry that through: rose for the
snake or the food/score elements, soft glow (CSS blur/box-shadow, not just
flat fill) behind moving elements, rounded-corner panel chrome around the
canvas instead of a plain gray border, score shown as a mono-font HUD label
rather than a plain h1.

Overall visual register: the "lit" style from my portfolio's card artwork —
gradient fills, soft glows behind strokes, small mono captions — not flat
colors on a plain background.

## What to leave alone

- Don't touch git remotes or SSH config — this folder already has the right
  personal GitHub identity and remote set up.
- Don't add a backend, database, or auth — this stays a static client-only
  game.
- Don't over-engineer state management — useState/useReducer in a couple of
  components is plenty for a game this size.

## Workflow

Start by reading all existing files in this repo so you understand current
behavior exactly, then propose the component breakdown (e.g. GameBoard,
Scoreboard, GameOverModal, TouchControls) before writing code. Run `npm run
dev` and actually check the canvas renders and controls work before telling
me it's done.