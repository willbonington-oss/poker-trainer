type SoundName = 'card' | 'chip' | 'win' | 'fold'

let ctx: AudioContext | null = null

export function playSound(name: SoundName, enabled: boolean) {
  if (!enabled || typeof window === 'undefined' || !('AudioContext' in window)) return
  try {
    ctx ??= new AudioContext()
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
    if (name === 'win') osc.frequency.exponentialRampToValueAtTime(spec.f * 1.5, t + spec.d)
    gain.gain.setValueAtTime(0.06, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + spec.d)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + spec.d)
  } catch {
    /* sound is optional */
  }
}
