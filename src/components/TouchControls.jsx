import { playTurn } from '../game/audio'

const BUTTONS = [
  { direction: 'up', label: 'Up', glyph: '▲', className: 'dpad__btn dpad__btn--up' },
  { direction: 'left', label: 'Left', glyph: '◀', className: 'dpad__btn dpad__btn--left' },
  { direction: 'right', label: 'Right', glyph: '▶', className: 'dpad__btn dpad__btn--right' },
  { direction: 'down', label: 'Down', glyph: '▼', className: 'dpad__btn dpad__btn--down' },
]

/**
 * On-screen D-pad — the fallback for anyone who'd rather not swipe, and the
 * only control that works one-handed on a phone.
 *
 * Driven from pointerdown rather than click so a turn registers on the way
 * down, which at 10 ticks a second is the difference between landing a turn
 * and missing it.
 */
export default function TouchControls({ onTurn, muted }) {
  const handlePress = (direction) => (event) => {
    event.preventDefault()
    if (!muted) playTurn()
    onTurn(direction)
  }

  return (
    <div className="dpad" role="group" aria-label="Direction pad">
      <div className="dpad__grid">
        {BUTTONS.map(({ direction, label, glyph, className }) => (
          <button
            key={direction}
            type="button"
            className={className}
            aria-label={label}
            onPointerDown={handlePress(direction)}
            onContextMenu={(event) => event.preventDefault()}
          >
            <span aria-hidden="true">{glyph}</span>
          </button>
        ))}
        <span className="dpad__hub" aria-hidden="true" />
      </div>
    </div>
  )
}
