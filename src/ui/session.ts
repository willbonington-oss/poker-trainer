import { seededRng, type Rng } from '../engine/cards'
import { startHand, type HandState, type SeatInput } from '../engine/game'
import { BOT_ORDER, PERSONALITIES } from '../bots/personalities'

export const START_STACK = 200

export interface Session {
  players: Omit<SeatInput, 'stack'>[]
  stacks: number[]
  button: number
  hand: HandState | null
  needsRefill: boolean
  handNo: number
  rng: Rng
  /** What everyone sits down with, and what a refill gives you. */
  buyIn: number
  blinds: { sb: number; bb: number }
}

export function createSession(opts: { tableSize: number; seed?: number; button?: number; buyIn?: number; blinds?: { sb: number; bb: number } }): Session {
  const buyIn = opts.buyIn ?? START_STACK
  const blinds = opts.blinds ?? { sb: 1, bb: 2 }
  const n = Math.min(9, Math.max(2, opts.tableSize))
  const players: Omit<SeatInput, 'stack'>[] = [{ id: 'you', name: 'You', isHuman: true }]
  for (let i = 1; i < n; i++) {
    const p = PERSONALITIES[BOT_ORDER[(i - 1) % BOT_ORDER.length]]
    const dup = BOT_ORDER.slice(0, i - 1).filter((b) => b === p.id).length
    players.push({ id: `${p.id}${i}`, name: dup ? `${p.name} ${dup + 1}` : p.name, isHuman: false, botId: p.id })
  }
  const rng = seededRng(opts.seed ?? Math.floor(Math.random() * 2 ** 31))
  const button = opts.button ?? Math.floor(rng() * n)
  const s: Session = { players, stacks: players.map(() => buyIn), button, hand: null, needsRefill: false, handNo: 0, rng, buyIn, blinds }
  return deal(s)
}

function deal(s: Session): Session {
  const seats = s.players.map((p, i) => ({ ...p, stack: s.stacks[i] }))
  return { ...s, hand: startHand(seats, s.button, s.rng, s.blinds), handNo: s.handNo + 1, needsRefill: false }
}

/** Collects stacks from the finished hand, restacks bots, moves the button and deals. */
export function nextHand(s: Session): Session {
  const stacks = s.hand ? s.hand.seats.map((x) => x.stack) : s.stacks.slice()
  for (let i = 1; i < stacks.length; i++) if (stacks[i] < s.blinds.bb) stacks[i] = s.buyIn
  const button = (s.button + 1) % s.players.length
  if (stacks[0] < 1) return { ...s, stacks, button, hand: null, needsRefill: true }
  return deal({ ...s, stacks, button })
}

export function refillHuman(s: Session): Session {
  const stacks = s.stacks.slice()
  stacks[0] = s.buyIn
  return deal({ ...s, stacks })
}
