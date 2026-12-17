import { rateBet, sizeLabel } from '../../coach/betSizing'
import type { StrengthCat } from '../../coach/strength'
import type { Street } from '../../engine/game'

export interface BetSliderProps {
  pot: number
  min: number
  max: number
  value: number
  onChange: (v: number) => void
  cat: StrengthCat
  street: Street
  /** Bet currently faced this street (0 if none). */
  facing: number
  bigBlind?: number
}

export function BetSlider({ pot, min, max, value, onChange, cat, street, facing, bigBlind = 2 }: BetSliderProps) {
  const isAllIn = value >= max
  const r = rateBet({ amount: value, pot, cat, street, isAllIn, opponents: 1, facing: street === 'preflop' ? Math.max(facing, bigBlind) : facing })
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v)))
  const quick: [string, number][] =
    street === 'preflop'
      ? [
          ['2.5x', Math.max(facing, bigBlind) * 2.5],
          ['3x', Math.max(facing, bigBlind) * 3],
          ['4x', Math.max(facing, bigBlind) * 4],
        ]
      : facing > 0
        ? [
            ['2.5x', facing * 2.5],
            ['3x', facing * 3],
            ['4x', facing * 4],
          ]
        : [
            ['1/3', pot / 3],
            ['1/2', pot / 2],
            ['2/3', (pot * 2) / 3],
            ['Pot', pot],
          ]
  return (
    <div className="betslider" data-testid="bet-slider" data-verdict={r.verdict}>
      <div className="bet-readout">
        <span className="bet-amount">{value}</span>
        <span className="bet-size">
          {street === 'preflop' || facing > 0 ? `${(value / Math.max(facing, bigBlind)).toFixed(1)}x the bet` : sizeLabel(value, pot)}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        aria-label="Bet amount"
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="bet-quick">
        {quick.map(([label, v]) => (
          <button key={label} type="button" className="btn-chip" onClick={() => onChange(clamp(v))}>
            {label}
          </button>
        ))}
      </div>
      <p className="bet-reason" aria-live="polite">
        {r.reason}
      </p>
      {r.verdict !== 'good' && r.suggested > 0 && (
        <button type="button" className="btn-link" onClick={() => onChange(clamp(r.suggested))}>
          Use suggested {clamp(r.suggested)}
        </button>
      )}
    </div>
  )
}
