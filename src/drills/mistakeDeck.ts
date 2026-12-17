import type { Spot } from './generators'

export interface DeckEntry {
  spot: Spot
  box: number
  /** ISO date (YYYY-MM-DD) when it is next due. */
  due: string
}

/** Days until due again after moving into a box. */
const INTERVAL: Record<number, number> = { 1: 1, 2: 3, 3: 7, 4: 14 }

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function recordAnswer(deck: DeckEntry[], spot: Spot, correct: boolean, today: string): DeckEntry[] {
  const existing = deck.find((e) => e.spot.id === spot.id)
  if (!correct) {
    const entry: DeckEntry = { spot, box: 1, due: addDays(today, INTERVAL[1]) }
    return existing ? deck.map((e) => (e === existing ? entry : e)) : [...deck, entry]
  }
  if (!existing) return deck
  const box = existing.box + 1
  if (box > 4) return deck.filter((e) => e !== existing)
  return deck.map((e) => (e === existing ? { ...e, box, due: addDays(today, INTERVAL[box]) } : e))
}

export function dueEntries(deck: DeckEntry[], today: string): DeckEntry[] {
  return deck.filter((e) => e.due <= today).sort((a, b) => a.due.localeCompare(b.due))
}
