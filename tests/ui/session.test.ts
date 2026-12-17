import { describe, expect, it } from 'vitest'
import { createSession, nextHand, refillHuman } from '../../src/ui/session'

describe('session', () => {
  it('starts a hand with the requested table size', () => {
    const s = createSession({ tableSize: 6, seed: 1 })
    expect(s.hand!.seats).toHaveLength(6)
    expect(s.hand!.seats[0].isHuman).toBe(true)
    expect(s.hand!.seats.slice(1).every((x) => x.botId)).toBe(true)
  })

  it('restacks a busted bot to 200 on the next hand', () => {
    let s = createSession({ tableSize: 3, seed: 1 })
    s = { ...s, hand: { ...s.hand!, street: 'showdown', seats: s.hand!.seats.map((x, i) => ({ ...x, stack: i === 1 ? 0 : 300 })) } }
    s = nextHand(s)
    expect(s.stacks[1]).toBe(200)
    expect(s.hand!.seats.every((x) => x.stack + x.totalCommitted > 0)).toBe(true)
  })

  it('a busted player needs a refill before the next hand starts', () => {
    let s = createSession({ tableSize: 3, seed: 1 })
    s = { ...s, hand: { ...s.hand!, street: 'showdown', seats: s.hand!.seats.map((x, i) => ({ ...x, stack: i === 0 ? 0 : 300 })) } }
    s = nextHand(s)
    expect(s.needsRefill).toBe(true)
    expect(s.hand).toBeNull()
    s = refillHuman(s)
    expect(s.needsRefill).toBe(false)
    expect(s.hand).not.toBeNull()
    expect(s.stacks[0]).toBe(200)
  })

  it('moves the button each hand', () => {
    let s = createSession({ tableSize: 4, seed: 1 })
    const b = s.hand!.button
    s = { ...s, hand: { ...s.hand!, street: 'showdown' } }
    s = nextHand(s)
    expect(s.hand!.button).toBe((b + 1) % 4)
  })
})

describe('session at a chosen buy-in', () => {
  it('seats everyone with the buy-in and plays the matching blinds', () => {
    const s = createSession({ tableSize: 6, seed: 1, buyIn: 500, blinds: { sb: 2, bb: 5 } })
    expect(s.hand!.bigBlind).toBe(5)
    const posted = s.hand!.seats.map((x) => x.stack + x.committed)
    expect(posted.every((v) => v === 500)).toBe(true)
  })

  it('later hands keep the same blinds, and a refill is the buy-in', () => {
    let s = createSession({ tableSize: 3, seed: 1, buyIn: 10_000_000_000, blinds: { sb: 50_000_000, bb: 100_000_000 } })
    s = { ...s, hand: { ...s.hand!, seats: s.hand!.seats.map((x, i) => (i === 0 ? { ...x, stack: 0, committed: 0 } : x)) } }
    s = nextHand(s)
    expect(s.needsRefill).toBe(true)
    s = refillHuman(s)
    expect(s.hand!.bigBlind).toBe(100_000_000)
    expect(s.hand!.seats[0].stack + s.hand!.seats[0].committed).toBe(10_000_000_000)
  })
})
