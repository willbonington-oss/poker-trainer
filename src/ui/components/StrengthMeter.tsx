import { CAT_WORD, type Strength } from '../../coach/strength'

export function StrengthMeter({ strength }: { strength: Strength }) {
  return (
    <div className={`meter meter-${strength.cat}`} data-testid="strength-meter">
      <div className="meter-head">
        <strong>{CAT_WORD[strength.cat]}</strong>
        <span>{strength.label}</span>
      </div>
      <div className="meter-track" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(strength.meter * 100)} aria-label="Hand strength">
        <div className="meter-fill" style={{ width: `${Math.round(strength.meter * 100)}%` }} />
      </div>
      {strength.outs > 0 && <div className="meter-note">{strength.outs} outs to improve</div>}
    </div>
  )
}
