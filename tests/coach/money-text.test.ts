import { describe, expect, it } from 'vitest'
import { rateBet } from '../../src/coach/betSizing'
import { gradeDecision } from '../../src/coach/grade'
import { parseCards } from '../../src/engine/cards'
import { makeSpotState } from '../../src/engine/spot'
import { formatMoney } from '../../src/money/money'

describe('the coach talks in pounds at the table', () => {
  it('suggests a raise size in pounds', () => {
    const r = rateBet({ amount: 5_000, pot: 150, cat: 'weak', street: 'preflop', isAllIn: false, opponents: 1, facing: 100, fmt: formatMoney })
    expect(r.reason).toContain('Raise to about £3')
  })

  it('suggests a bet size in pounds after the flop', () => {
    const r = rateBet({ amount: 9_000, pot: 3_000, cat: 'strong', street: 'flop', isAllIn: false, opponents: 1, bigBlind: 100, fmt: formatMoney })
    expect(r.reason).toContain('About £20')
  })

  it('the "Better" line is in pounds too', () => {
    const s = makeSpotState({ tableSize: 6, heroSeat: 0, button: 0, hole: parseCards('Ah Kd'), board: parseCards('Ks 8c 3d'), pot: 30, facingBet: 10 })
    expect(gradeDecision(s, 0, { type: 'raise', amount: 80 }, 'simple', formatMoney).better).toBe('Raise to 30p')
  })

  it('never suggests less than the big blind', () => {
    const r = rateBet({ amount: 900, pot: 3, cat: 'air', street: 'flop', isAllIn: false, opponents: 1, bigBlind: 100 })
    expect(r.suggested).toBeGreaterThanOrEqual(100)
  })
})
