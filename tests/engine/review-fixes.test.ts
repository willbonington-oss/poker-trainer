import { describe, expect, it } from 'vitest'
import { parseCards, seededRng } from '../../src/engine/cards'
import { applyAction, legalActions, startHand } from '../../src/engine/game'
import { makeSpotState } from '../../src/engine/spot'
import { gradeDecision } from '../../src/coach/grade'
import { makeSeats } from '../helpers'

describe('review fixes', () => {
  it('an uncalled excess is returned, not paid out as a win', () => {
    for (let seed = 1; seed <= 30; seed++) {
      let s = startHand(makeSeats([200, 50]), 0, seededRng(seed))
      s = applyAction(s, { type: 'allin' })
      s = applyAction(s, { type: 'call' })
      expect(s.street).toBe('showdown')
      expect(s.winners!.reduce((a, w) => a + w.amount, 0)).toBe(100)
      expect(s.seats[0].stack + s.seats[1].stack).toBe(250)
    }
  })

  it('no raise is offered when nobody can call it', () => {
    let s = startHand(makeSeats([200, 50]), 1, seededRng(1)) // seat 1 is button/small blind and acts first
    s = applyAction(s, { type: 'allin' })
    expect(s.toAct).toBe(0)
    expect(legalActions(s).canRaise).toBe(false)
  })

  it('a trash hand shoved preflop is told to fold, not to raise', () => {
    const s = makeSpotState({ tableSize: 9, heroSeat: 3, button: 0, hole: parseCards('7c 2d'), board: [] })
    const g = gradeDecision(s, 3, { type: 'allin' }, 'simple')
    expect(g.grade).toBe('mistake')
    expect(g.better).toBe('Fold')
  })

  it('raising a medium hand is told to call, never "Bet 0"', () => {
    const s = makeSpotState({ tableSize: 6, heroSeat: 0, button: 0, hole: parseCards('Kd 9c'), board: parseCards('Ks 7h 2d'), pot: 30, facingBet: 10 })
    const g = gradeDecision(s, 0, { type: 'raise', amount: 60 }, 'simple')
    expect(g.better).toBe('Call')
    expect(g.reason.match(/Raising with/g)?.length ?? 0).toBeLessThanOrEqual(1)
  })

  it('an oversized raise with a strong hand suggests "Raise to", not "Bet"', () => {
    const s = makeSpotState({ tableSize: 6, heroSeat: 0, button: 0, hole: parseCards('Ah Kd'), board: parseCards('Ks 8c 3d'), pot: 30, facingBet: 10 })
    const g = gradeDecision(s, 0, { type: 'raise', amount: 80 }, 'simple')
    expect(g.grade).toBe('mistake')
    expect(g.better).toBe('Raise to 30')
  })
})
