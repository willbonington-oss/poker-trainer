export function Chip({ color = 'red' }: { color?: 'red' | 'blue' | 'black' | 'gold' }) {
  return (
    <svg className={`chip chip-${color}`} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" className="chip-body" />
      <circle cx="12" cy="12" r="11" className="chip-edge" strokeDasharray="4.3 4.3" />
      <circle cx="12" cy="12" r="6.5" className="chip-inlay" />
    </svg>
  )
}

export function ChipStack({ amount, label }: { amount: number; label?: string }) {
  if (amount <= 0) return null
  const color = amount >= 100 ? 'black' : amount >= 25 ? 'blue' : 'red'
  return (
    <span className="chipstack" aria-label={label ?? `${amount} chips`}>
      <Chip color={color} />
      <span className="num">{amount}</span>
    </span>
  )
}
