import { describe, expect, it } from 'vitest'
import { BUY_IN_PRESETS, chipValuesFor, formatMoney, parsePounds, stakesFor } from '../../src/money/money'

describe('money', () => {
  it('shows amounts the way a UK player reads them', () => {
    expect(formatMoney(5)).toBe('5p')
    expect(formatMoney(150)).toBe('£1.50')
    expect(formatMoney(100)).toBe('£1')
    expect(formatMoney(123400)).toBe('£1,234')
    expect(formatMoney(1_250_000)).toBe('£12.5k')
    expect(formatMoney(12_500_000)).toBe('£125k')
    expect(formatMoney(150_000_000)).toBe('£1.5m')
    expect(formatMoney(10_000_000_000)).toBe('£100m')
    expect(formatMoney(0)).toBe('£0')
  })

  it('sets blinds at about a hundredth of the buy-in, like a real table', () => {
    expect(stakesFor(500)).toEqual({ sb: 2, bb: 5 }) // £5: 2p/5p
    expect(stakesFor(10_000)).toEqual({ sb: 50, bb: 100 }) // £100: 50p/£1
    expect(stakesFor(20_000)).toEqual({ sb: 100, bb: 200 }) // £200: £1/£2
    expect(stakesFor(10_000_000_000)).toEqual({ sb: 50_000_000, bb: 100_000_000 }) // £100m: £500k/£1m
    const odd = stakesFor(3_700) // £37
    expect(Number.isInteger(odd.sb) && Number.isInteger(odd.bb) && odd.sb >= 1 && odd.bb > odd.sb).toBe(true)
  })

  it('gives tray chips worth 1, 5, 25 and 100 small blinds', () => {
    expect(chipValuesFor(50)).toEqual([50, 250, 1250, 5000])
  })

  it('offers buy-ins from £5 to £100 million', () => {
    expect(BUY_IN_PRESETS[0]).toBe(500)
    expect(BUY_IN_PRESETS[BUY_IN_PRESETS.length - 1]).toBe(10_000_000_000)
  })

  it('reads a typed amount in pounds', () => {
    expect(parsePounds('37')).toBe(3_700)
    expect(parsePounds('£1,500.50')).toBe(150_050)
    expect(parsePounds('2.5k')).toBe(250_000)
    expect(parsePounds('100m')).toBe(10_000_000_000)
    expect(parsePounds('abc')).toBeNull()
  })
})
