import { newDeck, shuffle, type Card, type Rng } from './cards'
import { buildPots, payout } from './pots'

export type Street = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown'
export type ActionType = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin'

export interface Action {
  type: ActionType
  /** For bet/raise: total committed this street after the action. */
  amount?: number
}

export interface Seat {
  id: string
  name: string
  stack: number
  hole: Card[]
  committed: number
  totalCommitted: number
  folded: boolean
  allIn: boolean
  isHuman: boolean
  botId?: string
  acted: boolean
}

export interface Payout {
  seat: number
  amount: number
  hand?: string
}

export interface HistoryEntry {
  seat: number
  street: Street
  action: Action
  potBefore: number
  /** Chips the seat added with this action. */
  added: number
  /** Street bet level before the action. */
  betBefore: number
  /** Street bet level after the action. */
  betAfter: number
}

export interface HandState {
  seats: Seat[]
  button: number
  board: Card[]
  street: Street
  toAct: number
  currentBet: number
  minRaise: number
  pot: number
  history: HistoryEntry[]
  deck: Card[]
  bigBlind: number
  winners?: Payout[]
}

export type SeatInput = Pick<Seat, 'id' | 'name' | 'stack' | 'isHuman' | 'botId'>

const next = (i: number, n: number) => (i + 1) % n

export function blindSeats(n: number, button: number): { sb: number; bb: number } {
  if (n === 2) return { sb: button, bb: next(button, n) }
  const sb = next(button, n)
  return { sb, bb: next(sb, n) }
}

export function startHand(
  input: SeatInput[],
  button: number,
  rng: Rng,
  blinds = { sb: 1, bb: 2 },
): HandState {
  const n = input.length
  let deck = shuffle(newDeck(), rng)
  const seats: Seat[] = input.map((s) => ({
    ...s,
    hole: [],
    committed: 0,
    totalCommitted: 0,
    folded: false,
    allIn: false,
    acted: false,
  }))
  for (let round = 0; round < 2; round++) {
    for (let k = 1; k <= n; k++) {
      const i = (button + k) % n
      seats[i].hole.push(deck[0])
      deck = deck.slice(1)
    }
  }
  const { sb, bb } = blindSeats(n, button)
  const post = (i: number, amt: number) => {
    const a = Math.min(amt, seats[i].stack)
    seats[i].stack -= a
    seats[i].committed += a
    seats[i].totalCommitted += a
    if (seats[i].stack === 0) seats[i].allIn = true
  }
  post(sb, blinds.sb)
  post(bb, blinds.bb)
  const state: HandState = {
    seats,
    button,
    board: [],
    street: 'preflop',
    toAct: bb,
    currentBet: Math.max(blinds.bb, ...seats.map((s) => s.committed)),
    minRaise: blinds.bb,
    pot: 0,
    history: [],
    deck,
    bigBlind: blinds.bb,
  }
  state.pot = potOf(state)
  return advance(state, bb)
}

function potOf(s: HandState): number {
  return s.seats.reduce((a, x) => a + x.totalCommitted, 0)
}

function needsToAct(s: HandState, i: number): boolean {
  const x = s.seats[i]
  return !x.folded && !x.allIn && (!x.acted || x.committed < s.currentBet)
}

export function legalActions(s: HandState) {
  const x = s.seats[s.toAct]
  const toCall = Math.max(0, s.currentBet - x.committed)
  const maxBet = x.stack + x.committed
  const minBet = Math.min(maxBet, s.currentBet === 0 ? s.bigBlind : s.currentBet + s.minRaise)
  return {
    canCheck: toCall === 0,
    callAmount: Math.min(toCall, x.stack),
    minBet,
    maxBet,
    canFold: true,
    canRaise: maxBet > s.currentBet && s.seats.some((o, i) => i !== s.toAct && !o.folded && !o.allIn),
  }
}

export function applyAction(prev: HandState, a: Action): HandState {
  if (prev.street === 'showdown') return prev
  const s: HandState = structuredClone(prev)
  const i = s.toAct
  const x = s.seats[i]
  const potBefore = s.pot
  const betBefore = s.currentBet
  const commitTo = (target: number) => {
    const add = Math.min(target - x.committed, x.stack)
    x.stack -= add
    x.committed += add
    x.totalCommitted += add
    if (x.stack === 0) x.allIn = true
    return add
  }
  let added = 0
  let type = a.type
  if (type === 'check' && x.committed < s.currentBet) type = 'call'
  switch (type) {
    case 'fold':
      x.folded = true
      break
    case 'check':
      break
    case 'call':
      added = commitTo(s.currentBet)
      break
    case 'bet':
    case 'raise':
    case 'allin': {
      const max = x.stack + x.committed
      let target = type === 'allin' ? max : Math.min(Math.max(a.amount ?? 0, 0), max)
      if (target <= s.currentBet) {
        added = commitTo(Math.min(s.currentBet, max))
        break
      }
      const minTarget = s.currentBet === 0 ? s.bigBlind : s.currentBet + s.minRaise
      if (target < minTarget && target < max) target = Math.min(minTarget, max)
      const raiseBy = target - s.currentBet
      added = commitTo(target)
      if (raiseBy >= s.minRaise) {
        s.minRaise = raiseBy
        s.seats.forEach((o, k) => {
          if (k !== i) o.acted = false
        })
      }
      s.currentBet = target
      break
    }
  }
  x.acted = true
  s.history.push({ seat: i, street: s.street, action: { ...a, type }, potBefore, added, betBefore, betAfter: s.currentBet })
  s.pot = potOf(s)
  return advance(s, i)
}

/** Moves to the next player, street or showdown after seat `from` acted. Mutates and returns s. */
function advance(s: HandState, from: number): HandState {
  const n = s.seats.length
  const live = s.seats.filter((x) => !x.folded)
  if (live.length === 1) return settle(s)
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n
    if (needsToAct(s, i)) {
      s.toAct = i
      return s
    }
  }
  // betting round over
  while (true) {
    for (const x of s.seats) {
      x.committed = 0
      x.acted = false
    }
    s.currentBet = 0
    s.minRaise = s.bigBlind
    if (s.street === 'river') return settle(s)
    const deal = s.street === 'preflop' ? 3 : 1
    s.board = [...s.board, ...s.deck.slice(0, deal)]
    s.deck = s.deck.slice(deal)
    s.street = s.street === 'preflop' ? 'flop' : s.street === 'flop' ? 'turn' : 'river'
    const canAct = s.seats.filter((x) => !x.folded && !x.allIn)
    if (canAct.length >= 2) {
      for (let k = 1; k <= n; k++) {
        const i = (s.button + k) % n
        if (needsToAct(s, i)) {
          s.toAct = i
          return s
        }
      }
    }
  }
}

/** Gives back the part of the biggest bet that nobody matched. */
function returnUncalled(s: HandState) {
  let top = -1
  for (let i = 0; i < s.seats.length; i++) if (top < 0 || s.seats[i].totalCommitted > s.seats[top].totalCommitted) top = i
  const second = Math.max(0, ...s.seats.filter((_, i) => i !== top).map((x) => x.totalCommitted))
  const excess = s.seats[top].totalCommitted - second
  if (excess > 0) {
    s.seats[top].totalCommitted -= excess
    s.seats[top].committed = Math.max(0, s.seats[top].committed - excess)
    s.seats[top].stack += excess
  }
}

function settle(s: HandState): HandState {
  returnUncalled(s)
  s.pot = potOf(s)
  const live = s.seats.filter((x) => !x.folded)
  const winners =
    live.length === 1
      ? [{ seat: s.seats.indexOf(live[0]), amount: potOf(s) }]
      : payout(buildPots(s.seats), s.seats, s.board, s.button)
  for (const w of winners) s.seats[w.seat].stack += w.amount
  s.winners = winners
  s.street = 'showdown'
  return s
}
