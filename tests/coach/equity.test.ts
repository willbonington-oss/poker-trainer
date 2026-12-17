import { describe, expect, it } from 'vitest'
import { cardToString, parseCards, seededRng } from '../../src/engine/cards'
import { applyAction, startHand } from '../../src/engine/game'
import { equity, rangeFromActions, sampleHand } from '../../src/coach/equity'
import { makeSeats } from '../helpers'

describe('equity', () => {
  it('aces win about 85% against one random hand', () => {
    const r = equity({ hole: parseCards('Ah Ad'), board: [], opponents: ['any'], iterations: 20000, rng: seededRng(5) })
    expect(r.win).toBeGreaterThan(0.83)
    expect(r.win).toBeLessThan(0.87)
    expect(r.equity).toBeGreaterThanOrEqual(r.win)
  })
  it('river result is exact for a fixed opponent hand', () => {
    const board = parseCards('2c 7d 9h Jc 3s')
    const lose = equity({ hole: parseCards('Kh Kd'), board, opponents: [['AA']], iterations: 200, rng: seededRng(1) })
    expect(lose.win).toBe(0)
    const win = equity({ hole: parseCards('9c 9d'), board, opponents: [['AA']], iterations: 200, rng: seededRng(1) })
    expect(win.win).toBe(1)
  })
  it('eight opponents finishes within the time budget', () => {
    const t = performance.now()
    const r = equity({ hole: parseCards('Ah Kd'), board: [], opponents: Array(8).fill('any'), timeBudgetMs: 400 })
    expect(performance.now() - t).toBeLessThan(500)
    expect(r.iterations).toBeGreaterThan(0)
  })
  it('never samples dead cards', () => {
    const dead = parseCards('Ah Ad Kc 7s 2d')
    const rng = seededRng(3)
    const deadSet = new Set(dead.map(cardToString))
    for (let i = 0; i < 500; i++) {
      const h = sampleHand(['AA', 'AKo', 'KK'], deadSet, rng)
      for (const c of h) expect(deadSet.has(cardToString(c))).toBe(false)
    }
  })
  it('narrows the range of a player who opened from early position', () => {
    let s = startHand(makeSeats([200, 200, 200, 200, 200, 200]), 0, seededRng(1))
    s = applyAction(s, { type: 'raise', amount: 6 }) // seat 3 LJ opens
    const r = rangeFromActions(s.history, 3, 6, 0)
    expect(Array.isArray(r)).toBe(true)
    expect((r as string[]).includes('AA')).toBe(true)
    expect((r as string[]).includes('72o')).toBe(false)
    expect(rangeFromActions(s.history, 4, 6, 0)).not.toEqual(r)
  })
})
