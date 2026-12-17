import { describe, expect, it } from 'vitest'
import { parseCards } from '../../src/engine/cards'
import type { Seat } from '../../src/engine/game'
import { buildPots, payout } from '../../src/engine/pots'

function seat(i: number, totalCommitted: number, hole: string, folded = false): Seat {
  return {
    id: `p${i}`, name: `P${i}`, stack: 0, hole: parseCards(hole), committed: 0, totalCommitted,
    folded, allIn: true, isHuman: false, acted: true,
  }
}

describe('pots', () => {
  it('builds main and side pots for unequal all-ins', () => {
    const seats = [seat(0, 50, '2c 3d'), seat(1, 120, '4c 5d'), seat(2, 200, '6c 7d')]
    expect(buildPots(seats)).toEqual([
      { amount: 150, eligible: [0, 1, 2] },
      { amount: 140, eligible: [1, 2] },
      { amount: 80, eligible: [2] },
    ])
  })

  it('folded chips stay in the pot but the folder is not eligible', () => {
    const seats = [seat(0, 30, '2c 3d', true), seat(1, 100, '4c 5d'), seat(2, 100, '6c 7d')]
    expect(buildPots(seats)).toEqual([{ amount: 230, eligible: [1, 2] }])
  })

  it('main pot pays the best hand among eligible players', () => {
    const board = parseCards('2s 7h 9d Jc Kd')
    const seats = [seat(0, 50, 'Ah Ad'), seat(1, 120, 'Kh Ks'), seat(2, 200, '3c 4c')]
    const p = payout(buildPots(seats), seats, board, 0)
    const bySeat = Object.fromEntries(p.map((x) => [x.seat, x.amount]))
    expect(bySeat).toEqual({ 1: 290, 2: 80 })
  })

  it('odd chip goes to the first winner left of the button', () => {
    const board = parseCards('Ah Kh Qh Jh Th')
    const seats = [seat(0, 0, '2c 3d'), seat(1, 3, '4c 5d'), seat(2, 2, '6c 7d')]
    const pots = [{ amount: 5, eligible: [1, 2] }]
    expect(payout(pots, seats, board, 0).find((x) => x.seat === 1)!.amount).toBe(3)
    expect(payout(pots, seats, board, 1).find((x) => x.seat === 2)!.amount).toBe(3)
  })
})
