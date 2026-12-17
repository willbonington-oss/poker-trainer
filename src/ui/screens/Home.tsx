import { dueEntries } from '../../drills/mistakeDeck'
import type { Profile } from '../../progress/store'
import { todayString } from '../../progress/stats'
import { levelFor } from '../../progress/xp'
import { Chip } from '../components/ChipStack'
import { PotPile } from '../components/PotPile'
import { formatMoney } from '../../money/money'

export type ScreenName = 'home' | 'play' | 'daily' | 'drills' | 'ranges' | 'stats' | 'settings'

export function Home({ profile, storageAvailable, onGo }: { profile: Profile; storageAvailable: boolean; onGo: (s: ScreenName) => void }) {
  const lvl = levelFor(profile.xp)
  const pct = lvl.next ? Math.round(((profile.xp - lvl.floor) / (lvl.next - lvl.floor)) * 100) : 100
  const due = dueEntries(profile.deck, todayString()).length
  return (
    <div className="screen home">
      <header className="home-head">
        <div className="home-level">
          <span className="home-level-name">{lvl.name}</span>
          <div className="xpbar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Progress to next level">
            <div style={{ width: `${pct}%` }} />
          </div>
          <span className="home-sub">{lvl.next ? `${profile.xp} / ${lvl.next} XP to the next level` : `${profile.xp} XP. Top level.`}</span>
        </div>
        <div className="home-meta">
          <span className={`streak ${profile.streak > 0 ? 'on' : ''}`}>{profile.streak} day streak</span>
          <span className="bankroll">
            <Chip color="gold" />
            <span className="num">{formatMoney(profile.bank)}</span>
          </span>
        </div>
      </header>

      {!storageAvailable && <p className="notice">This browser is not letting the app save, so progress will not be saved after you close it.</p>}

      <button className="home-play" onClick={() => onGo('play')}>
        <span className="home-play-title">Play</span>
        <span className="home-play-sub">Sit down at the table with Tom, Lou, Max and Sam</span>
        <span className="home-play-chips">
          <PotPile pot={120} />
        </span>
      </button>

      <div className="home-grid">
        <button className="home-tile tile-daily" onClick={() => onGo('daily')}>
          <span className="tile-icon" aria-hidden="true">★</span>
          <strong>Daily Drill</strong>
          <span>15 quick spots{due ? `, including ${due} past ${due === 1 ? 'mistake' : 'mistakes'}` : ''}</span>
        </button>
        <button className="home-tile" onClick={() => onGo('drills')}>
          <span className="tile-icon" aria-hidden="true">♠</span>
          <strong>Drills</strong>
          <span>Practise one skill</span>
        </button>
        <button className="home-tile" onClick={() => onGo('ranges')}>
          <span className="tile-icon red" aria-hidden="true">♥</span>
          <strong>Ranges</strong>
          <span>Which hands to play</span>
        </button>
        <button className="home-tile" onClick={() => onGo('stats')}>
          <span className="tile-icon red" aria-hidden="true">♦</span>
          <strong>Stats</strong>
          <span>Your over-betting and badges</span>
        </button>
      </div>
      <button className="btn-link home-settings" onClick={() => onGo('settings')}>
        Settings
      </button>
    </div>
  )
}
