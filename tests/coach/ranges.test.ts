import { describe, expect, it } from 'vitest'
import { parseCards } from '../../src/engine/cards'
import { allHandCodes, facingRaiseChart, handCode, openChart, parseRange, positionOf } from '../../src/coach/ranges'

const count = (c: Record<string, string>, a = 'raise') => Object.values(c).filter((x) => x === a).length

describe('ranges', () => {
  it('builds hand codes', () => {
    expect(handCode(parseCards('Ah Kh'))).toBe('AKs')
    expect(handCode(parseCards('Kd Ah'))).toBe('AKo')
    expect(handCode(parseCards('7c 7d'))).toBe('77')
    expect(handCode(parseCards('9c Td'))).toBe('T9o')
  })
  it('lists 169 hand codes in grid order', () => {
    const all = allHandCodes()
    expect(all).toHaveLength(169)
    expect(all[0]).toBe('AA')
    expect(all[1]).toBe('AKs')
    expect(all[13]).toBe('AKo')
    expect(all[168]).toBe('22')
  })
  it('parses range strings', () => {
    expect(parseRange('QQ+')).toEqual(['AA', 'KK', 'QQ'])
    expect(parseRange('KTs+')).toEqual(['KQs', 'KJs', 'KTs'])
    expect(parseRange('A5s-A3s')).toEqual(['A5s', 'A4s', 'A3s'])
    expect(parseRange('TT-88, AKo')).toEqual(['TT', '99', '88', 'AKo'])
  })
  it('opens sensibly by position', () => {
    const utg = openChart('UTG', 'simple')
    expect(Object.keys(utg)).toHaveLength(169)
    expect(utg['AA']).toBe('raise')
    expect(utg['72o']).toBe('fold')
    expect(count(openChart('BTN', 'simple'))).toBeGreaterThan(count(utg))
    expect(count(openChart('CO', 'simple'))).toBeGreaterThan(count(openChart('HJ', 'simple')))
  })
  it('pro is tighter than simple', () => {
    expect(count(openChart('UTG', 'pro'))).toBeLessThan(count(openChart('UTG', 'simple')))
    expect(openChart('UTG', 'pro')['AA']).toBe('raise')
  })
  it('facing a raise has 3-bets, calls and folds', () => {
    const c = facingRaiseChart('BTN', 'simple')
    expect(c['AA']).toBe('raise')
    expect(c['99']).toBe('call')
    expect(c['72o']).toBe('fold')
  })
  it('names positions for 6 seats and heads-up', () => {
    expect([1, 2, 3, 4, 5, 0].map((i) => positionOf(i, 0, 6))).toEqual(['SB', 'BB', 'LJ', 'HJ', 'CO', 'BTN'])
    expect(positionOf(3, 0, 9)).toBe('UTG')
    expect(positionOf(0, 0, 2)).toBe('BTN')
    expect(positionOf(1, 0, 2)).toBe('BB')
  })
})
