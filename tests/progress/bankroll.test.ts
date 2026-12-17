import { describe, expect, it, vi } from 'vitest'

// A profile saved by an older version: a chip bankroll that had gone negative, and winnings in chips.
vi.mock('idb-keyval', () => ({
  get: () => Promise.resolve({ chips: -350, xp: 40, stats: { net: 30 } }),
  set: () => Promise.resolve(),
}))

import { defaultProfile, loadProfile } from '../../src/progress/store'
import { applyHand } from '../../src/progress/xp'
import { START_BANK } from '../../src/money/money'

const hand = (net: number, mode: 'career' | 'free' = 'career', bigBlind = 100) => ({ decisions: [], net, won: net > 0, mode, bigBlind })

describe('career bankroll in pounds', () => {
  it('starts at £1,000', () => {
    expect(defaultProfile().bank).toBe(START_BANK)
  })

  it('goes up and down with career results', () => {
    const p = { ...defaultProfile(), bank: 5_000 }
    expect(applyHand(p, hand(2_500), '2026-12-17').profile.bank).toBe(7_500)
    expect(applyHand(p, hand(-1_000), '2026-12-17').profile.bank).toBe(4_000)
  })

  it('never goes below zero', () => {
    const p = { ...defaultProfile(), bank: 50 }
    expect(applyHand(p, hand(-200), '2026-12-17').profile.bank).toBe(0)
  })

  it('free play never touches the career bankroll', () => {
    const p = { ...defaultProfile(), bank: 5_000 }
    expect(applyHand(p, hand(-9_999_999, 'free'), '2026-12-17').profile.bank).toBe(5_000)
  })

  it('counts winnings in big blinds, so any stakes compare', () => {
    const p = defaultProfile()
    const r = applyHand(p, hand(1_000, 'free', 100), '2026-12-17').profile
    expect(r.stats.netBB).toBe(10)
  })

  it('turns an old saved chip bankroll into pounds, and repairs a negative one', async () => {
    const p = await loadProfile()
    expect(p.bank).toBe(0)
    expect(p.xp).toBe(40)
    expect(p.stats.netBB).toBe(15) // 30 chips at 1/2 blinds
  })
})
