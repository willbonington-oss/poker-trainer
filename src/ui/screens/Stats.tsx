import { DRILL_NAMES, DRILL_TYPES } from '../../drills/generators'
import type { Profile } from '../../progress/store'
import { accuracy, isoWeek, overBetRate, todayString } from '../../progress/stats'
import { BADGES } from '../../progress/xp'
import { addDays } from '../../drills/mistakeDeck'

const pct = (x: number | null | undefined) => (x === null || x === undefined ? 'No data yet' : `${Math.round(x * 100)}%`)

export function StatsScreen({ profile, onExit }: { profile: Profile; onExit?: () => void }) {
  const s = profile.stats
  const today = todayString()
  const weeks = Array.from({ length: 8 }, (_, k) => isoWeek(addDays(today, -7 * (7 - k))))
  const rates = weeks.map((w) => overBetRate(s, w))
  const thisWeek = rates[rates.length - 1]
  const points = rates.map((r, i) => (r === null ? null : { x: 10 + i * 40, y: 90 - r * 80 })).filter(Boolean) as { x: number; y: number }[]
  return (
    <div className="screen stats">
      <header className="table-top">
        {onExit && (
          <button className="btn-link" onClick={onExit}>
            Home
          </button>
        )}
      </header>
      <section className="stat-hero">
        <span>Bets that were too big this week</span>
        <strong className={thisWeek === null ? 'stat-empty' : 'num'} data-testid="overbet-headline">
          {thisWeek === null ? 'No bets yet this week' : pct(thisWeek)}
        </strong>
        <p>Lower is better. Aim for under 20%.</p>
        {points.length > 0 && (
        <svg viewBox="0 0 300 100" className="spark" role="img" aria-label="Over-betting by week, last 8 weeks">
          <line x1="0" y1="74" x2="300" y2="74" className="spark-goal" />
          {points.length > 1 && <polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} className="spark-line" />}
          {points.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r="3.5" className="spark-dot" />
          ))}
        </svg>
        )}
      </section>

      <section className="stat-block">
        <h2>Table</h2>
        <dl className="stat-list">
          <dt>Hands played</dt>
          <dd>{s.handsPlayed}</dd>
          <dt>Hands won</dt>
          <dd>{s.handsWon}</dd>
          <dt>Won or lost, in big blinds</dt>
          <dd>{s.netBB > 0 ? `+${s.netBB}` : s.netBB}</dd>
          <dt>Good decisions</dt>
          <dd>{pct(accuracy(s.decisions))}</dd>
        </dl>
      </section>

      <section className="stat-block">
        <h2>Drills</h2>
        <dl className="stat-list">
          {DRILL_TYPES.map((t) => (
            <div key={t} className="stat-row">
              <dt>{DRILL_NAMES[t]}</dt>
              <dd>{pct(accuracy(s.byType[t]))}</dd>
            </div>
          ))}
        </dl>
      </section>

      {Object.keys(s.byPosition).length > 0 && (
        <section className="stat-block">
          <h2>By seat</h2>
          <dl className="stat-list">
            {Object.entries(s.byPosition).map(([pos, t]) => (
              <div key={pos} className="stat-row">
                <dt>{pos}</dt>
                <dd>{pct(accuracy(t))}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className="stat-block">
        <h2>Badges</h2>
        <ul className="badges">
          {Object.entries(BADGES).map(([id, b]) => (
            <li key={id} className={profile.badges.includes(id) ? 'got' : ''}>
              <strong>{b.name}</strong>
              <span>{b.how}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
