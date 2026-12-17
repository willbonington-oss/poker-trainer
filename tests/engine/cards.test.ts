import { describe, expect, it } from 'vitest'
import { cardToString, newDeck, parseCard, parseCards, seededRng, shuffle } from '../../src/engine/cards'

describe('cards', () => {
  it('newDeck has 52 unique cards', () => {
    const d = newDeck()
    expect(d).toHaveLength(52)
    expect(new Set(d.map(cardToString)).size).toBe(52)
  })
  it('parses and prints cards', () => {
    expect(parseCard('As')).toEqual({ rank: 14, suit: 's' })
    expect(cardToString(parseCard('Td'))).toBe('Td')
    expect(parseCards('2c 9h').map(cardToString)).toEqual(['2c', '9h'])
  })
  it('shuffle is deterministic for a seed and keeps all cards', () => {
    const a = shuffle(newDeck(), seededRng(1)).map(cardToString)
    const b = shuffle(newDeck(), seededRng(1)).map(cardToString)
    const c = shuffle(newDeck(), seededRng(2)).map(cardToString)
    expect(a).toEqual(b)
    expect(a).not.toEqual(c)
    expect(new Set(a).size).toBe(52)
  })
})
