type SoundName = 'card' | 'chip' | 'win' | 'fold'

let ctx: AudioContext | null = null

export function playSound(name: SoundName, enabled: boolean) {
  if (!enabled || typeof window === 'undefined' || !('AudioContext' in window)) return
  try {
    ctx ??= new AudioContext()
    if (name === 'chip') return chipClick(ctx)
    if (name === 'win') return winChime(ctx)
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const spec = {
      card: { f: 900, d: 0.05, type: 'triangle' },
      chip: { f: 2400, d: 0.06, type: 'square' },
      win: { f: 660, d: 0.25, type: 'sine' },
      fold: { f: 220, d: 0.08, type: 'sine' },
    }[name] as { f: number; d: number; type: OscillatorType }
    osc.type = spec.type
    osc.frequency.setValueAtTime(spec.f, t)
    gain.gain.setValueAtTime(0.06, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + spec.d)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + spec.d)
  } catch {
    /* sound is optional */
  }
}

/** Two quick clacks, like chips landing on each other. */
function chipClick(ac: AudioContext) {
  const t = ac.currentTime
  for (const at of [0, 0.035]) {
    const len = Math.floor(ac.sampleRate * 0.025)
    const buf = ac.createBuffer(1, len, ac.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3
    const src = ac.createBufferSource()
    src.buffer = buf
    const band = ac.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = at === 0 ? 3200 : 2600
    band.Q.value = 4
    const gain = ac.createGain()
    gain.gain.value = at === 0 ? 0.5 : 0.3
    src.connect(band).connect(gain).connect(ac.destination)
    src.start(t + at)
  }
}

/** A short rising three-note chime for winning a pot. */
function winChime(ac: AudioContext) {
  const t = ac.currentTime
  ;[523, 659, 784].forEach((f, k) => {
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    osc.type = 'triangle'
    osc.frequency.value = f
    const start = t + k * 0.09
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35)
    osc.connect(gain).connect(ac.destination)
    osc.start(start)
    osc.stop(start + 0.36)
  })
}

/** A tiny buzz on tap, where the phone allows it (Android; iPhone Safari ignores it). */
export function haptic(ms = 8) {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(ms)
  } catch {
    /* optional */
  }
}
