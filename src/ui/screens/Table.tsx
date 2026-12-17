import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { botDecide } from '../../bots/bot'
import { PERSONALITIES, type BotId } from '../../bots/personalities'
import type { BetVerdict } from '../../coach/betSizing'
import { rangeFromActions } from '../../coach/equity'
import { gradeDecision, type Grade, type GradeResult } from '../../coach/grade'
import { positionOf } from '../../coach/ranges'
import { potOdds, strengthOf } from '../../coach/strength'
import { rankChar, type Card } from '../../engine/cards'
import { evaluate } from '../../engine/evaluate'
import { applyAction, legalActions, type Action, type Street } from '../../engine/game'
import { ChipTray } from '../components/ChipTray'
import { ChipStack } from '../components/ChipStack'
import { GradeBadge } from '../components/GradeBadge'
import { PlayingCard } from '../components/PlayingCard'
import { PotPile } from '../components/PotPile'
import { StrengthMeter } from '../components/StrengthMeter'
import { useEquity } from '../hooks/useEquity'
import { formatMoney, stakesFor } from '../../money/money'
import { createSession, nextHand, refillHuman, type Session } from '../session'
import type { Settings } from '../settings'
import { playSound } from '../sound'

export interface Decision {
  street: Street
  action: Action
  grade: Grade
  reason: string
  better?: string
  betVerdict?: BetVerdict
  disciplinedFold?: boolean
  handCat?: string
  position?: string
}

export interface HandSummary {
  decisions: Decision[]
  /** Money won or lost this hand, in the table's units (pence). */
  net: number
  won: boolean
  /** Career hands move your bankroll; free play does not. */
  mode?: 'career' | 'free'
  bigBlind?: number
}

export interface TableProps {
  settings: Settings
  seed?: number
  button?: number
  botDelayMs?: number
  onHandFinished?: (summary: HandSummary) => void
  onExit?: () => void
  onSettingsChange?: (s: Settings) => void
  /** Buy-in in pence. When given, the table plays for pounds with blinds to match. */
  buyIn?: number
  mode?: 'career' | 'free'
  /** Career: whether your bankroll covers another buy-in after you go bust. */
  canRebuy?: boolean
}

const HERO = 0

function describe(a: Action, fmt: (n: number) => string = String): string {
  switch (a.type) {
    case 'fold':
      return 'Fold'
    case 'check':
      return 'Check'
    case 'call':
      return 'Call'
    case 'allin':
      return 'All-in'
    default:
      return `${a.type === 'bet' ? 'Bet' : 'Raise to'} ${fmt(a.amount ?? 0)}`
  }
}

/** Where a seat sits on the oval, in % of the felt. The hero (seat 0) is at the bottom. */
function seatXY(i: number, n: number) {
  const angle = Math.PI / 2 + (i * 2 * Math.PI) / n
  return { angle, x: 50 + 46 * Math.cos(angle), y: 50 + 43 * Math.sin(angle) }
}

const SUIT_SYMBOL = { s: '♠', h: '♥', d: '♦', c: '♣' } as const

function CardText({ card }: { card: Card }) {
  const r = rankChar(card.rank)
  const red = card.suit === 'h' || card.suit === 'd'
  return (
    <span className={`card-text ${red ? 'red' : ''}`}>
      {r === 'T' ? '10' : r}
      {SUIT_SYMBOL[card.suit]}
    </span>
  )
}

export function Table({ settings, seed, button, botDelayMs = 700, onHandFinished, onExit, onSettingsChange, buyIn, mode, canRebuy = true }: TableProps) {
  const money = buyIn !== undefined
  const fmt = money ? formatMoney : String
  const [session, setSession] = useState<Session>(() =>
    createSession({ tableSize: settings.tableSize, seed, button, ...(money ? { buyIn, blinds: stakesFor(buyIn!) } : {}) }),
  )
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [pending, setPending] = useState<{ action: Action; grade: GradeResult } | null>(null)
  const [lastBot, setLastBot] = useState<{ seat: number; text: string } | null>(null)
  const [fast, setFast] = useState(false)
  const reported = useRef(0)
  const hand = session.hand
  const n = session.players.length

  // Bots act on their turn
  useEffect(() => {
    if (!hand || hand.street === 'showdown') return
    const seat = hand.seats[hand.toAct]
    if (seat.isHuman) return
    const t = setTimeout(
      () => {
        const a = botDecide(hand, hand.toAct, PERSONALITIES[seat.botId as BotId], session.rng)
        setLastBot({ seat: hand.toAct, text: describe(a, money ? formatMoney : String) })
        playSound(a.type === 'fold' ? 'fold' : 'chip', settings.sound)
        setSession((s) => (s.hand === hand ? { ...s, hand: applyAction(hand, a) } : s))
      },
      fast ? 0 : botDelayMs,
    )
    return () => clearTimeout(t)
  }, [hand, botDelayMs, fast, settings.sound, session.rng, money])

  // Report a finished hand once
  useEffect(() => {
    if (!hand || hand.street !== 'showdown' || reported.current === session.handNo) return
    reported.current = session.handNo
    const net = hand.seats[HERO].stack - session.stacks[HERO]
    const won = net > 0
    if (won) playSound('win', settings.sound)
    onHandFinished?.({ decisions, net, won, mode, bigBlind: hand.bigBlind })
  }, [hand, session.handNo, session.stacks, decisions, onHandFinished, settings.sound, mode])

  const me = hand?.seats[HERO]
  const heroTurn = !!hand && hand.street !== 'showdown' && hand.toAct === HERO
  const heroIn = !!me && !me.folded
  const legal = heroTurn ? legalActions(hand!) : null
  const strength = me && heroIn ? strengthOf(me.hole, hand!.board) : null

  const opponents = useMemo(() => {
    if (!hand) return []
    return hand.seats
      .map((s, i) => ({ s, i }))
      .filter(({ s, i }) => i !== HERO && !s.folded)
      .map(({ i }) => rangeFromActions(hand.history, i, n, hand.button))
  }, [hand, n])
  const eq = useEquity(
    settings.showWinChance && hand && heroIn && hand.street !== 'showdown' && opponents.length
      ? { hole: me!.hole, board: hand.board, opponents }
      : null,
  )

  // Your bet starts empty each turn; you build it by tapping chips.
  const [betState, setBetState] = useState({ key: '', value: 0 })
  const turnKey = hand ? `${session.handNo}-${hand.history.length}` : ''
  const bet = betState.key === turnKey ? betState.value : 0
  const setBet = (v: number) => setBetState({ key: turnKey, value: v })

  function commit(action: Action, g: GradeResult) {
    if (!hand) return
    setDecisions((d) => [
      ...d,
      {
        street: hand.street,
        action,
        grade: g.grade,
        reason: g.reason,
        better: g.better,
        betVerdict: g.bet?.verdict,
        disciplinedFold: g.disciplinedFold,
        handCat: strength?.cat,
        position: positionOf(HERO, hand.button, n),
      },
    ])
    setPending(null)
    playSound(action.type === 'fold' ? 'fold' : action.type === 'check' ? 'card' : 'chip', settings.sound)
    setSession((s) => ({ ...s, hand: s.hand ? applyAction(s.hand, action) : s.hand }))
  }

  function act(action: Action) {
    if (!hand || !heroTurn) return
    const g = gradeDecision(hand, HERO, action, settings.grading, fmt)
    if (settings.coachMode && g.grade === 'mistake') {
      setPending({ action, grade: g })
      return
    }
    commit(action, g)
  }

  function next() {
    setDecisions([])
    setLastBot(null)
    setFast(false)
    setSession((s) => nextHand(s))
  }

  if (!hand) {
    return (
      <div className="screen table-screen">
        <div className="refill">
          <h2>You are out of chips</h2>
          {canRebuy ? (
            <>
              <p>{mode === 'career' ? `Buy in again for ${fmt(session.buyIn)} from your bankroll.` : `Take a free refill of ${fmt(session.buyIn)} and keep practising.`}</p>
              <button className="btn btn-gold" onClick={() => setSession((s) => refillHuman(s))}>
                {mode === 'career' ? `Buy in for ${fmt(session.buyIn)}` : 'Refill chips'}
              </button>
            </>
          ) : (
            <p>Your bankroll cannot cover another {fmt(session.buyIn)} buy-in. Pick a smaller table.</p>
          )}
          {onExit && (
            <button className="btn btn-ghost" onClick={onExit}>
              Back to home
            </button>
          )}
        </div>
      </div>
    )
  }

  const showdown = hand.street === 'showdown'
  const toCall = legal?.callAmount ?? 0

  return (
    <div className="screen table-screen">
      <header className="table-top">
        {onExit && (
          <button className="btn-link" onClick={onExit}>
            Home
          </button>
        )}
        <span className="table-info">
          {mode === 'free' ? 'Free play · ' : mode === 'career' ? 'Career · ' : ''}Blinds {fmt(session.blinds.sb)}/{fmt(session.blinds.bb)}
        </span>
      </header>

      <div className="felt-wrap">
        <div className="felt" role="region" aria-label="Poker table">
          <div className="felt-centre">
            <div className="board" aria-label="Board">
              {[0, 1, 2, 3, 4].map((k) => (
                <div key={k} className="board-slot">
                  {hand.board[k] && <PlayingCard card={hand.board[k]} size="md" />}
                </div>
              ))}
            </div>
            <div className="pot-row">
              {!showdown && <PotPile pot={hand.pot} bigBlind={hand.bigBlind} />}
              <div className="pot">
                Pot <span className="num">{fmt(hand.pot)}</span>
              </div>
            </div>
          </div>
          {showdown &&
            (hand.winners ?? []).map((w, k) => {
              const { x, y } = seatXY(w.seat, n)
              return (
                <div
                  key={`fly-${k}`}
                  className="pot-fly"
                  style={{ '--tx': `${x - 50}%`, '--ty': `${y - 50}%` } as CSSProperties}
                  aria-hidden="true"
                >
                  <PotPile pot={w.amount} bigBlind={hand.bigBlind} />
                </div>
              )
            })}
          {hand.seats.map((s, i) => {
            if (i === HERO) return null
            const { angle, x, y } = seatXY(i, n)
            const pos = positionOf(i, hand.button, n)
            const winner = hand.winners?.find((w) => w.seat === i)
            return (
              <div
                key={s.id}
                data-testid="seat"
                className={`seat ${s.folded ? 'seat-folded' : ''} ${hand.toAct === i && !showdown ? 'seat-active' : ''} ${winner ? 'seat-winner' : ''}`}
                style={{ left: `${x}%`, top: `${y}%`, '--dx': (-Math.cos(angle)).toFixed(3), '--dy': (-Math.sin(angle)).toFixed(3) } as CSSProperties}
                title={s.botId ? PERSONALITIES[s.botId as BotId].tagline : undefined}
              >
                <div className="seat-cards">
                  {showdown
                    ? s.hole.map((c, k) => <PlayingCard key={k} card={c} size="sm" />)
                    : !s.folded && (
                        <>
                          <PlayingCard faceDown size="sm" />
                          <PlayingCard faceDown size="sm" />
                        </>
                      )}
                </div>
                <div className="seat-plate">
                  <span className="seat-name">{s.name}</span>
                  <span className="seat-stack num">{fmt(s.stack)}</span>
                </div>
                <div className="seat-tags">
                  {i === hand.button && <span className="dealer">D</span>}
                  <span className="pos">{pos}</span>
                </div>
                {lastBot?.seat === i && !showdown && <div className="seat-say">{lastBot.text}</div>}
                {s.committed > 0 && !showdown && (
                  <div className="seat-bet" key={s.committed}>
                    <ChipStack amount={s.committed} text={fmt(s.committed)} />
                  </div>
                )}
                {winner && <div className="seat-say win">Wins {fmt(winner.amount)}</div>}
              </div>
            )
          })}
        </div>
      </div>

      <section className={`hero ${showdown && (hand.winners ?? []).some((w) => w.seat === HERO) ? 'hero-win' : ''}`}>
        <div className="hero-row">
          <div className="hero-cards" data-testid="hero-cards">
            {me!.hole.map((c, k) => (
              <PlayingCard key={k} card={c} size="lg" />
            ))}
          </div>
          <div className="hero-meta">
            <div className="hero-stack">
              <span className="num big">{fmt(me!.stack)}</span>{money ? '' : ' chips'}
              {me!.committed > 0 && !showdown && <span className="hero-in"> · {fmt(me!.committed)} in</span>}
            </div>
            <div className="pos-line">
              {positionOf(HERO, hand.button, n)}
              {hand.button === HERO && <span className="dealer">D</span>}
            </div>
          </div>
        </div>

        {heroIn && !showdown && (
          <div className="helpers">
            {settings.showStrength && strength && <StrengthMeter strength={strength} />}
            <div className={settings.showWinChance ? 'winchance' : 'winchance is-off'} data-testid="win-chance">
              <div className="wc-head">
                <span>Chance of winning</span>
                <button
                  type="button"
                  role="switch"
                  className="wc-switch"
                  aria-checked={settings.showWinChance}
                  aria-label="Chance of winning"
                  onClick={() => {
                    const on = !settings.showWinChance
                    onSettingsChange?.({ ...settings, showWinChance: on, showStrength: on, showPotOdds: on, ...(on ? {} : { coachMode: false }) })
                  }}
                >
                  <span className="wc-knob" />
                </button>
              </div>
              <strong className="num">
                {settings.showWinChance ? (eq === null ? '...' : `${Math.round(eq * 100)}%`) : 'Off'}
              </strong>
            </div>
            {settings.showPotOdds && heroTurn && toCall > 0 && (
              <div className="potodds">
                Call {fmt(toCall)} to win {fmt(hand.pot)}. You need to win {Math.round(potOdds(toCall, hand.pot) * 100)}% of the time.
              </div>
            )}
          </div>
        )}

        {heroTurn && legal && (
          <div className="actions">
            {legal.canRaise && legal.minBet < legal.maxBet && strength && (
              <ChipTray
                coach={settings.showWinChance}
                sound={settings.sound}
                pot={hand.pot}
                min={legal.minBet}
                max={legal.maxBet}
                value={bet}
                onChange={setBet}
                cat={strength.cat}
                street={hand.street}
                facing={hand.currentBet}
                bigBlind={hand.bigBlind}
                smallBlind={session.blinds.sb}
                fmt={fmt}
              />
            )}
            <div className="action-row">
              <button className="btn btn-fold" onClick={() => act({ type: 'fold' })}>
                Fold
              </button>
              {legal.canCheck ? (
                <button className="btn btn-call" onClick={() => act({ type: 'check' })}>
                  Check
                </button>
              ) : (
                <button className="btn btn-call" onClick={() => act({ type: 'call' })}>
                  Call {fmt(legal.callAmount)}
                </button>
              )}
              {legal.canRaise && legal.minBet < legal.maxBet && (
                <button
                  className="btn btn-gold"
                  disabled={bet < legal.minBet}
                  onClick={() => (bet >= legal.maxBet ? act({ type: 'allin' }) : act({ type: hand.currentBet === 0 ? 'bet' : 'raise', amount: bet }))}
                >
                  {bet < legal.minBet ? (bet === 0 ? (hand.currentBet === 0 ? 'Bet' : 'Raise') : `Min ${fmt(legal.minBet)}`) : `${hand.currentBet === 0 ? 'Bet' : 'Raise to'} ${fmt(bet)}`}
                </button>
              )}
              {legal.canRaise && (
                <button className="btn btn-allin" onClick={() => act({ type: 'allin' })}>
                  All-in
                </button>
              )}
            </div>
          </div>
        )}

        {!heroTurn && !showdown && (
          <div className="waiting">
            {heroIn ? `${hand.seats[hand.toAct].name} is thinking` : 'You folded. Watching the rest of the hand.'}
            {!heroIn && (
              <button className="btn-link" onClick={() => setFast(true)}>
                Skip to result
              </button>
            )}
          </div>
        )}
      </section>

      {showdown && (
        <div className="review" role="region" aria-label="Hand review">
          <h2>
            {(hand.winners ?? []).some((w) => w.seat === HERO)
              ? `You win ${fmt(hand.winners!.filter((w) => w.seat === HERO).reduce((a, w) => a + w.amount, 0))}`
              : `${hand.seats[hand.winners?.[0]?.seat ?? 0].name} wins ${fmt(hand.winners?.[0]?.amount ?? 0)}`}
          </h2>
          {hand.winners?.[0]?.hand && <p className="review-hand">{hand.winners[0].hand}</p>}
          <div className="review-had" data-testid="what-they-had">
            <h3>What they had</h3>
            <ul>
              {hand.seats.map((s, i) =>
                i === HERO ? null : (
                  <li key={s.id} className={s.folded ? 'had-folded' : ''}>
                    <span className="had-name">{s.name}</span>
                    <span className="had-cards">{s.hole.map((c, k) => <CardText key={k} card={c} />)}</span>
                    <span className="had-hand">
                      {hand.board.length >= 3 ? evaluate([...s.hole, ...hand.board]).name : ''}
                      {s.folded ? (hand.board.length >= 3 ? ' (folded)' : 'Folded') : ''}
                    </span>
                  </li>
                ),
              )}
            </ul>
          </div>
          {decisions.length > 0 ? (
            <ol className="review-list">
              {decisions.map((d, k) => (
                <li key={k}>
                  <div className="review-line">
                    <span className="review-street">{d.street}</span>
                    <span>{describe(d.action, fmt)}</span>
                    <GradeBadge grade={d.grade} />
                  </div>
                  <p>{d.reason}</p>
                  {d.better && d.grade !== 'great' && <p className="review-better">Better: {d.better}</p>}
                </li>
              ))}
            </ol>
          ) : (
            <p>You had no decisions this hand.</p>
          )}
          <button className="btn btn-gold" onClick={next} autoFocus>
            Next hand
          </button>
        </div>
      )}

      {pending && (
        <div className="modal-backdrop">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="coach-title">
            <h2 id="coach-title">Are you sure?</h2>
            <p>{pending.grade.reason}</p>
            {pending.grade.better && <p className="review-better">Coach suggests: {pending.grade.better}</p>}
            <div className="action-row">
              <button className="btn btn-gold" onClick={() => setPending(null)} autoFocus>
                Change my mind
              </button>
              <button className="btn btn-ghost" onClick={() => commit(pending.action, pending.grade)}>
                Do it anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
