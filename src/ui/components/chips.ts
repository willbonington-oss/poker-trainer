/** The chips you can tap, smallest first. */
export const CHIP_VALUES = [1, 5, 25, 100] as const
export type ChipValue = (typeof CHIP_VALUES)[number]

/** Splits an amount into chips, biggest first, the way a dealer would. */
export function breakIntoChips(amount: number, denominations: readonly number[] = CHIP_VALUES): number[] {
  const out: number[] = []
  let left = Math.max(0, Math.floor(amount))
  for (const v of [...denominations].sort((a, b) => b - a)) {
    while (left >= v) {
      out.push(v)
      left -= v
    }
  }
  return out
}

/** How big to draw the pot pile: 0 (empty) to 6 (huge), relative to a 100 big blind buy-in. */
export function potPileLevel(pot: number, bigBlind = 2): number {
  if (pot <= 0) return 0
  pot = (pot * 2) / bigBlind // measured as if the blinds were 1/2
  const steps = [6, 15, 35, 80, 160]
  return 1 + steps.filter((s) => pot >= s).length
}
