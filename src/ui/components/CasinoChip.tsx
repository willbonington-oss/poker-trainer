/** A casino chip drawn in SVG: coloured body, white edge stripes, value in the middle. */
export function CasinoChip({ value }: { value: number }) {
  const tone = value >= 100 ? 'black' : value >= 25 ? 'green' : value >= 5 ? 'red' : 'white'
  return (
    <svg className={`cchip cchip-${tone}`} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="19" className="cchip-body" />
      <circle cx="20" cy="20" r="15.5" className="cchip-stripes" strokeDasharray="6.1 6.1" />
      <circle cx="20" cy="20" r="11.5" className="cchip-inlay" />
      <text x="20" y="20" className="cchip-text" textAnchor="middle" dominantBaseline="central">
        {value}
      </text>
    </svg>
  )
}
