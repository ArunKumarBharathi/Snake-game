import { useEffect, useRef } from 'react'

export default function GameOverModal({ open, score, best, length, onRestart }) {
  const buttonRef = useRef(null)

  useEffect(() => {
    if (open) buttonRef.current?.focus()
  }, [open])

  if (!open) return null

  const isRecord = score > 0 && score >= best

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="game-over-title">
      <div className="modal__scrim" />
      <div className="modal__card">
        <span className="modal__eyebrow">{isRecord ? 'New personal best' : 'Run complete'}</span>
        <h2 className="modal__title" id="game-over-title">Game Over</h2>

        <div className="modal__stats">
          <div className="modal__stat">
            <span className="modal__stat-label">Score</span>
            <span className="modal__stat-value modal__stat-value--accent">{score}</span>
          </div>
          <div className="modal__stat">
            <span className="modal__stat-label">Best</span>
            <span className="modal__stat-value">{Math.max(score, best)}</span>
          </div>
          <div className="modal__stat">
            <span className="modal__stat-label">Length</span>
            <span className="modal__stat-value">{length}</span>
          </div>
        </div>

        <button type="button" className="btn" ref={buttonRef} onClick={onRestart}>
          Play again
        </button>
        <p className="modal__footnote">or press space</p>
      </div>
    </div>
  )
}
