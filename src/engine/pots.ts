import type { Card } from './cards'
import { evaluate } from './evaluate'
import type { Payout, Seat } from './game'

export interface Pot {
  amount: number
  eligible: number[]
}

export function buildPots(seats: Seat[]): Pot[] {
  const levels = [...new Set(seats.filter((s) => !s.folded).map((s) => s.totalCommitted))]
    .filter((l) => l > 0)
    .sort((a, b) => a - b)
  const pots: Pot[] = []
  let prev = 0
  levels.forEach((level, idx) => {
    const isLast = idx === levels.length - 1
    let amount = 0
    for (const s of seats) {
      const cap = isLast ? s.totalCommitted : Math.min(s.totalCommitted, level)
      amount += Math.max(0, cap - Math.min(s.totalCommitted, prev))
    }
    const eligible = seats.map((s, i) => (!s.folded && s.totalCommitted >= level ? i : -1)).filter((i) => i >= 0)
    if (amount > 0) pots.push({ amount, eligible })
    prev = level
  })
  return pots
}

/** Seats ordered by distance clockwise from the button (first left of button first). */
function orderFromButton(ids: number[], button: number, n: number): number[] {
  return ids.slice().sort((a, b) => ((a - button - 1 + n) % n) - ((b - button - 1 + n) % n))
}

export function payout(pots: Pot[], seats: Seat[], board: Card[], button: number): Payout[] {
  const totals = new Map<number, number>()
  const names = new Map<number, string>()
  for (const pot of pots) {
    let winners: number[]
    if (pot.eligible.length === 1 || board.length < 5) {
      winners = pot.eligible.length === 1 ? pot.eligible : bestOf(pot.eligible, seats, board, names)
    } else {
      winners = bestOf(pot.eligible, seats, board, names)
    }
    const ordered = orderFromButton(winners, button, seats.length)
    const share = Math.floor(pot.amount / ordered.length)
    let rem = pot.amount - share * ordered.length
    for (const w of ordered) {
      const extra = rem > 0 ? 1 : 0
      rem -= extra
      totals.set(w, (totals.get(w) ?? 0) + share + extra)
    }
  }
  return [...totals.entries()].map(([seat, amount]) => {
    const p: Payout = { seat, amount }
    const hand = names.get(seat)
    if (hand) p.hand = hand
    return p
  })
}

function bestOf(eligible: number[], seats: Seat[], board: Card[], names: Map<number, string>): number[] {
  let best = -1
  let winners: number[] = []
  for (const i of eligible) {
    const v = evaluate([...seats[i].hole, ...board])
    names.set(i, v.name)
    if (v.score > best) {
      best = v.score
      winners = [i]
    } else if (v.score === best) winners.push(i)
  }
  return winners
}
