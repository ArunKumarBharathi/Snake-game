// ---------------------------------------------------------------------------
// Synthesised sound.
//
// The original shipped two Mario mp3s, which sit badly against this palette —
// and sample playback on mobile is a fight with autoplay policy. Everything
// here is generated with the Web Audio API instead: no assets to download, no
// licensing, and the timbres are tuned to the neon-on-blue-black register.
// ---------------------------------------------------------------------------

let ctx = null
let master = null
let muted = false

function context() {
  if (typeof window === 'undefined') return null
  const AudioContextClass = window.AudioContext || window.webkitAudioContext
  if (!AudioContextClass) return null

  if (!ctx) {
    ctx = new AudioContextClass()
    master = ctx.createGain()
    master.gain.value = 0.5
    master.connect(ctx.destination)
  }

  // Browsers start the context suspended until a user gesture.
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

/** Call from any real user gesture so the first sound isn't swallowed. */
export function unlockAudio() {
  context()
}

export function setMuted(value) {
  muted = value
  if (master && ctx) {
    master.gain.setTargetAtTime(value ? 0 : 0.5, ctx.currentTime, 0.01)
  }
}

export function isMuted() {
  return muted
}

/**
 * One enveloped oscillator. `freq` may be a single value or [from, to] for a
 * glide. Everything is scheduled, so overlapping calls never click.
 */
function tone({ freq, type = 'sine', start = 0, duration, peak, detune = 0, filter }) {
  const audio = context()
  if (!audio) return

  const t0 = audio.currentTime + start
  const osc = audio.createOscillator()
  const gain = audio.createGain()

  osc.type = type
  osc.detune.value = detune

  if (Array.isArray(freq)) {
    osc.frequency.setValueAtTime(freq[0], t0)
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freq[1]), t0 + duration)
  } else {
    osc.frequency.setValueAtTime(freq, t0)
  }

  // Fast attack, exponential tail — reads as "plucked" rather than "beeped".
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)

  let node = osc
  if (filter) {
    const biquad = audio.createBiquadFilter()
    biquad.type = 'lowpass'
    biquad.frequency.setValueAtTime(filter[0], t0)
    biquad.frequency.exponentialRampToValueAtTime(filter[1], t0 + duration)
    biquad.Q.value = 6
    osc.connect(biquad)
    node = biquad
  }

  node.connect(gain)
  gain.connect(master)

  osc.start(t0)
  osc.stop(t0 + duration + 0.05)
}

/** Eat: a bright blip that snaps upward, with a shimmer an octave above. */
export function playEat(score = 0) {
  // Each pickup lands a little higher, so a long run sounds like a rising run.
  const base = 620 * Math.pow(1.0293, Math.min(score, 24)) // ~up a fifth over 24
  tone({ freq: [base, base * 2], type: 'triangle', duration: 0.13, peak: 0.26 })
  tone({ freq: [base * 2, base * 3], type: 'sine', start: 0.012, duration: 0.1, peak: 0.1 })
}

/** Game over: two detuned saws sliding down through a closing filter. */
export function playGameOver() {
  tone({
    freq: [440, 90],
    type: 'sawtooth',
    duration: 0.85,
    peak: 0.2,
    filter: [2600, 240],
  })
  tone({
    freq: [437, 89],
    type: 'sawtooth',
    detune: -14,
    duration: 0.85,
    peak: 0.14,
    filter: [2200, 200],
  })
  // A low thud underneath so it lands rather than just fading.
  tone({ freq: [150, 55], type: 'sine', duration: 0.5, peak: 0.3 })
}

/** Start: a short two-note swell. */
export function playStart() {
  tone({ freq: [330, 495], type: 'triangle', duration: 0.16, peak: 0.16 })
  tone({ freq: [495, 742], type: 'triangle', start: 0.1, duration: 0.2, peak: 0.14 })
}

/** A dry tick for D-pad presses, so touch controls feel physical. */
export function playTurn() {
  tone({ freq: 1180, type: 'square', duration: 0.035, peak: 0.045 })
}
