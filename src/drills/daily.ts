import { shuffle, type Rng } from '../engine/cards'
import type { Mode } from '../coach/ranges'
import { DRILL_TYPES, generateSpot, type DrillType, type Spot } from './generators'
import { dueEntries, type DeckEntry } from './mistakeDeck'

export const DAILY_SIZE = 15
const MAX_REVIEW = 5

export function buildDailyDrill(args: {
  deck: DeckEntry[]
  accuracyByType: Partial<Record<DrillType, number>>
  today: string
  rng: Rng
  mode?: Mode
}): Spot[] {
  const review = dueEntries(args.deck, args.today)
    .slice(0, MAX_REVIEW)
    .map((e) => e.spot)
  const slots = DAILY_SIZE - review.length
  const weights = DRILL_TYPES.map((t) => 1 - (args.accuracyByType[t] ?? 0.5) + 0.15)
  const total = weights.reduce((a, b) => a + b, 0)
  const exact = weights.map((w) => (w / total) * slots)
  const counts = exact.map(Math.floor)
  let left = slots - counts.reduce((a, b) => a + b, 0)
  const order = exact.map((e, i) => ({ i, r: e - Math.floor(e) })).sort((a, b) => b.r - a.r)
  for (const { i } of order) {
    if (left <= 0) break
    counts[i]++
    left--
  }
  const fresh: Spot[] = []
  DRILL_TYPES.forEach((t, i) => {
    for (let k = 0; k < counts[i]; k++) fresh.push(generateSpot(t, args.rng, args.mode ?? 'simple'))
  })
  return [...review, ...shuffle(fresh, args.rng)]
}
