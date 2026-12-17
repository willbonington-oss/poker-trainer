import { CasinoChip, type Tone } from './CasinoChip'
import { potPileLevel } from './chips'

const TONES: Record<number, Tone> = { 1: 'white', 5: 'red', 25: 'green', 100: 'black' }

// Stacks drawn at each level: how many chips tall each stack is, and its chip value (colour).
const STACKS: [number, number][][] = [
  [],
  [[2, 5]],
  [[3, 5], [2, 1]],
  [[4, 25], [3, 5], [2, 1]],
  [[5, 25], [4, 5], [4, 100], [2, 1]],
  [[6, 25], [5, 100], [5, 5], [3, 1]],
  [[7, 100], [6, 25], [6, 100], [5, 5], [3, 1]],
]

/** A pile of chips in the middle that gets bigger in steps as the pot grows. Not an exact count. */
export function PotPile({ pot, bigBlind = 2 }: { pot: number; bigBlind?: number }) {
  const level = potPileLevel(pot, bigBlind)
  return (
    <div className="pot-pile" data-testid="pot-pile" data-level={level} aria-hidden="true" key={level}>
      {STACKS[level].map(([h, v], s) => (
        <span key={s} className="pile-stack" style={{ height: `${14 + (h - 1) * 3}px` }}>
          {Array.from({ length: h }, (_, k) => (
            <span key={k} className="pile-chip" style={{ bottom: `${k * 3}px` }}>
              <CasinoChip tone={TONES[v]} />
            </span>
          ))}
        </span>
      ))}
    </div>
  )
}
