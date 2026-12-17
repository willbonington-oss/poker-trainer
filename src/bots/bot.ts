import type { Rng } from '../engine/cards'
import { legalActions, type Action, type HandState } from '../engine/game'
import { handCode, handScore } from '../coach/ranges'
import { potOdds, strengthOf, type StrengthCat } from '../coach/strength'
import type { Personality } from './personalities'

const VALUE: Record<StrengthCat, number> = { monster: 1, strong: 0.8, medium: 0.55, draw: 0.45, weak: 0.3, air: 0.1 }

export function botDecide(s: HandState, seat: number, p: Personality, rng: Rng): Action {
  const me = s.seats[seat]
  const l = legalActions(s)
  const toCall = l.callAmount
  const st = strengthOf(me.hole, s.board)

  const passive = (): Action => (l.canCheck ? { type: 'check' } : { type: 'fold' })
  const call = (): Action => (l.canCheck ? { type: 'check' } : { type: 'call' })
  const raiseTo = (target: number): Action => {
    if (!l.canRaise) return call()
    let amt = Math.round(Math.max(l.minBet, Math.min(target, l.maxBet)))
    // Tom never shoves without a real hand
    if (amt >= l.maxBet && p.id === 'tom' && st.cat !== 'monster' && st.cat !== 'strong') {
      amt = Math.min(l.maxBet - 1, amt)
      if (amt < l.minBet) return passive()
    }
    return { type: s.currentBet === 0 ? 'bet' : 'raise', amount: amt }
  }

  if (s.street === 'preflop') {
    const score = handScore(handCode(me.hole))
    const raised = s.currentBet > s.bigBlind
    const need = 12 - p.looseness * 8 + (raised ? 2.5 - p.looseness * 1.5 : 0)
    if (score >= need) {
      const premium = score >= 12
      if (rng() < p.aggression * (premium ? 1.3 : 0.7)) {
        const mult = p.id === 'max' ? 4 : 3
        return raiseTo(Math.max(s.currentBet, s.bigBlind) * mult)
      }
      return call()
    }
    if (!raised && rng() < p.looseness * 0.35 && toCall <= s.bigBlind) return call()
    return passive()
  }

  const v = VALUE[st.cat]
  const pot = Math.max(s.pot, 1)
  if (toCall === 0) {
    if (v >= 0.75 && rng() < p.aggression + 0.3) return raiseTo(pot * (0.5 + rng() * 0.25 + (p.id === 'max' ? 0.4 : 0)))
    if ((st.cat === 'air' || st.cat === 'draw') && rng() < p.bluff) return raiseTo(pot * (0.4 + rng() * 0.3))
    if (st.cat === 'medium' && rng() < p.aggression * 0.3) return raiseTo(pot * 0.4)
    return { type: 'check' }
  }

  const odds = potOdds(toCall, s.pot)
  const betFrac = s.currentBet / Math.max(1, s.pot - s.currentBet)
  if (st.cat === 'monster' && rng() < p.aggression) return raiseTo(s.currentBet * 3)
  if (st.cat === 'air' && rng() < p.bluff * 0.25) return raiseTo(s.currentBet * 2.5)
  if (st.cat === 'draw') {
    const chance = (st.outs * (s.board.length === 3 ? 4 : 2)) / 100
    return chance + p.looseness * 0.1 >= odds ? call() : passive()
  }
  let threshold = 0.5 - p.looseness * 0.3
  if (betFrac >= 0.75) threshold += 0.1 + p.foldToBet * 0.15
  return v >= threshold ? call() : passive()
}
