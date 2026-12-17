import { describe, expect, it } from 'vitest'
import { parseCards, seededRng } from '../../src/engine/cards'
import { applyAction, legalActions, startHand } from '../../src/engine/game'
import { makeSeats, randomLegalAction } from '../helpers'

const total = (stacks: { stack: number }[]) => stacks.reduce((a, s) => a + s.stack, 0)

describe('game engine', () => {
  it('heads-up: button posts small blind, acts first preflop and last postflop', () => {
    let s = startHand(makeSeats([200, 200]), 0, seededRng(1))
    expect(s.seats[0].committed).toBe(1)
    expect(s.seats[1].committed).toBe(2)
    expect(s.toAct).toBe(0)
    s = applyAction(s, { type: 'call' })
    expect(s.toAct).toBe(1)
    s = applyAction(s, { type: 'check' })
    expect(s.street).toBe('flop')
    expect(s.board).toHaveLength(3)
    expect(s.toAct).toBe(1)
  })

  it('6 seats: blinds left of button, first to act left of big blind', () => {
    const s = startHand(makeSeats([200, 200, 200, 200, 200, 200]), 0, seededRng(1))
    expect(s.seats[1].committed).toBe(1)
    expect(s.seats[2].committed).toBe(2)
    expect(s.toAct).toBe(3)
    expect(s.seats.every((x) => x.hole.length === 2)).toBe(true)
  })

  it('big blind gets the option after limps', () => {
    let s = startHand(makeSeats([200, 200, 200]), 0, seededRng(1))
    s = applyAction(s, { type: 'call' }) // seat 0 button
    s = applyAction(s, { type: 'call' }) // seat 1 sb
    expect(s.toAct).toBe(2)
    expect(legalActions(s).canCheck).toBe(true)
  })

  it('min raise after a raise to 6 at 1/2 is 10', () => {
    let s = startHand(makeSeats([200, 200, 200, 200, 200, 200]), 0, seededRng(1))
    s = applyAction(s, { type: 'raise', amount: 6 })
    expect(legalActions(s).minBet).toBe(10)
    expect(legalActions(s).maxBet).toBe(200)
  })

  it('everyone folds to the big blind, who wins the pot', () => {
    let s = startHand(makeSeats([200, 200, 200]), 0, seededRng(1))
    s = applyAction(s, { type: 'fold' })
    s = applyAction(s, { type: 'fold' })
    expect(s.street).toBe('showdown')
    expect(s.seats[2].stack).toBe(201)
    expect(s.winners).toEqual([{ seat: 2, amount: 2 }]) // big blind's unmatched 1 chip is returned, not won
  })

  it('three unequal all-ins conserve chips and run out the board', () => {
    let s = startHand(makeSeats([50, 120, 200]), 0, seededRng(3))
    s = applyAction(s, { type: 'allin' })
    s = applyAction(s, { type: 'allin' })
    s = applyAction(s, { type: 'allin' })
    expect(s.street).toBe('showdown')
    expect(s.board).toHaveLength(5)
    expect(total(s.seats)).toBe(370)
    // seat 0 can win at most the main pot
    expect(s.seats[0].stack).toBeLessThanOrEqual(150)
  })

  it('chips are conserved over 200 random hands', () => {
    const rng = seededRng(42)
    for (let h = 0; h < 200; h++) {
      const n = 2 + (h % 8)
      const stacks = Array.from({ length: n }, (_, i) => 30 + ((h * 37 + i * 53) % 300))
      const before = stacks.reduce((a, b) => a + b, 0)
      let s = startHand(makeSeats(stacks), h % n, rng)
      let guard = 0
      while (s.street !== 'showdown' && guard++ < 500) s = applyAction(s, randomLegalAction(s, rng))
      expect(s.street).toBe('showdown')
      expect(total(s.seats)).toBe(before)
      expect(s.seats.every((x) => x.stack >= 0)).toBe(true)
    }
  })

  it('board never repeats hole cards', () => {
    const s = startHand(makeSeats([200, 200, 200]), 0, seededRng(9))
    const seen = new Set<string>()
    for (const seat of s.seats) for (const c of seat.hole) seen.add(`${c.rank}${c.suit}`)
    for (const c of s.deck) expect(seen.has(`${c.rank}${c.suit}`)).toBe(false)
    expect(parseCards('As').length).toBe(1)
  })
})
