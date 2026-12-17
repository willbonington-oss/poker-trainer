import { useMemo, useState } from 'react'
import type { Mode } from '../../coach/ranges'
import { seededRng } from '../../engine/cards'
import { DRILL_NAMES, generateSpot, type DrillType, type Spot } from '../../drills/generators'
import { PlayingCard } from '../components/PlayingCard'
import { Chip } from '../components/ChipStack'

export interface DrillAnswer {
  type: DrillType
  correct: boolean
  spotId: string
  spot: Spot
}

export interface DrillProps {
  /** Fixed list of spots (Daily Drill). */
  spots?: Spot[]
  /** Endless practice of one type. */
  drillType?: DrillType
  daily?: boolean
  mode: Mode
  seed?: number
  title?: string
  onAnswered?: (a: DrillAnswer) => void
  onFinished?: (r: { score: number; total: number; daily: boolean }) => void
  onExit?: () => void
}

export function Drill({ spots, drillType, daily = false, mode, seed, title, onAnswered, onFinished, onExit }: DrillProps) {
  const rng = useMemo(() => seededRng(seed ?? Math.floor(Math.random() * 2 ** 31)), [seed])
  const [list, setList] = useState<Spot[]>(() => spots ?? [generateSpot(drillType ?? 'preflop', rng, mode)])
  const [index, setIndex] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [results, setResults] = useState<{ type: DrillType; correct: boolean }[]>([])
  const [done, setDone] = useState(false)

  const spot = list[index]
  const fixed = !!spots
  const isLast = fixed && index === list.length - 1

  function answer(id: string) {
    if (chosen) return
    const correct = spot.correct.includes(id)
    setChosen(id)
    setResults((r) => [...r, { type: spot.type, correct }])
    onAnswered?.({ type: spot.type, correct, spotId: spot.id, spot })
  }

  function finish(all = results) {
    setDone(true)
    onFinished?.({ score: all.filter((r) => r.correct).length, total: all.length, daily })
  }

  function next() {
    if (isLast) return finish()
    setChosen(null)
    if (!fixed) setList((l) => [...l, generateSpot(drillType ?? 'preflop', rng, mode)])
    setIndex((i) => i + 1)
  }

  if (done) {
    const score = results.filter((r) => r.correct).length
    const byType = new Map<DrillType, { right: number; n: number }>()
    for (const r of results) {
      const t = byType.get(r.type) ?? { right: 0, n: 0 }
      t.n++
      if (r.correct) t.right++
      byType.set(r.type, t)
    }
    const weakest = [...byType.entries()].sort((a, b) => a[1].right / a[1].n - b[1].right / b[1].n)[0]
    return (
      <div className="screen drill-screen">
        <div className="drill-summary">
          <h1>{daily ? 'Daily Drill done' : 'Practice done'}</h1>
          <p className="drill-score num">
            {score} / {results.length}
          </p>
          {weakest && weakest[1].right < weakest[1].n && (
            <p>
              Work on next: <strong>{DRILL_NAMES[weakest[0]]}</strong> ({weakest[1].right} of {weakest[1].n} right)
            </p>
          )}
          {onExit && (
            <button className="btn btn-gold" onClick={onExit}>
              Back to home
            </button>
          )}
        </div>
      </div>
    )
  }

  const right = chosen ? spot.correct.includes(chosen) : null
  return (
    <div className="screen drill-screen">
      <header className="table-top">
        {onExit && (
          <button className="btn-link" onClick={onExit}>
            Home
          </button>
        )}
        <span className="table-info">
          {title ?? (daily ? 'Daily Drill' : DRILL_NAMES[spot.type])}
          {fixed ? ` · ${index + 1} / ${list.length}` : ` · ${results.filter((r) => r.correct).length} right`}
        </span>
        {!fixed && results.length > 0 && (
          <button className="btn-link" onClick={() => finish()}>
            Finish
          </button>
        )}
      </header>
      {fixed && (
        <div className="progress" aria-hidden="true">
          <div style={{ width: `${(index / list.length) * 100}%` }} />
        </div>
      )}

      <div className="drill-felt">
        {spot.board.length > 0 && (
          <div className="board" aria-label="Board">
            {spot.board.map((c, k) => (
              <PlayingCard key={k} card={c} />
            ))}
          </div>
        )}
        {spot.hands && (
          <div className="drill-hands">
            {spot.hands.map((h, k) => (
              <div key={k} className={`drill-hand ${chosen && spot.correct.includes(`h${k}`) ? 'is-right' : ''}`}>
                <span>{h.label}</span>
                <div className="hero-cards">
                  {h.cards.map((c, j) => (
                    <PlayingCard key={j} card={c} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        {spot.hole.length > 0 && (
          <div className="hero-cards drill-hole">
            {spot.hole.map((c, k) => (
              <PlayingCard key={k} card={c} size="lg" />
            ))}
          </div>
        )}
        {spot.pot !== undefined && spot.hole.length === 0 && !spot.hands && (
          <div className="pot">
            Pot <span className="num">{spot.pot}</span>
          </div>
        )}
      </div>

      <h2 className="drill-prompt">{spot.prompt}</h2>
      <div className="drill-options">
        {spot.options.map((o) => {
          const state = chosen ? (spot.correct.includes(o.id) ? 'right' : o.id === chosen ? 'wrong' : 'idle') : 'idle'
          return (
            <button key={o.id} className={`btn opt opt-${state}`} onClick={() => answer(o.id)} disabled={!!chosen && state === 'idle'}>
              {o.label}
            </button>
          )
        })}
      </div>

      {chosen && (
        <div className={`drill-result ${right ? 'is-right' : 'is-wrong'}`} role="status">
          <div className="drill-verdict">
            {right && (
              <span className="pop">
                <Chip color="gold" />
              </span>
            )}
            <strong>{right ? 'Correct' : 'Mistake'}</strong>
          </div>
          <p>{spot.explanation}</p>
          <div className="action-row">
            <button className="btn btn-gold" onClick={next} autoFocus>
              {isLast ? 'See results' : 'Next'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
