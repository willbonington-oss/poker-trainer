import { seededRng, type Rng } from '../src/engine/cards'
import { applyAction, legalActions, startHand, type Action, type HandState } from '../src/engine/game'

export function makeSeats(stacks: number[]) {
  return stacks.map((stack, i) => ({ id: `p${i}`, name: `P${i}`, stack, isHuman: i === 0 }))
}

export function randomLegalAction(s: HandState, rng: Rng): Action {
  const l = legalActions(s)
  const r = rng()
  if (r < 0.15) return { type: 'fold' }
  if (r < 0.55) return l.canCheck ? { type: 'check' } : { type: 'call' }
  if (r < 0.9 && l.minBet <= l.maxBet) {
    const amt = Math.floor(l.minBet + rng() * (l.maxBet - l.minBet))
    return { type: l.canCheck && s.currentBet === 0 ? 'bet' : 'raise', amount: amt }
  }
  return { type: 'allin' }
}

/** Plays random hands and yields every state where someone is to act. */
export function* randomStates(count: number, seed = 7): Generator<HandState> {
  const rng = seededRng(seed)
  for (let h = 0; h < count; h++) {
    const n = 2 + Math.floor(rng() * 8)
    const stacks = Array.from({ length: n }, () => 20 + Math.floor(rng() * 400))
    let s = startHand(makeSeats(stacks), h % n, rng)
    let guard = 0
    while (s.street !== 'showdown' && guard++ < 500) {
      yield s
      s = applyAction(s, randomLegalAction(s, rng))
    }
  }
}
