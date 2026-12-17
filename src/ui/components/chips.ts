/** The chips you can tap, smallest first. */
export const CHIP_VALUES = [1, 5, 25, 100] as const
export type ChipValue = (typeof CHIP_VALUES)[number]

/** Splits an amount into chips, biggest first, the way a dealer would. */
export function breakIntoChips(amount: number): ChipValue[] {
  const out: ChipValue[] = []
  let left = Math.max(0, Math.floor(amount))
  for (const v of [...CHIP_VALUES].reverse()) {
    while (left >= v) {
      out.push(v)
      left -= v
    }
  }
  return out
}

/** How big to draw the pot pile: 0 (empty) to 6 (huge), relative to the 200-chip buy-in. */
export function potPileLevel(pot: number): number {
  if (pot <= 0) return 0
  const steps = [6, 15, 35, 80, 160]
  return 1 + steps.filter((s) => pot >= s).length
}
