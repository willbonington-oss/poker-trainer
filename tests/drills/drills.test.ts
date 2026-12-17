import { describe, expect, it } from 'vitest'
import { seededRng } from '../../src/engine/cards'
import { DRILL_TYPES, generateSpot, type Spot } from '../../src/drills/generators'
import { recordAnswer, type DeckEntry } from '../../src/drills/mistakeDeck'
import { buildDailyDrill } from '../../src/drills/daily'

describe('generateSpot', () => {
  it('every drill type makes valid spots', () => {
    const rng = seededRng(4)
    for (const type of DRILL_TYPES) {
      for (let i = 0; i < 40; i++) {
        const s = generateSpot(type, rng, 'simple')
        expect(s.type).toBe(type)
        expect(s.correct.length).toBeGreaterThan(0)
        const ids = s.options.map((o) => o.id)
        for (const c of s.correct) expect(ids).toContain(c)
        expect(s.explanation.length).toBeGreaterThan(10)
        expect(s.prompt.length).toBeGreaterThan(5)
      }
    }
  })
  it('bet sizing offers 1/3, 1/2, 3/4, pot and 2x pot', () => {
    const s = generateSpot('bet-sizing', seededRng(2), 'simple')
    const labels = s.options.map((o) => o.label)
    for (const l of ['1/3 pot', '1/2 pot', '3/4 pot', 'Pot', '2x pot']) expect(labels).toContain(l)
  })
})

const spot = (id: string): Spot => ({ id, type: 'odds', prompt: 'p', hole: [], board: [], options: [{ id: 'a', label: 'A' }], correct: ['a'], explanation: 'because of reasons' })

describe('mistake deck', () => {
  it('a wrong answer goes in box 1, due tomorrow', () => {
    const d = recordAnswer([], spot('x'), false, '2026-12-17')
    expect(d).toEqual([{ spot: spot('x'), box: 1, due: '2026-12-18' }])
  })
  it('right answers move it up and four rights remove it', () => {
    let d: DeckEntry[] = recordAnswer([], spot('x'), false, '2026-12-17')
    d = recordAnswer(d, spot('x'), true, '2026-12-18')
    expect(d[0].box).toBe(2)
    expect(d[0].due).toBe('2026-12-21')
    d = recordAnswer(d, spot('x'), true, '2026-12-21')
    d = recordAnswer(d, spot('x'), true, '2026-12-28')
    expect(d[0].box).toBe(4)
    d = recordAnswer(d, spot('x'), true, '2027-01-11')
    expect(d).toEqual([])
  })
  it('a right answer for a spot not in the deck changes nothing', () => {
    expect(recordAnswer([], spot('x'), true, '2026-12-17')).toEqual([])
  })
})

describe('buildDailyDrill', () => {
  it('builds 15 spots, due mistakes first, weighted to weak areas', () => {
    const deck: DeckEntry[] = [1, 2, 3, 4, 5, 6, 7].map((i) => ({ spot: spot(`m${i}`), box: 1, due: i < 7 ? '2026-12-17' : '2026-12-30' }))
    const acc = { preflop: 0.9, 'hand-strength': 0.9, 'bet-sizing': 0.9, postflop: 0.9, odds: 0.3 }
    const d = buildDailyDrill({ deck, accuracyByType: acc, today: '2026-12-17', rng: seededRng(1) })
    expect(d).toHaveLength(15)
    expect(d.filter((s) => s.id.startsWith('m'))).toHaveLength(5)
    const fresh = buildDailyDrill({ deck: [], accuracyByType: acc, today: '2026-12-17', rng: seededRng(1) })
    expect(fresh.filter((s) => s.type === 'odds').length).toBeGreaterThanOrEqual(4)
  })
})
