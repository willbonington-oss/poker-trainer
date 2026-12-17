import type { DrillType } from '../drills/generators'

export interface Tally {
  right: number
  n: number
}

export interface Stats {
  byType: Partial<Record<DrillType, Tally>>
  byPosition: Record<string, Tally>
  betsByWeek: Record<string, { bets: number; over: number }>
  handsPlayed: number
  handsWon: number
  /** Old: winnings in chips at 1/2 blinds. Kept only to convert old saves. */
  net?: number
  /** Winnings in big blinds, so results at any stakes compare. */
  netBB: number
  decisions: Tally
  goodBetRun: number
  dailyCount: number
}

export const emptyStats = (): Stats => ({
  byType: {},
  byPosition: {},
  betsByWeek: {},
  handsPlayed: 0,
  handsWon: 0,
  netBB: 0,
  decisions: { right: 0, n: 0 },
  goodBetRun: 0,
  dailyCount: 0,
})

/** ISO-8601 week label like 2026-W51 for a YYYY-MM-DD day. */
export function isoWeek(day: string): string {
  const d = new Date(`${day}T12:00:00Z`)
  const dow = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - dow + 3) // Thursday of this week
  const year = d.getUTCFullYear()
  const jan1 = Date.UTC(year, 0, 1, 12)
  const week = 1 + Math.floor((d.getTime() - jan1) / 86400000 / 7)
  return `${year}-W${String(week).padStart(2, '0')}`
}

/** Share of bets rated big or too big in a week, or null if no bets. */
export function overBetRate(stats: Stats, week: string): number | null {
  const w = stats.betsByWeek[week]
  if (!w || w.bets === 0) return null
  return w.over / w.bets
}

export function accuracy(t?: Tally): number | undefined {
  return t && t.n > 0 ? t.right / t.n : undefined
}

export function todayString(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
