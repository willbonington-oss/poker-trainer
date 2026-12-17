export type Tone = 'white' | 'red' | 'green' | 'black'
export const TONE_ORDER: Tone[] = ['white', 'red', 'green', 'black']

/** A casino chip drawn in SVG: coloured body, edge stripes, and an optional value in the middle. */
export function CasinoChip({ tone, label }: { tone: Tone; label?: string }) {
  const size = !label ? 11 : label.length <= 3 ? 11 : label.length === 4 ? 9.5 : 8
  return (
    <svg className={`cchip cchip-${tone}`} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="19" className="cchip-body" />
      <circle cx="20" cy="20" r="15.5" className="cchip-stripes" strokeDasharray="6.1 6.1" />
      <circle cx="20" cy="20" r="11.5" className="cchip-inlay" />
      {label && (
        <text x="20" y="20" className="cchip-text" textAnchor="middle" dominantBaseline="central" style={{ fontSize: size }}>
          {label}
        </text>
      )}
    </svg>
  )
}
