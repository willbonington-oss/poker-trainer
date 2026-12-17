import { describe, expect, it } from 'vitest'
import { parseCards } from '../../src/engine/cards'
import { compareHands, evaluate } from '../../src/engine/evaluate'

const ev = (s: string) => evaluate(parseCards(s))

describe('evaluate', () => {
  it('finds a straight flush', () => {
    expect(ev('As Ks Qs Js Ts 2d 3c').category).toBe('straight-flush')
  })
  it('wheel is a straight and loses to a six-high straight', () => {
    const wheel = ev('Ah 2d 3c 4s 5h 9d Kc')
    expect(wheel.category).toBe('straight')
    expect(compareHands(wheel, ev('2h 3d 4c 5s 6h 9d Kc'))).toBeLessThan(0)
  })
  it('ranks categories correctly', () => {
    const straight = ev('9h Td Jc Qs Kh 2d 3c')
    const flush = ev('2h 5h 9h Jh Kh 3d 4c')
    const full = ev('Kh Kd Kc 2s 2h 7d 8c')
    const quads = ev('Kh Kd Kc Ks 2h 7d 8c')
    expect(compareHands(flush, straight)).toBeGreaterThan(0)
    expect(compareHands(full, flush)).toBeGreaterThan(0)
    expect(compareHands(quads, full)).toBeGreaterThan(0)
  })
  it('uses the kicker', () => {
    expect(compareHands(ev('Ah Ad Kc 7s 4h 2d 3c'), ev('Ah Ad Qc 7s 4h 2d 3c'))).toBeGreaterThan(0)
  })
  it('ties when the board plays', () => {
    expect(compareHands(ev('Ah Kh Qh Jh Th 2c 3d'), ev('Ah Kh Qh Jh Th 4c 5d'))).toBe(0)
  })
  it('names hands in plain English', () => {
    expect(ev('Ah Ad Kc 7s 4h').name).toBe('Pair of Aces')
    expect(ev('2h 5h 9h Jh Ah 3d 4c').name).toBe('Flush, Ace high')
    expect(ev('Kh Kd Kc 2s 2h').name).toBe('Full house, Kings full of Twos')
  })
})
