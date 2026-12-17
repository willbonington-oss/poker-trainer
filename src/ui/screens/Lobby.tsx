import { useState } from 'react'
import { BUY_IN_PRESETS, formatMoney, MAX_BUY_IN, MIN_BUY_IN, parsePounds, stakesFor } from '../../money/money'

export type Mode = 'career' | 'free'

export interface LobbyProps {
  /** Career bankroll in pence. */
  bank: number
  onStart: (mode: Mode, buyIn: number) => void
  onExit?: () => void
  initialMode?: Mode
  initialBuyIn?: number
}

const blindsText = (buyIn: number) => {
  const b = stakesFor(buyIn)
  return `${formatMoney(b.sb)}/${formatMoney(b.bb)}`
}

/** Pick Career or Free play, then a buy-in. Blinds scale with the buy-in like a real table. */
export function Lobby({ bank, onStart, onExit, initialMode = 'career', initialBuyIn = 1_000 }: LobbyProps) {
  const [mode, setMode] = useState<Mode>(initialMode)
  const [picked, setPicked] = useState<number>(() => {
    if (initialMode === 'free' || initialBuyIn <= bank) return initialBuyIn
    return [...BUY_IN_PRESETS].reverse().find((v) => v <= bank) ?? BUY_IN_PRESETS[0]
  })
  const [custom, setCustom] = useState('')

  const typed = custom.trim() ? parsePounds(custom) : null
  const buyIn = custom.trim() ? typed : picked
  const limit = mode === 'career' ? Math.min(bank, MAX_BUY_IN) : MAX_BUY_IN
  let problem = ''
  if (custom.trim() && typed === null) problem = 'Type an amount like 250, 2.5k or 1m.'
  else if (buyIn !== null && buyIn < MIN_BUY_IN) problem = `The smallest buy-in is ${formatMoney(MIN_BUY_IN)}.`
  else if (buyIn !== null && mode === 'career' && buyIn > bank) problem = `That is more than your bankroll of ${formatMoney(bank)}.`
  else if (buyIn !== null && buyIn > MAX_BUY_IN) problem = `The biggest buy-in is ${formatMoney(MAX_BUY_IN)}.`
  const ready = buyIn !== null && !problem

  return (
    <div className="screen lobby">
      {onExit && (
        <header className="table-top">
          <button className="btn-link" onClick={onExit}>
            Home
          </button>
        </header>
      )}
      <h1>Pick a table</h1>

      <div className="mode-tabs" role="tablist" aria-label="Mode">
        <button role="tab" aria-selected={mode === 'career'} className={`mode-tab ${mode === 'career' ? 'on' : ''}`} onClick={() => setMode('career')}>
          <strong>Career</strong>
          <span>Bankroll {formatMoney(bank)}</span>
        </button>
        <button role="tab" aria-selected={mode === 'free'} className={`mode-tab ${mode === 'free' ? 'on' : ''}`} onClick={() => setMode('free')}>
          <strong>Free play</strong>
          <span>Any stakes</span>
        </button>
      </div>
      <p className="lobby-note">
        {mode === 'career'
          ? 'Wins and losses change your bankroll. Win to afford bigger tables.'
          : 'Play any buy-in. Your career bankroll is not touched.'}
      </p>

      <div className="buyin-grid">
        {BUY_IN_PRESETS.map((v) => (
          <button
            key={v}
            className={`buyin ${!custom.trim() && picked === v ? 'on' : ''}`}
            disabled={v > limit}
            aria-label={`${formatMoney(v)} buy-in, blinds ${blindsText(v)}`}
            onClick={() => {
              setPicked(v)
              setCustom('')
            }}
          >
            <strong>{formatMoney(v)}</strong>
            <span>{blindsText(v)}</span>
          </button>
        ))}
      </div>

      <label className="buyin-custom">
        <span>Your own amount</span>
        <input inputMode="decimal" placeholder="e.g. 250, 2.5k or 1m" value={custom} onChange={(e) => setCustom(e.target.value)} />
      </label>
      <p className={`lobby-check ${problem ? 'bad' : ''}`} aria-live="polite">
        {problem || (buyIn !== null ? `Blinds ${blindsText(buyIn)}. Everyone sits down with ${formatMoney(buyIn)}.` : '')}
      </p>

      <button className="btn btn-gold lobby-go" disabled={!ready} onClick={() => ready && onStart(mode, buyIn!)}>
        Sit down{ready ? ` for ${formatMoney(buyIn!)}` : ''}
      </button>
    </div>
  )
}
