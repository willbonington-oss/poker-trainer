import { describe, expect, it } from 'vitest'
import { parseCards } from '../../src/engine/cards'
import { potOdds, strengthOf } from '../../src/coach/strength'

const st = (h: string, b: string) => strengthOf(parseCards(h), b ? parseCards(b) : [])

describe('strength', () => {
  it('a set on a dry board is a monster', () => {
    expect(st('7h 7d', '7s Kc 2d').cat).toBe('monster')
  })
  it('top pair good kicker is strong', () => {
    const s = st('Ah Kd', 'Ks 8c 3d')
    expect(s.cat).toBe('strong')
    expect(s.label).toMatch(/top pair/i)
  })
  it('top pair weak kicker is medium', () => {
    expect(st('Kh 4d', 'Ks 8c 3d').cat).toBe('medium')
  })
  it('middle pair is medium and bottom pair is weak', () => {
    expect(st('8h 9d', 'Ks 8c 3d').cat).toBe('medium')
    expect(st('3h 9d', 'Ks 8c 3d').cat).toBe('weak')
  })
  it('a pair that is only on the board does not count', () => {
    expect(st('2h 4d', 'Ks Kc 9d').cat).toBe('air')
  })
  it('flush draw has 9 outs', () => {
    const s = st('Ah 5h', 'Kh 8h 2c')
    expect(s.cat).toBe('draw')
    expect(s.outs).toBe(9)
  })
  it('open-ended straight draw has 8 outs, gutshot 4', () => {
    expect(st('9c Td', '8s 7h 2c').outs).toBe(8)
    expect(st('9c Td', '8s 7h 2c').cat).toBe('draw')
    expect(st('9c Jd', '8s 7h 2c').outs).toBe(4)
  })
  it('nothing is air, and draws on the river are air', () => {
    expect(st('2c 4d', 'Ks Jh 9c').cat).toBe('air')
    expect(st('Ah 5h', 'Kh 8h 2c 3s Jd').cat).toBe('air')
  })
  it('preflop tiers', () => {
    expect(st('Ah As', '').cat).toBe('monster')
    expect(st('7c 2d', '').cat).toBe('air')
    expect(st('Ah Qh', '').cat).toBe('strong')
  })
  it('meter is between 0 and 1', () => {
    const m = st('Ah Kd', 'Ks 8c 3d').meter
    expect(m).toBeGreaterThan(0)
    expect(m).toBeLessThanOrEqual(1)
  })
  it('pot odds', () => {
    expect(potOdds(10, 30)).toBe(0.25)
    expect(potOdds(0, 30)).toBe(0)
  })
})
