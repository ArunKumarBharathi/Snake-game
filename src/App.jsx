import { useCallback, useEffect, useState } from 'react'
import GameBoard from './components/GameBoard'
import GameOverModal from './components/GameOverModal'
import Scoreboard from './components/Scoreboard'
import TouchControls from './components/TouchControls'
import { setMuted as setAudioMuted } from './game/audio'
import { useSnakeGame } from './game/useSnakeGame'

const MUTE_KEY = 'snakeyy.muted'

function readMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === 'true'
  } catch {
    return false
  }
}

export default function App() {
  const [muted, setMuted] = useState(readMuted)
  const { state, turn, start, restart, togglePause } = useSnakeGame({ muted })
  const { snake, food, direction, status, score, best } = state

  useEffect(() => {
    setAudioMuted(muted)
    try {
      window.localStorage.setItem(MUTE_KEY, String(muted))
    } catch {
      /* storage blocked — the preference just won't persist */
    }
  }, [muted])

  // Dev-only: expose live state so the game can be driven from the console or
  // a browser test. `import.meta.env.DEV` is statically false in a production
  // build, so this whole block is dropped by the bundler.
  useEffect(() => {
    if (import.meta.env.DEV) window.__snakeyy = state
  }, [state])

  const handleToggleMute = useCallback(() => setMuted((value) => !value), [])

  // Steering is also "start" and "resume" — the reducer handles both, so touch
  // and keyboard behave identically.
  const handleTurn = useCallback(
    (nextDirection) => {
      if (status === 'over') return
      turn(nextDirection)
    },
    [status, turn],
  )

  return (
    <div className="app">
      <div className="app__glow app__glow--rose" aria-hidden="true" />
      <div className="app__glow app__glow--mint" aria-hidden="true" />

      <header className="masthead">
        <div className="masthead__mark" aria-hidden="true">
          <span className="masthead__dot" />
        </div>
        <div>
          <h1 className="masthead__title">Snakeyy</h1>
          <p className="masthead__sub">Wrap-around snake · 30 × 30</p>
        </div>
      </header>

      <main className="layout">
        <GameBoard
          snake={snake}
          food={food}
          direction={direction}
          status={status}
          score={score}
          onTurn={handleTurn}
          onStart={start}
        />

        <Scoreboard
          score={score}
          /* Once you pass your record mid-run, the HUD should say so rather
             than waiting for the game-over screen to catch up. */
          best={Math.max(best, score)}
          length={snake.length}
          status={status}
          muted={muted}
          onToggleMute={handleToggleMute}
          onTogglePause={togglePause}
        />
      </main>

      <TouchControls onTurn={handleTurn} muted={muted} />

      <footer className="colophon">
        <span>Edges wrap — you can only run into yourself.</span>
      </footer>

      <GameOverModal
        open={status === 'over'}
        score={score}
        best={best}
        length={snake.length}
        onRestart={restart}
      />
    </div>
  )
}
