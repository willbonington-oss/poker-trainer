import { describe, expect, it } from 'vitest'
import { breakIntoChips, potPileLevel } from '../../src/ui/components/chips'

describe('chips', () => {
  it('breaks an amount into the fewest chips, biggest first', () => {
    expect(breakIntoChips(137)).toEqual([100, 25, 5, 5, 1, 1])
    expect(breakIntoChips(0)).toEqual([])
  })

  it('the pot pile grows in steps as the pot gets bigger', () => {
    expect(potPileLevel(0)).toBe(0)
    expect(potPileLevel(3)).toBe(1)
    expect(potPileLevel(10)).toBe(2)
    expect(potPileLevel(40)).toBe(4)
    expect(potPileLevel(400)).toBe(6)
    const levels = [1, 5, 10, 20, 50, 100, 200, 400].map((v) => potPileLevel(v))
    expect([...levels].sort((a, b) => a - b)).toEqual(levels)
  })
})
