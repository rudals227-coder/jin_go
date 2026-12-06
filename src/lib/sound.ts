type Kind = 'place' | 'capture' | 'illegal' | 'win'

let ctx: AudioContext | null = null

/** Creates or resumes the AudioContext; must run inside a user gesture. */
export function unlockAudio(): void {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  if (!ctx) ctx = new AC()
  // iOS suspends (or 'interrupted's) the context whenever the app goes to the background.
  if (ctx.state !== 'running') void ctx.resume().catch(() => {})
}

/** Keeps audio usable for the whole session: every touch re-unlocks it if iOS suspended it. */
export function installAudioUnlock(target: EventTarget = window): () => void {
  const handler = () => unlockAudio()
  target.addEventListener('pointerdown', handler, { capture: true })
  return () => target.removeEventListener('pointerdown', handler, { capture: true })
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, gain: number) {
  if (!ctx) return
  const t0 = ctx.currentTime + start
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  g.gain.setValueAtTime(gain, t0)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + dur)
}

export function playSound(kind: Kind, enabled: boolean): void {
  if (!enabled || !ctx || ctx.state !== 'running') return
  switch (kind) {
    case 'place': tone(220, 0, 0.08, 'triangle', 0.4); break
    case 'capture': tone(523, 0, 0.1, 'sine', 0.3); tone(784, 0.08, 0.14, 'sine', 0.3); break
    case 'illegal': tone(160, 0, 0.18, 'square', 0.12); break
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.25, 'sine', 0.3)); break
  }
}
