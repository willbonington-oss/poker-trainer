import { describe, expect, it, vi } from 'vitest'

// A profile saved by the old version, after the bankroll had already gone negative.
vi.mock('idb-keyval', () => ({
  get: () => Promise.resolve({ chips: -350, xp: 40 }),
  set: () => Promise.resolve(),
}))

import { defaultProfile, loadProfile } from '../../src/progress/store'
import { applyHand } from '../../src/progress/xp'

describe('bankroll never goes below zero', () => {
  it('stops at zero when a hand loses more than you have left', () => {
    const p = { ...defaultProfile(), chips: 50 }
    const r = applyHand(p, { decisions: [], net: -200, won: false }, '2026-12-17')
    expect(r.profile.chips).toBe(0)
  })

  it('still adds winnings as normal', () => {
    const p = { ...defaultProfile(), chips: 50 }
    expect(applyHand(p, { decisions: [], net: 30, won: true }, '2026-12-17').profile.chips).toBe(80)
  })

  it('repairs a negative bankroll saved by an older version', async () => {
    const p = await loadProfile()
    expect(p.chips).toBe(0)
    expect(p.xp).toBe(40)
  })
})
