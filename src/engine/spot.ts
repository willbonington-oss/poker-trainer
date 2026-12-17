import { cardToString, newDeck, type Card } from './cards'
import type { HandState, Seat } from './game'
import { blindSeats } from './game'

export interface SpotOptions {
  tableSize: number
  heroSeat: number
  button: number
  hole: Card[]
  board: Card[]
  /** Pot before hero acts, including any bet being faced. Postflop default 20. */
  pot?: number
  /** Bet hero faces this street (postflop), or the raise-to amount preflop. */
  facingBet?: number
  /** Number of opponents still in the hand postflop. Default 1. */
  opponents?: number
  villainBotIds?: string[]
}

/** Builds a HandState for a single decision, used by drills and tests. */
export function makeSpotState(o: SpotOptions): HandState {
  const n = o.tableSize
  const dead = new Set([...o.hole, ...o.board].map(cardToString))
  const deck = newDeck().filter((c) => !dead.has(cardToString(c)))
  const seats: Seat[] = Array.from({ length: n }, (_, i) => ({
    id: `s${i}`,
    name: i === o.heroSeat ? 'You' : `Player ${i}`,
    stack: 200,
    hole: i === o.heroSeat ? o.hole : [deck.pop()!, deck.pop()!],
    committed: 0,
    totalCommitted: 0,
    folded: false,
    allIn: false,
    isHuman: i === o.heroSeat,
    acted: false,
  }))
  const street = o.board.length === 0 ? 'preflop' : o.board.length === 3 ? 'flop' : o.board.length === 4 ? 'turn' : 'river'
  const state: HandState = {
    seats,
    button: o.button,
    board: o.board,
    street,
    toAct: o.heroSeat,
    currentBet: 0,
    minRaise: 2,
    pot: 0,
    history: [],
    deck,
    bigBlind: 2,
  }
  const others = Array.from({ length: n - 1 }, (_, k) => (o.heroSeat + 1 + k) % n)
  if (street === 'preflop') {
    const { sb, bb } = blindSeats(n, o.button)
    const put = (i: number, amt: number) => {
      seats[i].committed = amt
      seats[i].totalCommitted = amt
      seats[i].stack = 200 - amt
    }
    if (o.heroSeat !== sb) put(sb, 1)
    if (o.heroSeat !== bb) put(bb, 2)
    if (o.heroSeat === sb) put(sb, 1)
    if (o.heroSeat === bb) put(bb, 2)
    state.currentBet = 2
    if (o.facingBet && o.facingBet > 2) {
      const raiser = others.find((i) => i !== sb && i !== bb) ?? others[0]
      put(raiser, o.facingBet)
      state.history.push({
        seat: raiser, street: 'preflop', action: { type: 'raise', amount: o.facingBet },
        potBefore: 3, added: o.facingBet, betBefore: 2, betAfter: o.facingBet,
      })
      state.currentBet = o.facingBet
      state.minRaise = o.facingBet - 2
    }
  } else {
    const opp = o.opponents ?? 1
    const live = others.slice(0, opp)
    for (const i of others) if (!live.includes(i)) seats[i].folded = true
    const pot = o.pot ?? 20
    const facing = o.facingBet ?? 0
    const before = pot - facing
    seats[o.heroSeat].totalCommitted = Math.floor(before / (opp + 1))
    live.forEach((i, k) => {
      seats[i].totalCommitted = Math.floor(before / (opp + 1)) + (k === 0 ? before - Math.floor(before / (opp + 1)) * (opp + 1) : 0)
      if (o.villainBotIds?.[k]) seats[i].botId = o.villainBotIds[k]
    })
    if (facing > 0) {
      const v = live[0]
      seats[v].committed = facing
      seats[v].totalCommitted += facing
      seats[v].acted = true
      state.currentBet = facing
      state.minRaise = facing
    }
    for (const s of seats) s.stack = 200 - s.totalCommitted
  }
  state.pot = seats.reduce((a, s) => a + s.totalCommitted, 0)
  return state
}
