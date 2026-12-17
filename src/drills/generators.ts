import { cardToString, newDeck, shuffle, type Card, type Rng } from '../engine/cards'
import { evaluate } from '../engine/evaluate'
import type { Action } from '../engine/game'
import { makeSpotState } from '../engine/spot'
import { gradeDecision } from '../coach/grade'
import { facingRaiseChart, handCode, openChart, positionOf, POSITION_NAMES, type Mode, type Position } from '../coach/ranges'
import { potOdds, strengthOf, type StrengthCat } from '../coach/strength'

export type DrillType = 'preflop' | 'hand-strength' | 'bet-sizing' | 'postflop' | 'odds'
export const DRILL_TYPES: DrillType[] = ['preflop', 'hand-strength', 'bet-sizing', 'postflop', 'odds']
export const DRILL_NAMES: Record<DrillType, string> = {
  preflop: 'Before the flop',
  'hand-strength': 'Best hand',
  'bet-sizing': 'Bet sizing',
  postflop: 'After the flop',
  odds: 'Odds and outs',
}

export interface Spot {
  id: string
  type: DrillType
  prompt: string
  hole: Card[]
  board: Card[]
  position?: Position
  pot?: number
  toCall?: number
  /** Other hands to show, for best-hand drills. */
  hands?: { label: string; cards: Card[] }[]
  options: { id: string; label: string }[]
  correct: string[]
  explanation: string
}

const cs = (cards: Card[]) => cards.map(cardToString).join('')
const pick = <T,>(arr: T[], rng: Rng) => arr[Math.floor(rng() * arr.length)]

function deal(rng: Rng, n: number, avoid: Card[] = []): Card[] {
  const dead = new Set(avoid.map(cardToString))
  return shuffle(newDeck().filter((c) => !dead.has(cardToString(c))), rng).slice(0, n)
}

export function generateSpot(type: DrillType, rng: Rng, mode: Mode): Spot {
  switch (type) {
    case 'preflop':
      return preflopSpot(rng, mode)
    case 'hand-strength':
      return bestHandSpot(rng)
    case 'bet-sizing':
      return betSizingSpot(rng)
    case 'postflop':
      return postflopSpot(rng, mode)
    case 'odds':
      return rng() < 0.5 ? outsSpot(rng) : potOddsSpot(rng)
  }
}

function preflopSpot(rng: Rng, mode: Mode): Spot {
  const tableSize = pick([6, 6, 9], rng)
  const heroSeat = 1 + Math.floor(rng() * (tableSize - 1))
  const button = 0
  let pos = positionOf(heroSeat, button, tableSize)
  const facingRaise = pos !== 'BB' && rng() < 0.35 && pos !== 'UTG'
  const hole = deal(rng, 2)
  const code = handCode(hole)
  if (pos === 'BB' && !facingRaise) pos = 'SB'
  const seat = pos === 'SB' ? 1 : heroSeat
  const state = makeSpotState({ tableSize, heroSeat: seat, button, hole, board: [], facingBet: facingRaise ? 6 : undefined })
  const chart = facingRaise ? facingRaiseChart(pos, mode) : openChart(pos, mode)
  const want = chart[code]
  const options = facingRaise
    ? [
        { id: 'fold', label: 'Fold' },
        { id: 'call', label: 'Call 6' },
        { id: 'raise', label: 'Re-raise to 18' },
      ]
    : [
        { id: 'fold', label: 'Fold' },
        { id: 'call', label: 'Call 2' },
        { id: 'raise', label: 'Raise to 6' },
      ]
  const act: Action = want === 'raise' ? { type: 'raise', amount: facingRaise ? 18 : 6 } : { type: want }
  const g = gradeDecision(state, seat, act, mode)
  return {
    id: `pre-${pos}-${facingRaise ? 'r' : 'o'}-${cs(hole)}`,
    type: 'preflop',
    prompt: facingRaise
      ? `You are on the ${POSITION_NAMES[pos]} with ${code}. A player raises to 6. What do you do?`
      : `Everyone folds to you on the ${POSITION_NAMES[pos]}. You have ${code}. What do you do?`,
    hole,
    board: [],
    position: pos,
    options,
    correct: [want],
    explanation: g.reason,
  }
}

function bestHandSpot(rng: Rng): Spot {
  const cards = deal(rng, 11)
  const board = cards.slice(0, 5)
  const labels = ['Hand A', 'Hand B', 'Hand C']
  const hands = labels.map((label, k) => ({ label, cards: cards.slice(5 + k * 2, 7 + k * 2) }))
  const values = hands.map((h) => evaluate([...h.cards, ...board]))
  const best = Math.max(...values.map((v) => v.score))
  const winners = hands.filter((_, k) => values[k].score === best)
  const options = hands.map((h, k) => ({ id: `h${k}`, label: h.label }))
  const correct = values.map((v, k) => (v.score === best ? `h${k}` : '')).filter(Boolean)
  const detail = hands.map((h, k) => `${h.label}: ${values[k].name}`).join('. ')
  return {
    id: `best-${cs(cards)}`,
    type: 'hand-strength',
    prompt: 'Which hand wins on this board?',
    hole: [],
    board,
    hands,
    options,
    correct,
    explanation: `${winners.length > 1 ? 'They tie' : `${winners[0].label} wins`}. ${detail}.`,
  }
}

const SIZE_OPTIONS = [
  { id: 'check', label: 'Check' },
  { id: '0.33', label: '1/3 pot' },
  { id: '0.5', label: '1/2 pot' },
  { id: '0.75', label: '3/4 pot' },
  { id: '1', label: 'Pot' },
  { id: '2', label: '2x pot' },
]

const SIZE_ANSWER: Record<StrengthCat, { ids: string[]; why: string }> = {
  monster: { ids: ['0.5', '0.75', '1'], why: 'With a monster, bet a good size so worse hands pay you. Half to full pot works. Twice the pot scares them away.' },
  strong: { ids: ['0.5', '0.75'], why: 'A strong hand wants value. Half to three-quarters of the pot gets called by worse hands without risking too much.' },
  medium: { ids: ['check', '0.33'], why: 'A medium hand wins at showdown but does not love a big pot. Check, or bet small.' },
  draw: { ids: ['0.33', '0.5', 'check'], why: 'A draw can bet small to win now or check to see a free card. Big bets risk too much.' },
  weak: { ids: ['check'], why: 'A weak hand should check. Betting only gets called by better hands.' },
  air: { ids: ['check', '0.33'], why: 'With nothing, check, or try a small bluff. Big bluffs lose a lot when someone calls.' },
}

function betSizingSpot(rng: Rng): Spot {
  const want: StrengthCat = pick(['monster', 'strong', 'strong', 'medium', 'draw', 'weak', 'air'], rng)
  let hole: Card[] = []
  let board: Card[] = []
  let st = strengthOf(deal(rng, 2), deal(rng, 3))
  for (let tries = 0; tries < 400; tries++) {
    const cards = deal(rng, 2 + pick([3, 4], rng))
    hole = cards.slice(0, 2)
    board = cards.slice(2)
    st = strengthOf(hole, board)
    if (st.cat === want) break
  }
  const pot = pick([12, 20, 30, 40, 60], rng)
  const ans = SIZE_ANSWER[st.cat]
  return {
    id: `size-${cs(hole)}-${cs(board)}-${pot}`,
    type: 'bet-sizing',
    prompt: `You have ${st.label.toLowerCase()}. The pot is ${pot} and nobody has bet. What do you do?`,
    hole,
    board,
    pot,
    options: SIZE_OPTIONS,
    correct: ans.ids,
    explanation: ans.why,
  }
}

function postflopSpot(rng: Rng, mode: Mode): Spot {
  const cards = deal(rng, 2 + pick([3, 3, 4, 5], rng))
  const hole = cards.slice(0, 2)
  const board = cards.slice(2)
  const pot = pick([20, 30, 40], rng)
  const facing = rng() < 0.6 ? Math.round(pot * pick([0.33, 0.5, 0.75, 1], rng)) : 0
  const villain = rng() < 0.3 ? ['lou'] : ['sam']
  const state = makeSpotState({ tableSize: 6, heroSeat: 0, button: 0, hole, board, pot: pot + facing, facingBet: facing, villainBotIds: villain })
  const total = pot + facing
  const actions: { id: string; label: string; action: Action }[] = facing
    ? [
        { id: 'fold', label: 'Fold', action: { type: 'fold' } },
        { id: 'call', label: `Call ${facing}`, action: { type: 'call' } },
        { id: 'raise', label: `Raise to ${facing * 3}`, action: { type: 'raise', amount: facing * 3 } },
      ]
    : [
        { id: 'check', label: 'Check', action: { type: 'check' } },
        { id: 'bet', label: `Bet ${Math.round(total / 2)}`, action: { type: 'bet', amount: Math.round(total / 2) } },
      ]
  const graded = actions.map((a) => ({ ...a, g: gradeDecision(state, 0, a.action, mode) }))
  let correct = graded.filter((a) => a.g.grade === 'great').map((a) => a.id)
  if (!correct.length) correct = graded.filter((a) => a.g.grade === 'ok').map((a) => a.id)
  if (!correct.length) correct = [graded[0].id]
  const best = graded.find((a) => a.id === correct[0])!
  const st = strengthOf(hole, board)
  const opp = villain[0] === 'lou' ? 'Loose Lou' : 'Solid Sam'
  return {
    id: `post-${cs(hole)}-${cs(board)}-${pot}-${facing}-${villain[0]}`,
    type: 'postflop',
    prompt: facing
      ? `You have ${st.label.toLowerCase()}. ${opp} bets ${facing} into ${pot}. What do you do?`
      : `You have ${st.label.toLowerCase()}. The pot is ${pot}. ${opp} checks to you. What do you do?`,
    hole,
    board,
    pot: total,
    toCall: facing,
    options: actions.map(({ id, label }) => ({ id, label })),
    correct,
    explanation: best.g.reason,
  }
}

function outsSpot(rng: Rng): Spot {
  let hole: Card[] = []
  let board: Card[] = []
  let outs = 0
  for (let tries = 0; tries < 2000; tries++) {
    const cards = deal(rng, 5)
    hole = cards.slice(0, 2)
    board = cards.slice(2)
    const st = strengthOf(hole, board)
    if (st.cat === 'draw' && [4, 8, 9, 15].includes(st.outs)) {
      outs = st.outs
      break
    }
  }
  if (!outs) {
    hole = [{ rank: 14, suit: 'h' }, { rank: 5, suit: 'h' }]
    board = [{ rank: 13, suit: 'h' }, { rank: 8, suit: 'h' }, { rank: 2, suit: 'c' }]
    outs = 9
  }
  const label = strengthOf(hole, board).label
  const options = [4, 8, 9, 15].map((n) => ({ id: String(n), label: `${n} outs` }))
  return {
    id: `outs-${cs(hole)}-${cs(board)}`,
    type: 'odds',
    prompt: 'How many outs do you have? (Cards that would give you the best hand.)',
    hole,
    board,
    options,
    correct: [String(outs)],
    explanation: `${label}: ${outs} outs. ${outs === 9 ? 'A flush draw has 13 cards of the suit minus the 4 you can see.' : outs === 8 ? 'An open-ended straight draw can hit at either end: 4 cards each.' : outs === 4 ? 'A gutshot needs one exact rank: 4 cards.' : 'A flush draw (9) plus a straight draw (8), minus 2 counted twice.'} With two cards to come that is roughly ${outs * 4}% (outs x 4).`,
  }
}

function potOddsSpot(rng: Rng): Spot {
  const pot = pick([20, 30, 40, 60], rng)
  const frac = pick([0.33, 0.5, 0.75, 1], rng)
  const bet = Math.round(pot * frac)
  const need = potOdds(bet, pot + bet)
  const answers = [17, 20, 25, 30, 33, 40]
  const nearest = answers.reduce((a, b) => (Math.abs(b / 100 - need) < Math.abs(a / 100 - need) ? b : a))
  const pickOpts = [...new Set([nearest, ...shuffle(answers.filter((a) => a !== nearest), rng).slice(0, 3)])].sort((a, b) => a - b)
  return {
    id: `odds-${pot}-${bet}`,
    type: 'odds',
    prompt: `The pot is ${pot}. Your opponent bets ${bet}. How often do you need to win to call?`,
    hole: [],
    board: [],
    pot: pot + bet,
    toCall: bet,
    options: pickOpts.map((n) => ({ id: String(n), label: `${n}%` })),
    correct: [String(nearest)],
    explanation: `You call ${bet} to win ${pot + bet} (the pot plus their bet). ${bet} divided by ${pot + 2 * bet} (everything in the middle after you call) is about ${Math.round(need * 100)}%. If you win more often than that, calling makes money.`,
  }
}
