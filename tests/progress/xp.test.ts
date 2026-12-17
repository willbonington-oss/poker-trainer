import { describe, expect, it } from 'vitest'
import { applyDrill, applyDrillFinished, applyHand, levelFor, updateStreak } from '../../src/progress/xp'
import { defaultProfile } from '../../src/progress/store'
import { isoWeek, overBetRate } from '../../src/progress/stats'
import type { HandSummary, Decision } from '../../src/ui/screens/Table'
import type { Spot } from '../../src/drills/generators'

const dec = (over: Partial<Decision>): Decision => ({ street: 'flop', action: { type: 'bet', amount: 10 }, grade: 'great', reason: 'r', ...over })
const hand = (decisions: Decision[], net = 0, won = false): HandSummary => ({ decisions, net, won })
const spot: Spot = { id: 'x', type: 'odds', prompt: 'p', hole: [], board: [], options: [{ id: 'a', label: 'a' }], correct: ['a'], explanation: 'e' }

describe('xp and levels', () => {
  it('awards xp for grades and the daily drill', () => {
    let p = defaultProfile()
    p = applyHand(p, hand([dec({ grade: 'great' }), dec({ grade: 'ok' }), dec({ grade: 'mistake' })]), '2026-12-17').profile
    expect(p.xp).toBe(14)
    p = applyDrillFinished(p, { score: 10, total: 15, daily: true }, '2026-12-17').profile
    expect(p.xp).toBe(64)
  })
  it('names levels', () => {
    expect(levelFor(0).name).toBe('Fish')
    expect(levelFor(650).name).toBe('Regular')
    expect(levelFor(650).next).toBe(1500)
    expect(levelFor(5000)).toEqual({ name: 'Shark', next: null, floor: 4000 })
  })
})

describe('streaks', () => {
  it('same day no change, next day +1, gap resets to 1', () => {
    let p = { ...defaultProfile(), streak: 3, lastActive: '2026-12-16' }
    expect(updateStreak(p, '2026-12-16').streak).toBe(3)
    p = updateStreak(p, '2026-12-17')
    expect(p.streak).toBe(4)
    expect(updateStreak(p, '2026-12-20').streak).toBe(1)
  })
})

describe('badges', () => {
  it('right-sized comes on the 20th good bet in a row and a too-big resets it', () => {
    let p = defaultProfile()
    for (let i = 0; i < 19; i++) {
      const r = applyHand(p, hand([dec({ betVerdict: 'good' })]), '2026-12-17')
      expect(r.newBadges).not.toContain('right-sized')
      p = r.profile
    }
    p = applyHand(p, hand([dec({ betVerdict: 'too-big', grade: 'mistake' })]), '2026-12-17').profile
    for (let i = 0; i < 19; i++) p = applyHand(p, hand([dec({ betVerdict: 'good' })]), '2026-12-17').profile
    const r = applyHand(p, hand([dec({ betVerdict: 'good' })]), '2026-12-17')
    expect(r.newBadges).toContain('right-sized')
  })
  it('first win and disciplined fold', () => {
    const r = applyHand(defaultProfile(), hand([dec({ action: { type: 'fold' }, disciplinedFold: true, handCat: 'medium' })], 10, true), '2026-12-17')
    expect(r.newBadges).toEqual(expect.arrayContaining(['first-win', 'disciplined-fold']))
    expect(applyHand(r.profile, hand([], 5, true), '2026-12-17').newBadges).not.toContain('first-win')
  })
})

describe('stats', () => {
  it('over-bet rate per ISO week', () => {
    let p = defaultProfile()
    p = applyHand(p, hand([dec({ betVerdict: 'good' }), dec({ betVerdict: 'too-big' }), dec({ betVerdict: 'big' }), dec({ betVerdict: 'good' })]), '2026-12-17').profile
    p = applyHand(p, hand([dec({ betVerdict: 'good' })]), '2026-12-24').profile
    expect(isoWeek('2026-12-17')).toBe('2026-W51')
    expect(overBetRate(p.stats, '2026-W51')).toBe(0.5)
    expect(overBetRate(p.stats, '2026-W52')).toBe(0)
    expect(overBetRate(p.stats, '2026-W40')).toBeNull()
  })
  it('drill answers update accuracy and the mistake deck', () => {
    let p = applyDrill(defaultProfile(), { type: 'odds', correct: false, spotId: 'x', spot }, '2026-12-17').profile
    expect(p.stats.byType.odds).toEqual({ right: 0, n: 1 })
    expect(p.deck).toHaveLength(1)
    p = applyDrill(p, { type: 'odds', correct: true, spotId: 'y', spot: { ...spot, id: 'y' } }, '2026-12-17').profile
    expect(p.stats.byType.odds).toEqual({ right: 1, n: 2 })
    expect(p.xp).toBe(6)
  })
})
