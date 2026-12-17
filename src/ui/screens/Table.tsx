import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { botDecide } from '../../bots/bot'
import { PERSONALITIES, type BotId } from '../../bots/personalities'
import type { BetVerdict } from '../../coach/betSizing'
import { rangeFromActions } from '../../coach/equity'
import { gradeDecision, type Grade, type GradeResult } from '../../coach/grade'
import { positionOf } from '../../coach/ranges'
import { potOdds, strengthOf } from '../../coach/strength'
import { applyAction, legalActions, type Action, type HandState, type Street } from '../../engine/game'
import { BetSlider } from '../components/BetSlider'
import { ChipStack } from '../components/ChipStack'
import { GradeBadge } from '../components/GradeBadge'
import { PlayingCard } from '../components/PlayingCard'
import { StrengthMeter } from '../components/StrengthMeter'
import { useEquity } from '../hooks/useEquity'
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
  net: number
  won: boolean
}

export interface TableProps {
  settings: Settings
  seed?: number
  button?: number
  botDelayMs?: number
  onHandFinished?: (summary: HandSummary) => void
  onExit?: () => void
}

const HERO = 0

function describe(a: Action): string {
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
      return `${a.type === 'bet' ? 'Bet' : 'Raise to'} ${a.amount}`
  }
}

export function Table({ settings, seed, button, botDelayMs = 700, onHandFinished, onExit }: TableProps) {
  const [session, setSession] = useState<Session>(() => createSession({ tableSize: settings.tableSize, seed, button }))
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
        setLastBot({ seat: hand.toAct, text: describe(a) })
        playSound(a.type === 'fold' ? 'fold' : 'chip', settings.sound)
        setSession((s) => (s.hand === hand ? { ...s, hand: applyAction(hand, a) } : s))
      },
      fast ? 0 : botDelayMs,
    )
    return () => clearTimeout(t)
  }, [hand, botDelayMs, fast, settings.sound, session.rng])

  // Report a finished hand once
  useEffect(() => {
    if (!hand || hand.street !== 'showdown' || reported.current === session.handNo) return
    reported.current = session.handNo
    const net = hand.seats[HERO].stack - session.stacks[HERO]
    const won = net > 0
    if (won) playSound('win', settings.sound)
    onHandFinished?.({ decisions, net, won })
  }, [hand, session.handNo, session.stacks, decisions, onHandFinished, settings.sound])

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

  const defaultBet = (h: HandState) => {
    const l = legalActions(h)
    const target = h.street === 'preflop' ? Math.max(h.currentBet, h.bigBlind) * 3 : h.currentBet + Math.round((h.pot + l.callAmount) * 0.5)
    return Math.max(l.minBet, Math.min(l.maxBet, target))
  }
  const [bet, setBet] = useState(0)
  const turnKey = hand ? `${session.handNo}-${hand.history.length}` : ''
  const lastTurnKey = useRef('')
  if (heroTurn && lastTurnKey.current !== turnKey) {
    lastTurnKey.current = turnKey
    setBet(defaultBet(hand!))
  }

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
    const g = gradeDecision(hand, HERO, action, settings.grading)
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
          <p>Take a free refill of 200 and keep practising.</p>
          <button className="btn btn-gold" onClick={() => setSession((s) => refillHuman(s))}>
            Refill chips
          </button>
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
  const liveAtEnd = hand.seats.filter((s) => !s.folded).length
  const toCall = legal?.callAmount ?? 0

  return (
    <div className="screen table-screen">
      <header className="table-top">
        {onExit && (
          <button className="btn-link" onClick={onExit}>
            Home
          </button>
        )}
        <span className="table-info">Hand {session.handNo} · Blinds 1/2</span>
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
            <div className="pot">
              Pot <span className="num">{hand.pot}</span>
            </div>
          </div>
          {hand.seats.map((s, i) => {
            if (i === HERO) return null
            const angle = Math.PI / 2 + (i * 2 * Math.PI) / n
            const x = 50 + 46 * Math.cos(angle)
            const y = 50 + 43 * Math.sin(angle)
            const reveal = showdown && !s.folded && liveAtEnd > 1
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
                  {!s.folded &&
                    (reveal ? (
                      s.hole.map((c, k) => <PlayingCard key={k} card={c} size="sm" />)
                    ) : (
                      <>
                        <PlayingCard faceDown size="sm" />
                        <PlayingCard faceDown size="sm" />
                      </>
                    ))}
                </div>
                <div className="seat-plate">
                  <span className="seat-name">{s.name}</span>
                  <span className="seat-stack num">{s.stack}</span>
                </div>
                <div className="seat-tags">
                  {i === hand.button && <span className="dealer">D</span>}
                  <span className="pos">{pos}</span>
                </div>
                {lastBot?.seat === i && !showdown && <div className="seat-say">{lastBot.text}</div>}
                {s.committed > 0 && !showdown && (
                  <div className="seat-bet">
                    <ChipStack amount={s.committed} />
                  </div>
                )}
                {winner && <div className="seat-say win">Wins {winner.amount}</div>}
              </div>
            )
          })}
        </div>
      </div>

      <section className="hero">
        <div className="hero-row">
          <div className="hero-cards" data-testid="hero-cards">
            {me!.hole.map((c, k) => (
              <PlayingCard key={k} card={c} size="lg" />
            ))}
          </div>
          <div className="hero-meta">
            <div className="hero-stack">
              <span className="num big">{me!.stack}</span> chips
              {me!.committed > 0 && !showdown && <span className="hero-in"> · {me!.committed} in</span>}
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
            {settings.showWinChance && (
              <div className="winchance" data-testid="win-chance">
                <span>Chance of winning</span>
                <strong className="num">{eq === null ? '...' : `${Math.round(eq * 100)}%`}</strong>
              </div>
            )}
            {settings.showPotOdds && heroTurn && toCall > 0 && (
              <div className="potodds">
                Call {toCall} to win {hand.pot}. You need to win {Math.round(potOdds(toCall, hand.pot) * 100)}% of the time.
              </div>
            )}
          </div>
        )}

        {heroTurn && legal && (
          <div className="actions">
            {legal.canRaise && legal.minBet < legal.maxBet && strength && (
              <BetSlider
                pot={hand.pot}
                min={legal.minBet}
                max={legal.maxBet}
                value={bet}
                onChange={setBet}
                cat={strength.cat}
                street={hand.street}
                facing={hand.currentBet}
                bigBlind={hand.bigBlind}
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
                  Call {legal.callAmount}
                </button>
              )}
              {legal.canRaise && legal.minBet < legal.maxBet && (
                <button className="btn btn-gold" onClick={() => act({ type: hand.currentBet === 0 ? 'bet' : 'raise', amount: bet })}>
                  {hand.currentBet === 0 ? 'Bet' : 'Raise to'} {bet}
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
              ? `You win ${hand.winners!.filter((w) => w.seat === HERO).reduce((a, w) => a + w.amount, 0)}`
              : `${hand.seats[hand.winners?.[0]?.seat ?? 0].name} wins ${hand.winners?.[0]?.amount ?? 0}`}
          </h2>
          {hand.winners?.[0]?.hand && <p className="review-hand">{hand.winners[0].hand}</p>}
          {decisions.length > 0 ? (
            <ol className="review-list">
              {decisions.map((d, k) => (
                <li key={k}>
                  <div className="review-line">
                    <span className="review-street">{d.street}</span>
                    <span>{describe(d.action)}</span>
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
