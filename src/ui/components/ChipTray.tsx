import { rateBet, sizeLabel } from '../../coach/betSizing'
import type { StrengthCat } from '../../coach/strength'
import type { Street } from '../../engine/game'
import { haptic, playSound } from '../sound'
import { breakIntoChips, CHIP_VALUES } from './chips'
import { CasinoChip, TONE_ORDER } from './CasinoChip'
import { chipValuesFor } from '../../money/money'

export interface ChipTrayProps {
  pot: number
  min: number
  max: number
  /** Your bet so far: the total you would raise to. 0 means nothing picked yet. */
  value: number
  onChange: (v: number) => void
  cat: StrengthCat
  street: Street
  /** Bet currently faced this street (0 if none). */
  facing: number
  bigBlind?: number
  sound?: boolean
  /** Small blind: the tray's chips are worth 1, 5, 25 and 100 of these. Defaults to 1. */
  smallBlind?: number
  /** How to write amounts, e.g. as pounds. */
  fmt?: (n: number) => string
  /** False when playing blind: no verdicts, warnings or suggestions. */
  coach?: boolean
}

export function ChipTray({ pot, min, max, value, onChange, cat, street, facing, bigBlind = 2, sound = false, smallBlind = 1,
  coach = true, fmt = String }: ChipTrayProps) {
  const denoms = smallBlind === 1 ? [...CHIP_VALUES] : chipValuesFor(smallBlind)
  const toneOf = (v: number) => TONE_ORDER[Math.max(0, denoms.indexOf(v))]
  const picked = value > 0
  const isAllIn = value >= max
  const r = rateBet({ amount: value, pot, cat, street, isAllIn, opponents: 1, facing: street === 'preflop' ? Math.max(facing, bigBlind) : facing, bigBlind, fmt })
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v)))
  const set = (v: number) => {
    playSound('chip', sound)
    haptic()
    onChange(v)
  }
  const quick: [string, number][] =
    street === 'preflop'
      ? [
          ['2.5x', Math.max(facing, bigBlind) * 2.5],
          ['3x', Math.max(facing, bigBlind) * 3],
        ]
      : facing > 0
        ? [
            ['2.5x', facing * 2.5],
            ['3x', facing * 3],
          ]
        : [
            ['1/2', pot / 2],
            ['Pot', pot],
          ]
  const pile = breakIntoChips(value, denoms).slice(0, 10)
  const showSuggest = coach && picked && value >= min && r.verdict !== 'good' && r.suggested > 0

  return (
    <div className="chiptray" data-testid="chip-tray" data-verdict={coach && picked ? r.verdict : 'none'}>
      <div className="tray-top">
        <div className="tray-pile" aria-hidden="true">
          {pile.map((v, k) => (
            <span key={`${k}-${v}`} className="pile-chip" style={{ bottom: `${k * 4}px` }}>
              <CasinoChip tone={toneOf(v)} />
            </span>
          ))}
        </div>
        <div className="tray-readout">
          {picked ? (
            <>
              <span className="bet-amount num">{fmt(value)}</span>
              <span className="bet-size">
                {street === 'preflop' || facing > 0 ? `${(value / Math.max(facing, bigBlind)).toFixed(1)}x the bet` : sizeLabel(value, pot, fmt)}
              </span>
            </>
          ) : (
            <span className="bet-size">Tap chips to bet</span>
          )}
        </div>
        <div className="bet-quick">
          {showSuggest ? (
            <button type="button" className="btn-chip btn-suggest" aria-label={`Use suggested ${fmt(clamp(r.suggested))}`} onClick={() => set(clamp(r.suggested))}>
              Use {fmt(clamp(r.suggested))}
            </button>
          ) : (
            quick.map(([label, v]) => (
              <button key={label} type="button" className="btn-chip" onClick={() => set(clamp(v))}>
                {label}
              </button>
            ))
          )}
        </div>
      </div>

      <div className="tray-chips">
        <button type="button" className="tray-chip tray-clear" aria-label="Clear bet" onClick={() => set(0)} disabled={!picked}>
          <span aria-hidden="true">✕</span>
        </button>
        {denoms.map((v) => (
          <button key={v} type="button" className="tray-chip" aria-label={`Add ${fmt(v)}`} onClick={() => set(Math.min(max, value + v))} disabled={isAllIn}>
            <CasinoChip tone={toneOf(v)} label={fmt(v)} />
          </button>
        ))}
      </div>

      {/* Always the same height, so the table above never changes size. */}
      <p className="bet-reason" aria-live="polite">
        {!picked
          ? coach
            ? 'The coach will tell you if your bet is too big.'
            : 'Playing blind. Your call.'
          : value < min
            ? `The smallest you can ${facing > 0 || street === 'preflop' ? 'raise to' : 'bet'} is ${fmt(min)}.`
            : coach
              ? r.reason
              : ''}
      </p>
    </div>
  )
}
