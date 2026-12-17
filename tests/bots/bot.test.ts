import { describe, expect, it } from 'vitest'
import { seededRng } from '../../src/engine/cards'
import { legalActions, startHand, applyAction } from '../../src/engine/game'
import { strengthOf } from '../../src/coach/strength'
import { botDecide } from '../../src/bots/bot'
import { PERSONALITIES } from '../../src/bots/personalities'
import { makeSeats, randomStates } from '../helpers'

describe('bots', () => {
  it('Lou plays more hands than Tom, Max raises more than Sam', () => {
    const rng = seededRng(11)
    const played: Record<string, number> = { tom: 0, lou: 0, max: 0, sam: 0 }
    const raised: Record<string, number> = { tom: 0, lou: 0, max: 0, sam: 0 }
    for (let i = 0; i < 2000; i++) {
      const s = startHand(makeSeats([200, 200, 200, 200, 200, 200]), i % 6, rng)
      for (const id of Object.keys(played)) {
        const a = botDecide(s, s.toAct, PERSONALITIES[id as 'tom'], rng)
        if (a.type !== 'fold') played[id]++
        if (a.type === 'raise' || a.type === 'bet' || a.type === 'allin') raised[id]++
      }
    }
    expect(played.lou).toBeGreaterThan(played.tom * 1.5)
    expect(raised.max).toBeGreaterThan(raised.sam)
  })

  it('always returns a legal action', () => {
    const rng = seededRng(5)
    const ids = Object.keys(PERSONALITIES) as (keyof typeof PERSONALITIES)[]
    let n = 0
    for (const s of randomStates(150)) {
      if (n++ > 1000) break
      const l = legalActions(s)
      const a = botDecide(s, s.toAct, PERSONALITIES[ids[n % 4]], rng)
      if (a.type === 'check') expect(l.canCheck).toBe(true)
      if (a.type === 'bet' || a.type === 'raise') {
        expect(a.amount).toBeGreaterThanOrEqual(Math.min(l.minBet, l.maxBet))
        expect(a.amount).toBeLessThanOrEqual(l.maxBet)
      }
      expect(() => applyAction(s, a)).not.toThrow()
    }
  })

  it('Tom never goes all-in with air', () => {
    const rng = seededRng(9)
    let n = 0
    for (const s of randomStates(300, 21)) {
      if (n++ > 3000) break
      const me = s.seats[s.toAct]
      if (s.board.length === 0) continue
      if (strengthOf(me.hole, s.board).cat !== 'air') continue
      const a = botDecide(s, s.toAct, PERSONALITIES.tom, rng)
      const l = legalActions(s)
      const allIn = a.type === 'allin' || ((a.type === 'raise' || a.type === 'bet') && a.amount === l.maxBet)
      expect(allIn).toBe(false)
    }
  })
})
