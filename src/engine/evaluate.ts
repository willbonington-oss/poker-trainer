import type { Card } from './cards'

export type Category =
  | 'high-card'
  | 'pair'
  | 'two-pair'
  | 'trips'
  | 'straight'
  | 'flush'
  | 'full-house'
  | 'quads'
  | 'straight-flush'

export const CATEGORIES: Category[] = [
  'high-card',
  'pair',
  'two-pair',
  'trips',
  'straight',
  'flush',
  'full-house',
  'quads',
  'straight-flush',
]

export interface HandValue {
  category: Category
  score: number
  best: Card[]
  name: string
}

const NAMES: Record<number, [string, string]> = {
  2: ['Two', 'Twos'],
  3: ['Three', 'Threes'],
  4: ['Four', 'Fours'],
  5: ['Five', 'Fives'],
  6: ['Six', 'Sixes'],
  7: ['Seven', 'Sevens'],
  8: ['Eight', 'Eights'],
  9: ['Nine', 'Nines'],
  10: ['Ten', 'Tens'],
  11: ['Jack', 'Jacks'],
  12: ['Queen', 'Queens'],
  13: ['King', 'Kings'],
  14: ['Ace', 'Aces'],
}
export const rankName = (r: number) => NAMES[r][0]
export const rankPlural = (r: number) => NAMES[r][1]

function encode(cat: number, ranks: number[]): number {
  let s = cat
  for (let i = 0; i < 5; i++) s = s * 15 + (ranks[i] ?? 0)
  return s
}

/** Highest straight top rank in a rank bitmask (bit r set for rank r; ace also as 1), or 0. */
function straightTop(mask: number): number {
  for (let top = 14; top >= 5; top--) {
    let ok = true
    for (let r = top; r > top - 5; r--) {
      const bit = r === 1 ? 14 : r
      if (!(mask & (1 << bit))) {
        ok = false
        break
      }
    }
    if (ok) return top
  }
  return 0
}

function pick(cards: Card[], ranks: number[]): Card[] {
  const used = new Set<Card>()
  const out: Card[] = []
  for (const r of ranks) {
    const want = r === 1 ? 14 : r
    const c = cards.find((x) => x.rank === want && !used.has(x))
    if (c) {
      used.add(c)
      out.push(c)
    }
  }
  return out
}

export function evaluate(cards: Card[]): HandValue {
  const counts = new Array<number>(15).fill(0)
  const suitCards: Record<string, Card[]> = { s: [], h: [], d: [], c: [] }
  let mask = 0
  for (const c of cards) {
    counts[c.rank]++
    suitCards[c.suit].push(c)
    mask |= 1 << c.rank
  }

  // Straight flush / flush
  for (const suit of ['s', 'h', 'd', 'c']) {
    const sc = suitCards[suit]
    if (sc.length >= 5) {
      let smask = 0
      for (const c of sc) smask |= 1 << c.rank
      const top = straightTop(smask)
      if (top) {
        const ranks = [top, top - 1, top - 2, top - 3, top - 4]
        return make(8, ranks, pick(sc, ranks))
      }
      const ranks = sc
        .map((c) => c.rank as number)
        .sort((a, b) => b - a)
        .slice(0, 5)
      // flush beats everything below; but quads/full house beat flush, check those first
      const quadsOrFull = checkQuadsFull(counts, cards)
      if (quadsOrFull) return quadsOrFull
      return make(5, ranks, pick(sc, ranks))
    }
  }

  const qf = checkQuadsFull(counts, cards)
  if (qf) return qf

  const top = straightTop(mask)
  if (top) {
    const ranks = [top, top - 1, top - 2, top - 3, top - 4]
    return make(4, ranks, pick(cards, ranks))
  }

  const trips: number[] = []
  const pairs: number[] = []
  const singles: number[] = []
  for (let r = 14; r >= 2; r--) {
    if (counts[r] === 3) trips.push(r)
    else if (counts[r] === 2) pairs.push(r)
    else if (counts[r] === 1) singles.push(r)
  }
  if (trips.length) {
    const kick = [...trips.slice(1), ...pairs, ...singles].sort((a, b) => b - a).slice(0, 2)
    const ranks = [trips[0], trips[0], trips[0], ...kick]
    return make(3, [trips[0], ...kick], pick(cards, ranks))
  }
  if (pairs.length >= 2) {
    const kick = [...pairs.slice(2), ...singles].sort((a, b) => b - a)[0]
    const ranks = [pairs[0], pairs[0], pairs[1], pairs[1], kick].filter((x) => x !== undefined)
    return make(2, [pairs[0], pairs[1], kick ?? 0], pick(cards, ranks))
  }
  if (pairs.length === 1) {
    const kick = singles.slice(0, 3)
    return make(1, [pairs[0], ...kick], pick(cards, [pairs[0], pairs[0], ...kick]))
  }
  const ranks = singles.slice(0, 5)
  return make(0, ranks, pick(cards, ranks))
}

function checkQuadsFull(counts: number[], cards: Card[]): HandValue | null {
  for (let r = 14; r >= 2; r--) {
    if (counts[r] === 4) {
      let kick = 0
      for (let k = 14; k >= 2; k--)
        if (k !== r && counts[k] > 0) {
          kick = k
          break
        }
      return make(7, [r, kick], pick(cards, [r, r, r, r, kick]))
    }
  }
  let trip = 0
  for (let r = 14; r >= 2; r--)
    if (counts[r] === 3) {
      trip = r
      break
    }
  if (trip) {
    for (let r = 14; r >= 2; r--) {
      if (r !== trip && counts[r] >= 2) return make(6, [trip, r], pick(cards, [trip, trip, trip, r, r]))
    }
  }
  return null
}

function make(cat: number, ranks: number[], best: Card[]): HandValue {
  return { category: CATEGORIES[cat], score: encode(cat, ranks), best, name: nameFor(cat, ranks) }
}

function nameFor(cat: number, r: number[]): string {
  switch (cat) {
    case 8:
      return r[0] === 14 ? 'Royal flush' : `Straight flush, ${rankName(r[0])} high`
    case 7:
      return `Four of a kind, ${rankPlural(r[0])}`
    case 6:
      return `Full house, ${rankPlural(r[0])} full of ${rankPlural(r[1])}`
    case 5:
      return `Flush, ${rankName(r[0])} high`
    case 4:
      return `Straight, ${rankName(r[0])} high`
    case 3:
      return `Three of a kind, ${rankPlural(r[0])}`
    case 2:
      return `Two pair, ${rankPlural(r[0])} and ${rankPlural(r[1])}`
    case 1:
      return `Pair of ${rankPlural(r[0])}`
    default:
      return `${rankName(r[0])} high`
  }
}

export function compareHands(a: HandValue, b: HandValue): number {
  return a.score - b.score
}

