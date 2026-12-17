import { describe, expect, it } from 'vitest'
import { rateBet, sizeLabel } from '../../src/coach/betSizing'

const base = { street: 'flop' as const, isAllIn: false, opponents: 1 }

describe('rateBet', () => {
  it('half pot with a strong hand is good', () => {
    expect(rateBet({ ...base, amount: 20, pot: 40, cat: 'strong' }).verdict).toBe('good')
  })
  it('over pot with a strong hand is too big, with a smaller suggestion', () => {
    const r = rateBet({ ...base, amount: 60, pot: 40, cat: 'strong' })
    expect(r.verdict).toBe('too-big')
    expect(r.suggested).toBeGreaterThanOrEqual(13)
    expect(r.suggested).toBeLessThanOrEqual(30)
    expect(r.reason).toMatch(/pot/)
  })
  it('over pot with a monster is not too big', () => {
    expect(rateBet({ ...base, amount: 60, pot: 40, cat: 'monster' }).verdict).not.toBe('too-big')
  })
  it('all-in with a medium hand is too big, in plain English', () => {
    const r = rateBet({ ...base, amount: 190, pot: 40, cat: 'medium', isAllIn: true })
    expect(r.verdict).toBe('too-big')
    expect(r.reason).not.toMatch(/\u2014/)
  })
  it('three-quarter pot with air is big', () => {
    expect(rateBet({ ...base, amount: 35, pot: 40, cat: 'air' }).verdict).toBe('big')
  })
  it('preflop raise to 3 big blinds is good, to 15 big blinds is too big', () => {
    expect(rateBet({ ...base, street: 'preflop', amount: 6, pot: 3, cat: 'strong', facing: 2 }).verdict).toBe('good')
    expect(rateBet({ ...base, street: 'preflop', amount: 30, pot: 3, cat: 'strong', facing: 2 }).verdict).toBe('too-big')
  })
  it('labels sizes', () => {
    expect(sizeLabel(20, 40)).toBe('1/2 pot')
    expect(sizeLabel(40, 40)).toBe('pot')
    expect(sizeLabel(80, 40)).toBe('2x pot')
    expect(sizeLabel(13, 40)).toBe('1/3 pot')
  })
})

describe('rateBet when raising a bet after the flop', () => {
  it('raising with a medium hand suggests calling instead', () => {
    const r = rateBet({ ...base, street: 'river', amount: 27, pot: 26, cat: 'medium', facing: 9 })
    expect(r.verdict).not.toBe('good')
    expect(r.reason).toMatch(/call/i)
    expect(r.suggested).toBe(0)
  })
  it('raising to 3x the bet with a strong hand is good', () => {
    expect(rateBet({ ...base, amount: 30, pot: 40, cat: 'strong', facing: 10 }).verdict).toBe('good')
  })
  it('raising to 8x the bet with a strong hand is too big', () => {
    const r = rateBet({ ...base, amount: 80, pot: 40, cat: 'strong', facing: 10 })
    expect(r.verdict).toBe('too-big')
    expect(r.suggested).toBe(30)
  })
})
