import { speedProgress, tickIntervalFor } from '../game/constants'

function Stat({ label, value, accent }) {
  return (
    <div className={`stat${accent ? ' stat--accent' : ''}`}>
      <span className="stat__label">{label}</span>
      <span className="stat__value">{String(value).padStart(2, '0')}</span>
    </div>
  )
}

export default function Scoreboard({ score, best, length, status, muted, onToggleMute, onTogglePause }) {
  const progress = speedProgress(score)
  const stepsPerSecond = (1000 / tickIntervalFor(score)).toFixed(1)

  return (
    <aside className="hud">
      <div className="hud__stats">
        <Stat label="Score" value={score} accent />
        <Stat label="Best" value={best} />
        <Stat label="Length" value={length} />
      </div>

      <div className="hud__speed">
        <div className="hud__speed-head">
          <span className="hud__speed-label">Speed</span>
          <span className="hud__speed-value">{stepsPerSecond} cps</span>
        </div>
        <div className="meter" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Speed">
          <div className="meter__fill" style={{ transform: `scaleX(${Math.max(0.02, progress)})` }} />
        </div>
      </div>

      <div className="hud__actions">
        <button
          type="button"
          className="chip"
          onClick={onTogglePause}
          disabled={status !== 'running' && status !== 'paused'}
        >
          {status === 'paused' ? 'Resume' : 'Pause'}
        </button>
        <button
          type="button"
          className="chip"
          onClick={onToggleMute}
          aria-pressed={muted}
          aria-label={muted ? 'Unmute sound' : 'Mute sound'}
        >
          {muted ? 'Sound off' : 'Sound on'}
        </button>
      </div>

      <dl className="keys">
        <div className="keys__row">
          <dt><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd></dt>
          <dd>Steer</dd>
        </div>
        <div className="keys__row">
          <dt><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></dt>
          <dd>Also steer</dd>
        </div>
        <div className="keys__row">
          <dt><kbd>Space</kbd></dt>
          <dd>Pause / restart</dd>
        </div>
      </dl>
    </aside>
  )
}
