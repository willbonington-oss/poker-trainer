import type { Action, HandState } from '../engine/game'
import { rateBet, sizeLabel, type BetRating } from './betSizing'
import { facingRaiseChart, handCode, openChart, positionOf, POSITION_NAMES, type Mode } from './ranges'
import { potOdds, strengthOf, type StrengthCat } from './strength'

export type Grade = 'great' | 'ok' | 'mistake'

export interface GradeResult {
  grade: Grade
  reason: string
  better?: string
  bet?: BetRating
  /** True when this was a well-judged fold of a playable hand facing a big bet. */
  disciplinedFold?: boolean
}

const pct = (x: number) => `${Math.round(x * 100)}%`
const aOrAn = (code: string) => (/^[A8]/.test(code) ? 'an' : 'a')

function isAggressive(a: Action) {
  return a.type === 'bet' || a.type === 'raise' || a.type === 'allin'
}

/** Grades the action `seat` is about to take in state `s` (state before the action). */
export function gradeDecision(s: HandState, seat: number, action: Action, mode: Mode, fmt: (n: number) => string = String): GradeResult {
  const me = s.seats[seat]
  const toCall = Math.max(0, s.currentBet - me.committed)
  const maxTotal = me.stack + me.committed
  let act = action
  if (act.type === 'check' && toCall > 0) act = { type: 'call' }
  if (act.type === 'allin') act = { type: maxTotal > s.currentBet ? 'raise' : 'call', amount: maxTotal }
  const isAllIn = action.type === 'allin' || (isAggressive(act) && (act.amount ?? 0) >= maxTotal)

  const result = s.street === 'preflop' ? gradePreflop(s, seat, act, mode) : gradePostflop(s, seat, act, toCall)

  // Bet sizing overlay
  if (isAggressive(act)) {
    const cat = strengthOf(me.hole, s.board).cat
    const amount = Math.min(act.amount ?? maxTotal, maxTotal)
    const bet = rateBet({
      amount,
      pot: s.pot,
      cat,
      street: s.street,
      isAllIn,
      opponents: s.seats.filter((x) => !x.folded).length - 1,
      facing: s.street === 'preflop' ? Math.max(s.currentBet, s.bigBlind) : s.currentBet,
      bigBlind: s.bigBlind,
      fmt,
    })
    result.bet = bet
    const verb = s.currentBet > 0 || s.street === 'preflop' ? 'Raise to' : 'Bet'
    if (bet.verdict === 'too-big') {
      if (result.grade !== 'mistake') {
        // Right action, wrong size
        result.reason = `Right idea, wrong size. ${bet.reason}`
        if (bet.suggested > 0) result.better = `${verb} ${fmt(bet.suggested)}`
      }
      // A wrong action keeps its own reason and its own "better" (fold, call or check)
      result.grade = 'mistake'
    } else if (bet.verdict === 'big' && result.grade === 'great') {
      result.grade = 'ok'
      result.reason = `${result.reason} ${bet.reason}`
    }
  }
  return result
}

function gradePreflop(s: HandState, seat: number, act: Action, mode: Mode): GradeResult {
  const me = s.seats[seat]
  const code = handCode(me.hole)
  const pos = positionOf(seat, s.button, s.seats.length)
  const where = POSITION_NAMES[pos]
  const raised = s.currentBet > s.bigBlind
  const agg = isAggressive(act)

  if (!raised) {
    const chart = openChart(pos, mode)
    const want = chart[code]
    if (pos === 'BB' && act.type === 'check') {
      return { grade: 'great', reason: `Free look at the flop from the Big Blind with ${code}.` }
    }
    if (want === 'raise') {
      if (agg) return { grade: 'great', reason: `${code} is a good hand to raise from the ${where}.` }
      if (act.type === 'call') return { grade: 'ok', reason: `${code} is strong enough to raise from the ${where}. Raising wins more than just calling.`, better: 'Raise' }
      return { grade: 'mistake', reason: `${code} is a good hand from the ${where}. Folding it gives up a profitable spot.`, better: 'Raise' }
    }
    if (act.type === 'fold') {
      return { grade: 'great', reason: `${code} is too weak to play from the ${where}. Folding saves chips.` }
    }
    const late = pos === 'BTN' || pos === 'CO' || pos === 'SB'
    return {
      grade: 'mistake',
      reason: `${code} is too weak to ${agg ? 'open' : 'play'} from ${pos === 'UTG' || pos === 'UTG1' ? '' : 'the '}${where}.${late ? '' : ' Many players act after you, so someone often has a better hand.'}`,
      better: 'Fold',
    }
  }

  const chart = facingRaiseChart(pos, mode)
  const want = chart[code]
  if (want === 'raise') {
    if (agg) return { grade: 'great', reason: `${code} is strong enough to re-raise. Make them pay to see a flop.` }
    if (act.type === 'call') return { grade: 'ok', reason: `Calling is fine, but ${code} is strong enough to re-raise.`, better: 'Re-raise' }
    return { grade: 'mistake', reason: `${code} is one of the best hands. Never fold it to one raise.`, better: 'Re-raise' }
  }
  if (want === 'call') {
    if (act.type === 'call') return { grade: 'great', reason: `${code} plays well enough to call a raise from the ${where}.` }
    if (act.type === 'fold') return { grade: 'ok', reason: `Folding is safe, but ${code} can call a raise from the ${where}.`, better: 'Call' }
    return { grade: 'ok', reason: `Re-raising with ${code} is a bit loose. Calling is the simple play.`, better: 'Call' }
  }
  if (act.type === 'fold') return { grade: 'great', reason: `Good fold. ${aOrAn(code) === 'an' ? 'An' : 'A'} ${code} does not play well against a raise.` }
  return { grade: 'mistake', reason: `${code} is too weak to play against a raise from the ${where}. The raiser usually has you beaten.`, better: 'Fold' }
}

function drawChance(outs: number, boardLen: number): number {
  if (boardLen >= 5) return 0
  return Math.min(1, (outs * (boardLen === 3 ? 4 : 2)) / 100)
}

function gradePostflop(s: HandState, seat: number, act: Action, toCall: number): GradeResult {
  const me = s.seats[seat]
  const st = strengthOf(me.hole, s.board)
  const cat: StrengthCat = st.cat
  const live = s.seats.filter((x, i) => i !== seat && !x.folded)
  const vsLou = live.some((x) => x.botId === 'lou')
  const what = st.label.toLowerCase()

  if (toCall > 0) {
    const odds = potOdds(toCall, s.pot)
    const betFrac = s.currentBet / Math.max(1, s.pot - s.currentBet)
    const bigBet = betFrac >= 0.75
    const chance = drawChance(st.outs, s.board.length)
    if (act.type === 'fold') {
      if (cat === 'monster' || cat === 'strong')
        return { grade: 'mistake', reason: `You have ${what}. That is too strong to fold to a ${sizeLabel(s.currentBet, s.pot - s.currentBet)} bet.`, better: 'Call' }
      if (cat === 'medium')
        return bigBet
          ? { grade: 'great', reason: `Disciplined fold. ${st.label} is not strong enough for a big bet.`, disciplinedFold: true }
          : { grade: 'ok', reason: `${st.label} can usually call a small bet. You need to win ${pct(odds)} of the time.`, better: 'Call' }
      if (cat === 'draw')
        return chance >= odds
          ? { grade: 'mistake', reason: `Your draw hits about ${pct(chance)} of the time and you only need ${pct(odds)}. The price is right to call.`, better: 'Call' }
          : { grade: 'great', reason: `Your draw hits about ${pct(chance)} but you need ${pct(odds)}. Too expensive, so folding is right.` }
      return { grade: 'great', reason: `${st.label}. Folding to a bet saves chips.`, disciplinedFold: bigBet && cat === 'weak' }
    }
    if (act.type === 'call') {
      if (cat === 'monster') return { grade: 'ok', reason: `${st.label} is very strong. Raising builds a bigger pot.`, better: 'Raise' }
      if (cat === 'strong') return { grade: 'great', reason: `${st.label} is ahead of most hands that bet. Calling is good.` }
      if (cat === 'medium')
        return bigBet
          ? { grade: 'ok', reason: `${st.label} against a big bet is borderline. You need to win ${pct(odds)} of the time.` }
          : { grade: 'great', reason: `${st.label} is good enough to call a small bet.` }
      if (cat === 'draw')
        return chance >= odds - 0.05
          ? { grade: 'great', reason: `Your draw hits about ${pct(chance)} and you need ${pct(odds)}. Good call.` }
          : { grade: 'mistake', reason: `Your draw hits about ${pct(chance)} but you need ${pct(odds)}. Too expensive.`, better: 'Fold' }
      if (cat === 'weak' && betFrac <= 0.4) return { grade: 'ok', reason: `A small bet, so a cheap call with ${what} is OK.` }
      return { grade: 'mistake', reason: `${st.label} rarely wins here. You need to win ${pct(odds)} of the time.`, better: 'Fold' }
    }
    // raise
    if (cat === 'monster' || cat === 'strong') return { grade: 'great', reason: `${st.label}. Raising gets more chips in while you are ahead.` }
    if (cat === 'draw')
      return vsLou
        ? { grade: 'mistake', reason: 'Loose Lou calls too much, so raising with a draw rarely makes him fold. Just call.', better: 'Call' }
        : { grade: 'ok', reason: 'A raise with a draw can work: they might fold, and you can still hit.' }
    return { grade: 'mistake', reason: `Raising with ${what} only gets called by better hands.`, better: cat === 'medium' ? 'Call' : 'Fold' }
  }

  // No bet to face
  if (act.type === 'check' || act.type === 'call' || act.type === 'fold') {
    if (act.type === 'fold') return { grade: 'mistake', reason: 'You can check for free. Never fold when checking costs nothing.', better: 'Check' }
    if (cat === 'monster' || cat === 'strong') return { grade: 'ok', reason: `${st.label} is strong. Betting gets value from worse hands.`, better: 'Bet' }
    return { grade: 'great', reason: `${st.label}. Checking keeps the pot small.` }
  }
  if (cat === 'monster' || cat === 'strong') return { grade: 'great', reason: `${st.label}. Betting gets value from worse hands.` }
  if (cat === 'medium') return { grade: 'ok', reason: `${st.label} is fine to bet small, but checking is often better.` }
  if (cat === 'draw')
    return vsLou
      ? { grade: 'ok', reason: 'Loose Lou calls too much, so betting a draw is mostly for value if you hit. Checking is fine.' }
      : { grade: 'great', reason: 'Betting a draw gives you two ways to win: they fold now, or you hit later.' }
  if (vsLou) return { grade: 'mistake', reason: 'Loose Lou calls too much, so bluffs lose money against him. Check and give up.', better: 'Check' }
  return { grade: 'ok', reason: 'A small bluff can work, but it is risky with nothing. Checking is safer.', better: 'Check' }
}
