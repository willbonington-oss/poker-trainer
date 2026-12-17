import type { Grade } from '../coach/grade'
import type { DrillAnswer } from '../ui/screens/Drill'
import type { HandSummary } from '../ui/screens/Table'
import { recordAnswer } from '../drills/mistakeDeck'
import { addDays } from '../drills/mistakeDeck'
import type { Profile } from './store'
import { isoWeek } from './stats'

export const XP_FOR: Record<Grade, number> = { great: 10, ok: 4, mistake: 0 }
export const XP_DRILL_RIGHT = 6
export const XP_DAILY = 50

export type LevelName = 'Fish' | 'Minnow' | 'Regular' | 'Grinder' | 'Shark'
const LEVELS: [LevelName, number][] = [
  ['Fish', 0],
  ['Minnow', 200],
  ['Regular', 600],
  ['Grinder', 1500],
  ['Shark', 4000],
]

export function levelFor(xp: number): { name: LevelName; next: number | null; floor: number } {
  let i = 0
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][1]) i++
  return { name: LEVELS[i][0], floor: LEVELS[i][1], next: i + 1 < LEVELS.length ? LEVELS[i + 1][1] : null }
}

export const BADGES: Record<string, { name: string; how: string }> = {
  'first-win': { name: 'First pot', how: 'Win your first hand.' },
  'right-sized': { name: 'Right-sized', how: '20 bets in a row sized well.' },
  'disciplined-fold': { name: 'Disciplined fold', how: 'Fold a decent hand to a big bet, correctly.' },
  'streak-7': { name: 'Week streak', how: 'Practise 7 days in a row.' },
  'daily-10': { name: 'Dedicated', how: 'Finish 10 Daily Drills.' },
}

export function updateStreak(p: Profile, today: string): Profile {
  if (p.lastActive === today) return p
  const streak = p.lastActive && addDays(p.lastActive, 1) === today ? p.streak + 1 : 1
  return { ...p, streak, lastActive: today }
}

function award(p: Profile, ids: string[]): { profile: Profile; newBadges: string[] } {
  const newBadges = ids.filter((id) => !p.badges.includes(id))
  return { profile: newBadges.length ? { ...p, badges: [...p.badges, ...newBadges] } : p, newBadges }
}

function streakBadges(p: Profile) {
  return p.streak >= 7 ? ['streak-7'] : []
}

export function applyHand(prev: Profile, h: HandSummary, today: string): { profile: Profile; newBadges: string[] } {
  let p = updateStreak(prev, today)
  const stats = structuredClone(p.stats)
  const earned: string[] = []
  let xp = p.xp
  const week = isoWeek(today)
  for (const d of h.decisions) {
    xp += XP_FOR[d.grade]
    stats.decisions.n++
    if (d.grade !== 'mistake') stats.decisions.right++
    if (d.position) {
      const t = (stats.byPosition[d.position] ??= { right: 0, n: 0 })
      t.n++
      if (d.grade !== 'mistake') t.right++
    }
    if (d.betVerdict) {
      const w = (stats.betsByWeek[week] ??= { bets: 0, over: 0 })
      w.bets++
      if (d.betVerdict === 'good') {
        stats.goodBetRun++
        if (stats.goodBetRun >= 20) earned.push('right-sized')
      } else {
        w.over++
        stats.goodBetRun = 0
      }
    }
    if (d.disciplinedFold && d.grade === 'great' && (d.handCat === 'medium' || d.handCat === 'strong')) earned.push('disciplined-fold')
  }
  stats.handsPlayed++
  stats.netBB = Math.round((stats.netBB + h.net / (h.bigBlind ?? 2)) * 10) / 10
  if (h.won) {
    stats.handsWon++
    earned.push('first-win')
  }
  // Career results move your bankroll. Free play never touches it.
  const bank = (h.mode ?? 'career') === 'career' ? Math.max(0, p.bank + h.net) : p.bank
  p = { ...p, xp, stats, bank }
  return award(p, [...earned, ...streakBadges(p)])
}

export function applyDrill(prev: Profile, a: DrillAnswer, today: string): { profile: Profile; newBadges: string[] } {
  const p = updateStreak(prev, today)
  const stats = structuredClone(p.stats)
  const t = (stats.byType[a.type] ??= { right: 0, n: 0 })
  t.n++
  if (a.correct) t.right++
  const next: Profile = {
    ...p,
    stats,
    xp: p.xp + (a.correct ? XP_DRILL_RIGHT : 0),
    deck: recordAnswer(p.deck, a.spot, a.correct, today),
  }
  return award(next, streakBadges(next))
}

export function applyDrillFinished(
  prev: Profile,
  r: { score: number; total: number; daily: boolean },
  today: string,
): { profile: Profile; newBadges: string[] } {
  if (!r.daily) return { profile: prev, newBadges: [] }
  const p = updateStreak(prev, today)
  const stats = { ...p.stats, dailyCount: p.stats.dailyCount + 1 }
  const next = { ...p, stats, xp: p.xp + XP_DAILY }
  return award(next, [...(stats.dailyCount >= 10 ? ['daily-10'] : []), ...streakBadges(next)])
}
