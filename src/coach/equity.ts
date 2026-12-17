import { cardToString, newDeck, type Card, type Rng, type Suit } from '../engine/cards'
import { evaluate } from '../engine/evaluate'
import type { HistoryEntry } from '../engine/game'
import { allHandCodes, combos, facingRaiseChart, openChart, parseRange, positionOf } from './ranges'

export type RangeSpec = string[] | 'any'

export interface EquityArgs {
  hole: Card[]
  board: Card[]
  opponents: RangeSpec[]
  iterations?: number
  rng?: Rng
  timeBudgetMs?: number
}

export interface EquityResult {
  win: number
  tie: number
  /** Win plus share of ties: the number to show as "chance of winning". */
  equity: number
  iterations: number
}

const SUITS: Suit[] = ['s', 'h', 'd', 'c']
const RANKS = 'AKQJT98765432'
const rankOf = (ch: string) => (14 - RANKS.indexOf(ch)) as Card['rank']

function combosOf(code: string): Card[][] {
  const a = rankOf(code[0])
  const b = rankOf(code[1])
  const out: Card[][] = []
  if (code.length === 2) {
    for (let i = 0; i < 4; i++)
      for (let j = i + 1; j < 4; j++) out.push([{ rank: a, suit: SUITS[i] }, { rank: a, suit: SUITS[j] }])
  } else if (code[2] === 's') {
    for (const s of SUITS) out.push([{ rank: a, suit: s }, { rank: b, suit: s }])
  } else {
    for (const s1 of SUITS) for (const s2 of SUITS) if (s1 !== s2) out.push([{ rank: a, suit: s1 }, { rank: b, suit: s2 }])
  }
  return out
}

const comboCache = new Map<string, Card[][]>()
function cachedCombos(code: string) {
  let c = comboCache.get(code)
  if (!c) {
    c = combosOf(code)
    comboCache.set(code, c)
  }
  return c
}

/** Draws one concrete hand from a list of hand codes avoiding dead cards. Falls back to any two live cards. */
export function sampleHand(codes: string[], dead: Set<string>, rng: Rng): Card[] {
  const total = codes.reduce((a, c) => a + combos(c), 0)
  for (let tries = 0; tries < 30 && total > 0; tries++) {
    let pick = rng() * total
    let code = codes[0]
    for (const c of codes) {
      pick -= combos(c)
      if (pick <= 0) {
        code = c
        break
      }
    }
    const list = cachedCombos(code)
    const hand = list[Math.floor(rng() * list.length)]
    if (!dead.has(cardToString(hand[0])) && !dead.has(cardToString(hand[1]))) return hand
  }
  const live = newDeck().filter((c) => !dead.has(cardToString(c)))
  const i = Math.floor(rng() * live.length)
  let j = Math.floor(rng() * (live.length - 1))
  if (j >= i) j++
  return [live[i], live[j]]
}

export function equity(args: EquityArgs): EquityResult {
  const { hole, board, opponents } = args
  const iterations = args.iterations ?? 5000
  const rng = args.rng ?? Math.random
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
  const baseDead = new Set([...hole, ...board].map(cardToString))
  const fullDeck = newDeck()
  let wins = 0
  let ties = 0
  let share = 0
  let done = 0
  for (let it = 0; it < iterations; it++) {
    if (args.timeBudgetMs && (it & 31) === 0 && it > 0 && now() - start > args.timeBudgetMs) break
    const dead = new Set(baseDead)
    const oppHands: Card[][] = []
    for (const r of opponents) {
      const h = r === 'any' ? sampleHand([], dead, rng) : sampleHand(r, dead, rng)
      dead.add(cardToString(h[0]))
      dead.add(cardToString(h[1]))
      oppHands.push(h)
    }
    const runout = board.slice()
    if (runout.length < 5) {
      const live = fullDeck.filter((c) => !dead.has(cardToString(c)))
      while (runout.length < 5) {
        const k = Math.floor(rng() * live.length)
        runout.push(live[k])
        live.splice(k, 1)
      }
    }
    const heroScore = evaluate([...hole, ...runout]).score
    let best = heroScore
    let tiedWith = 0
    let beaten = false
    for (const h of oppHands) {
      const sc = evaluate([...h, ...runout]).score
      if (sc > best) {
        beaten = true
        best = sc
      } else if (sc === heroScore && !beaten) tiedWith++
    }
    if (!beaten) {
      if (tiedWith === 0) wins++
      else {
        ties++
        share += 1 / (tiedWith + 1)
      }
    }
    done++
  }
  const n = Math.max(done, 1)
  return { win: wins / n, tie: ties / n, equity: (wins + share) / n, iterations: done }
}

const THREE_BET_RANGE = parseRange('TT+, AQs+, AKo, KQs, A5s')

/** A guess at a player's range from their preflop actions. */
export function rangeFromActions(
  history: HistoryEntry[],
  seatIndex: number,
  tableSize: number,
  button: number,
): RangeSpec {
  const pre = history.filter((h) => h.street === 'preflop')
  const pos = positionOf(seatIndex, button, tableSize)
  let raisesBefore = 0
  let result: RangeSpec = 'any'
  for (const h of pre) {
    const isRaise = h.betAfter > h.betBefore
    if (h.seat === seatIndex) {
      if (h.action.type === 'fold') return result
      if (isRaise) {
        result = raisesBefore === 0 ? pickCodes(openChart(pos, 'simple'), ['raise']) : THREE_BET_RANGE
      } else if (h.added > 0 && raisesBefore > 0) {
        result = pickCodes(facingRaiseChart(pos, 'simple'), ['call', 'raise'])
      } else if (raisesBefore === 0 && result === 'any') {
        result = allHandCodes().filter((c) => !THREE_BET_RANGE.includes(c))
      }
    }
    if (isRaise) raisesBefore++
  }
  return result
}

function pickCodes(chart: Record<string, string>, acts: string[]): string[] {
  return Object.keys(chart).filter((k) => acts.includes(chart[k]))
}
