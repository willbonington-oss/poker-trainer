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
