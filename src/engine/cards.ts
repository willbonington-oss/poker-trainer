export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14
export type Suit = 's' | 'h' | 'd' | 'c'
export interface Card {
  rank: Rank
  suit: Suit
}
export type Rng = () => number

export const SUITS: Suit[] = ['s', 'h', 'd', 'c']
export const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]
const RANK_CHARS = '23456789TJQKA'

export function rankChar(r: Rank): string {
  return RANK_CHARS[r - 2]
}

export function cardToString(c: Card): string {
  return rankChar(c.rank) + c.suit
}

export function parseCard(s: string): Card {
  const idx = RANK_CHARS.indexOf(s[0].toUpperCase())
  const suit = s[1]?.toLowerCase() as Suit
  if (idx < 0 || !SUITS.includes(suit)) throw new Error(`Bad card: ${s}`)
  return { rank: (idx + 2) as Rank, suit }
}

export function parseCards(s: string): Card[] {
  return s.trim().split(/\s+/).filter(Boolean).map(parseCard)
}

export function sameCard(a: Card, b: Card): boolean {
  return a.rank === b.rank && a.suit === b.suit
}

/** mulberry32 */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function newDeck(): Card[] {
  const d: Card[] = []
  for (const suit of SUITS) for (const rank of RANKS) d.push({ rank, suit })
  return d
}

export function shuffle<T>(deck: T[], rng: Rng): T[] {
  const a = deck.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
