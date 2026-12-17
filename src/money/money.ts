/** All money is held in whole pence, so £100 million still adds up exactly. */

/** Buy-ins you can tap, in pence: £5 up to £100 million. */
export const BUY_IN_PRESETS = [500, 1_000, 2_000, 5_000, 10_000, 50_000, 100_000, 1_000_000, 10_000_000, 100_000_000, 10_000_000_000]
export const MIN_BUY_IN = 200 // £2: blinds of 1p/2p
export const MAX_BUY_IN = 100_000_000_000 // £1bn
/** Career mode starts here: £1,000. */
export const START_BANK = 100_000

const trim = (x: number) => {
  const s = x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2)
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s
}

/** 5p, £1.50, £1,234, £12.5k, £1.5m, £100m. */
export function formatMoney(pence: number): string {
  const p = Math.round(pence)
  if (p < 0) return `-${formatMoney(-p)}`
  if (p === 0) return '£0'
  if (p < 100) return `${p}p`
  const pounds = p / 100
  if (pounds < 10_000) {
    const whole = Number.isInteger(pounds)
    return `£${pounds.toLocaleString('en-GB', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`
  }
  if (pounds < 1_000_000) return `£${trim(pounds / 1_000)}k`
  if (pounds < 1_000_000_000) return `£${trim(pounds / 1_000_000)}m`
  return `£${trim(pounds / 1_000_000_000)}bn`
}

/** Blinds for a buy-in: the big blind is about a hundredth of it, the small blind about half that. */
export function stakesFor(buyIn: number): { sb: number; bb: number } {
  const bb = Math.max(2, Math.round(buyIn / 100))
  return { sb: Math.max(1, Math.floor(bb / 2)), bb }
}

/** The chip tray: chips worth 1, 5, 25 and 100 small blinds. */
export function chipValuesFor(sb: number): number[] {
  return [1, 5, 25, 100].map((m) => m * sb)
}

/** Reads "37", "£1,500.50", "2.5k" or "100m" as pence. Null if it is not a number. */
export function parsePounds(text: string): number | null {
  const m = text.trim().toLowerCase().replace(/[£,\s]/g, '').match(/^(\d+(?:\.\d+)?)(k|m|bn)?$/)
  if (!m) return null
  const mult = m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : m[2] === 'bn' ? 1e9 : 1
  return Math.round(Number(m[1]) * mult * 100)
}
