import type { Card, Suit } from '../engine/cards'
import { CATEGORIES, evaluate } from '../engine/evaluate'
import { handCode, handScore } from './ranges'

export type StrengthCat = 'monster' | 'strong' | 'medium' | 'weak' | 'draw' | 'air'

export interface Strength {
  cat: StrengthCat
  label: string
  meter: number
  outs: number
}

const METER: Record<StrengthCat, number> = {
  monster: 0.95,
  strong: 0.78,
  medium: 0.55,
  draw: 0.45,
  weak: 0.3,
  air: 0.1,
}

export const CAT_WORD: Record<StrengthCat, string> = {
  monster: 'Monster',
  strong: 'Strong',
  medium: 'Medium',
  weak: 'Weak',
  draw: 'Drawing',
  air: 'Nothing yet',
}

const catIndex = (c: string) => CATEGORIES.indexOf(c as (typeof CATEGORIES)[number])

export function potOdds(callAmount: number, pot: number): number {
  if (callAmount <= 0) return 0
  return callAmount / (pot + callAmount)
}

function preflop(hole: Card[]): Strength {
  const code = handCode(hole)
  const s = handScore(code)
  let cat: StrengthCat
  let label: string
  if (s >= 13 || code === 'AKs' || code === 'AKo') {
    cat = 'monster'
    label = code.length === 2 ? 'Premium pair' : 'Premium hand'
  } else if (s >= 9) {
    cat = 'strong'
    label = code.length === 2 ? 'Big pair' : 'Well worth playing'
  } else if (s >= 7) {
    cat = 'medium'
    label = code.length === 2 ? 'Small pair' : 'Playable hand'
  } else if (s >= 5) {
    cat = 'weak'
    label = code.length === 2 ? 'Small pair' : 'Usually fold this'
  } else {
    cat = 'air'
    label = 'Trash hand, usually a fold'
  }
  return { cat, label, meter: METER[cat], outs: 0 }
}

/** Ranks that would complete a straight using at least one hole card. */
function straightOutRanks(hole: Card[], board: Card[]): number[] {
  const out: number[] = []
  const base = catIndex(evaluate([...hole, ...board]).category)
  if (base >= catIndex('straight')) return out
  const cards = [...hole, ...board]
  const safeSuit = (['s', 'h', 'd', 'c'] as Suit[]).find((su) => cards.filter((c) => c.suit === su).length <= 2) ?? 's'
  for (let r = 2; r <= 14; r++) {
    const extra: Card = { rank: r as Card['rank'], suit: safeSuit }
    const withHero = evaluate([...hole, ...board, extra]).category
    if (withHero !== 'straight') continue
    if (board.length + 1 >= 5 && evaluate([...board, extra]).category === 'straight') continue
    out.push(r)
  }
  return out
}

function flushDrawSuit(hole: Card[], board: Card[]): Suit | null {
  for (const suit of ['s', 'h', 'd', 'c'] as Suit[]) {
    const n = [...hole, ...board].filter((c) => c.suit === suit).length
    if (n === 4 && hole.some((c) => c.suit === suit)) return suit
  }
  return null
}

export function strengthOf(hole: Card[], board: Card[]): Strength {
  if (board.length === 0) return preflop(hole)
  const all = [...hole, ...board]
  const v = evaluate(all)
  const ci = catIndex(v.category)
  const bv = board.length >= 5 ? evaluate(board) : null
  const boardRanks = board.map((c) => c.rank as number).sort((a, b) => b - a)
  const topBoard = boardRanks[0]
  const bottomBoard = boardRanks[boardRanks.length - 1]
  const heroPlays = bv ? v.score > bv.score : true

  // Draws (only with cards to come)
  let outs = 0
  let drawLabel = ''
  if (board.length < 5) {
    const fs = flushDrawSuit(hole, board)
    const sRanks = straightOutRanks(hole, board)
    const sOuts = sRanks.length * 4
    if (fs) {
      outs = 9 + sOuts - (sOuts ? sRanks.length : 0)
      drawLabel = sOuts ? 'Flush and straight draw' : 'Flush draw'
    } else if (sOuts) {
      outs = sOuts
      drawLabel = sRanks.length >= 2 ? 'Open-ended straight draw' : 'Gutshot straight draw'
    }
  }

  const make = (cat: StrengthCat, label: string): Strength => ({ cat, label, meter: METER[cat], outs })

  if (heroPlays && ci >= catIndex('straight')) {
    // made with hole cards (board-only hands excluded above on the river; check earlier streets)
    const boardOnly = board.length >= 5 ? false : catIndex(evaluate(board).category) >= ci
    if (!boardOnly) return make('monster', v.name)
  }

  // Count pairs that involve hole cards
  const counts = new Map<number, number>()
  for (const c of all) counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1)
  const holeRanks = hole.map((c) => c.rank as number)
  const pocketPair = holeRanks[0] === holeRanks[1]
  const heroMadeRanks = [...new Set(holeRanks)].filter((r) => (counts.get(r) ?? 0) >= 2)

  if (heroMadeRanks.some((r) => (counts.get(r) ?? 0) >= 3)) {
    const r = heroMadeRanks.find((x) => (counts.get(x) ?? 0) >= 3)!
    return make('monster', pocketPair && board.filter((c) => c.rank === r).length === 1 ? 'Set' : 'Three of a kind')
  }
  if (heroMadeRanks.length >= 2) return make('strong', 'Two pair')

  if (heroMadeRanks.length === 1) {
    const r = heroMadeRanks[0]
    const kicker = holeRanks.find((x) => x !== r) ?? 0
    if (pocketPair) {
      if (r > topBoard) return make('strong', 'Overpair')
      if (r < bottomBoard) return make(outs >= 8 ? 'draw' : 'weak', 'Small pocket pair under the board')
      return make('medium', 'Pocket pair below the top card')
    }
    if (r === topBoard) {
      const good = kicker >= 11 || r === 14
      return make(good ? 'strong' : 'medium', good ? 'Top pair, good kicker' : 'Top pair, weak kicker')
    }
    if (r === bottomBoard) return make(outs >= 8 ? 'draw' : 'weak', 'Bottom pair')
    return make('medium', 'Middle pair')
  }

  if (outs >= 4 && board.length < 5) return make('draw', drawLabel)
  const overcards = holeRanks.filter((r) => r > topBoard).length
  return make('air', overcards === 2 && board.length < 5 ? 'Two overcards, no pair' : 'No pair, no draw')
}
