import type { Settings } from '../settings'

export function SettingsScreen({ settings, onChange, onExit }: { settings: Settings; onChange: (s: Settings) => void; onExit?: () => void }) {
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => onChange({ ...settings, [k]: v })
  const toggle = (k: 'showStrength' | 'showWinChance' | 'showPotOdds' | 'coachMode' | 'sound', label: string, help: string) => (
    <label className="setting">
      <input type="checkbox" checked={settings[k]} onChange={(e) => set(k, e.target.checked)} />
      <span>
        <strong>{label}</strong>
        <small>{help}</small>
      </span>
    </label>
  )
  return (
    <div className="screen settings">
      <header className="table-top">
        {onExit && (
          <button className="btn-link" onClick={onExit}>
            Home
          </button>
        )}
      </header>
      <h1>Settings</h1>
      <label className="setting">
        <span>
          <strong>Players at the table</strong>
          <small>Your home game has up to 9.</small>
        </span>
        <select value={settings.tableSize} onChange={(e) => set('tableSize', Number(e.target.value))} aria-label="Players at the table">
          {[2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      {toggle('showStrength', 'Hand strength meter', 'Shows how strong your hand is.')}
      {toggle('showWinChance', 'Chance of winning', 'Your odds against the hands opponents could have.')}
      {toggle('showPotOdds', 'Pot odds', 'How often you need to win to call.')}
      {toggle('coachMode', 'Coach mode', 'Asks "Are you sure?" before a move the coach rates a mistake.')}
      {toggle('sound', 'Sound', 'Card and chip sounds.')}
      <fieldset className="setting radio">
        <legend>
          <strong>Grading</strong>
        </legend>
        <label>
          <input type="radio" name="grading" checked={settings.grading === 'simple'} onChange={() => set('grading', 'simple')} /> Simple (home game rules)
        </label>
        <label>
          <input type="radio" name="grading" checked={settings.grading === 'pro'} onChange={() => set('grading', 'pro')} /> Pro (tighter, stricter)
        </label>
      </fieldset>
    </div>
  )
}
