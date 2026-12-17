import { useState } from 'react'
import { allHandCodes, facingRaiseChart, openChart, positionsFor, POSITION_NAMES, type Mode, type Position } from '../../coach/ranges'

export function Ranges({ tableSize, mode = 'simple', onExit }: { tableSize: number; mode?: Mode; onExit?: () => void }) {
  const positions = positionsFor(Math.max(3, tableSize))
  const order: Position[] = ['UTG', 'UTG1', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB']
  const list = order.filter((p) => positions.includes(p))
  const [pos, setPos] = useState<Position>(list[0])
  const [facing, setFacing] = useState(false)
  const chart = facing || pos === 'BB' ? facingRaiseChart(pos, mode) : openChart(pos, mode)
  const codes = allHandCodes()
  const playing = codes.filter((c) => chart[c] !== 'fold').length
  return (
    <div className="screen ranges">
      <header className="table-top">
        {onExit && (
          <button className="btn-link" onClick={onExit}>
            Home
          </button>
        )}
        <span className="table-info">{tableSize} players</span>
      </header>
      <h1>Which hands to play</h1>
      <div className="seg" role="group" aria-label="Seat">
        {list.map((p) => (
          <button key={p} className={p === pos ? 'on' : ''} aria-pressed={p === pos} onClick={() => setPos(p)} title={POSITION_NAMES[p]}>
            {p}
          </button>
        ))}
      </div>
      <div className="seg" role="group" aria-label="Situation">
        <button className={!facing ? 'on' : ''} aria-pressed={!facing} onClick={() => setFacing(false)} disabled={pos === 'BB'}>
          Everyone folded to you
        </button>
        <button className={facing || pos === 'BB' ? 'on' : ''} aria-pressed={facing || pos === 'BB'} onClick={() => setFacing(true)}>
          Someone raised
        </button>
      </div>
      <p className="ranges-note">
        {POSITION_NAMES[pos]}: play {playing} of 169 hand types. {pos === 'BTN' || pos === 'CO' ? 'Late seats act last, so you can play more hands.' : pos === 'UTG' || pos === 'UTG1' ? 'Early seats have many players behind, so play tight.' : ''}
      </p>
      <div className="range-grid" role="grid" aria-label="Starting hands">
        {codes.map((c) => (
          <div key={c} className={`range-cell rc-${chart[c]}`} data-testid="range-cell" data-action={chart[c]} role="gridcell" aria-label={`${c}: ${chart[c]}`}>
            {c}
          </div>
        ))}
      </div>
      <div className="legend">
        <span>
          <i className="rc-raise" /> Raise
        </span>
        <span>
          <i className="rc-call" /> Call
        </span>
        <span>
          <i className="rc-fold" /> Fold
        </span>
      </div>
      <p className="ranges-note">Pairs run down the middle. Suited hands are above it, offsuit hands below.</p>
    </div>
  )
}
