import type { Street } from '../engine/game'
import type { StrengthCat } from './strength'

export type BetVerdict = 'good' | 'big' | 'too-big'

export interface BetArgs {
  /** Total chips this street after the bet (bet or raise to). */
  amount: number
  /** Pot before the bet, including any bet being faced. */
  pot: number
  cat: StrengthCat
  street: Street
  isAllIn: boolean
  opponents: number
  /** The bet being faced: preflop the current bet (big blind if unopened), postflop the bet to raise (0 or undefined if none). */
  facing?: number
  /** Big blind, the smallest sensible bet. Defaults to 2 chips. */
  bigBlind?: number
  /** How to write amounts in advice, e.g. as pounds. Defaults to plain numbers. */
  fmt?: (n: number) => string
}

export interface BetRating {
  verdict: BetVerdict
  reason: string
  suggested: number
  fraction: number
}

const SIZES: [number, string][] = [
  [0.25, '1/4 pot'],
  [0.33, '1/3 pot'],
  [0.5, '1/2 pot'],
  [0.66, '2/3 pot'],
  [0.75, '3/4 pot'],
  [1, 'pot'],
  [1.5, '1.5x pot'],
  [2, '2x pot'],
  [3, '3x pot'],
]

export function sizeLabel(amount: number, pot: number, fmt: (n: number) => string = String): string {
  if (pot <= 0) return fmt(amount)
  const f = amount / pot
  let best = SIZES[0]
  for (const s of SIZES) if (Math.abs(Math.log(f / s[0])) < Math.abs(Math.log(f / best[0]))) best = s
  return best[1]
}

const TARGET: Record<StrengthCat, number> = {
  monster: 0.66,
  strong: 0.66,
  medium: 0.33,
  draw: 0.5,
  weak: 0.33,
  air: 0.33,
}

const STRONG = (c: StrengthCat) => c === 'monster' || c === 'strong'

export function rateBet(a: BetArgs): BetRating {
  if (a.street === 'preflop') return ratePreflop(a)
  if (a.facing && a.facing > 0) return rateRaise(a, a.facing)
  const pot = Math.max(a.pot, 1)
  const fraction = a.amount / pot
  const fmt = a.fmt ?? String
  const step = Math.max(1, Math.floor((a.bigBlind ?? 2) / 2))
  const suggested = Math.max(a.bigBlind ?? 2, Math.round((pot * TARGET[a.cat]) / step) * step)
  const sug = `About ${fmt(suggested)} (${sizeLabel(suggested, pot)}) does the job.`
  if (a.isAllIn && fraction > 0.8 && !STRONG(a.cat) && a.cat !== 'draw') {
    return {
      verdict: 'too-big',
      fraction,
      suggested,
      reason: `All-in with a ${a.cat === 'air' ? 'hand that has nothing' : a.cat + ' hand'} risks your whole stack. Only better hands will call. ${sug}`,
    }
  }
  if (fraction > 1 && a.cat !== 'monster') {
    return {
      verdict: 'too-big',
      fraction,
      suggested,
      reason: `That is more than the pot. Worse hands fold and better hands call, so you win less and lose more. ${sug}`,
    }
  }
  if (fraction > 2.2 && a.cat === 'monster') {
    return {
      verdict: 'big',
      fraction,
      suggested,
      reason: `A huge bet scares off hands that would have paid you. ${sug}`,
    }
  }
  if (fraction > 0.8 && !STRONG(a.cat)) {
    return {
      verdict: 'big',
      fraction,
      suggested,
      reason: `Big bets need big hands. With this hand a smaller bet risks less. ${sug}`,
    }
  }
  return {
    verdict: 'good',
    fraction,
    suggested,
    reason: `${sizeLabel(a.amount, pot)} is a sensible size here.`,
  }
}

function ratePreflop(a: BetArgs): BetRating {
  const facing = Math.max(a.facing ?? a.bigBlind ?? 2, a.bigBlind ?? 2)
  const ratio = a.amount / facing
  const suggested = Math.round(facing * 3)
  const fraction = a.amount / Math.max(a.pot, 1)
  const sug = `Raise to about ${(a.fmt ?? String)(suggested)} (3 times the bet).`
  if (a.isAllIn && a.amount >= facing * 10 && a.cat !== 'monster') {
    return { verdict: 'too-big', fraction, suggested, reason: `Going all-in before the flop with this hand risks everything. ${sug}` }
  }
  if (ratio > 6 && a.cat !== 'monster') {
    return { verdict: 'too-big', fraction, suggested, reason: `That raise is far bigger than needed. Only better hands will call. ${sug}` }
  }
  if (ratio > 4.5) {
    return { verdict: 'big', fraction, suggested, reason: `A bit big. Players usually raise 2.5 to 3 times the bet. ${sug}` }
  }
  return { verdict: 'good', fraction, suggested, reason: 'A normal raise size.' }
}

function rateRaise(a: BetArgs, facing: number): BetRating {
  const fraction = a.amount / Math.max(a.pot, 1)
  if (!STRONG(a.cat) && a.cat !== 'draw') {
    return {
      verdict: a.isAllIn || a.amount > a.pot + facing ? 'too-big' : 'big',
      fraction,
      suggested: 0,
      reason: `Raising with a ${a.cat === 'air' ? 'hand that has nothing' : a.cat + ' hand'} only gets called by better hands. Calling or folding is usually better.`,
    }
  }
  const suggested = Math.round(facing * 3)
  const ratio = a.amount / facing
  if (ratio > 5 && a.cat !== 'monster') {
    return { verdict: 'too-big', fraction, suggested, reason: `That raise is far bigger than needed. Raise to about ${(a.fmt ?? String)(suggested)} (3 times their bet).` }
  }
  if (ratio > 4.5) {
    return { verdict: 'big', fraction, suggested, reason: `A bit big. Raising to about 3 times their bet (${(a.fmt ?? String)(suggested)}) is enough.` }
  }
  return { verdict: 'good', fraction, suggested, reason: 'A sensible raise size.' }
}
