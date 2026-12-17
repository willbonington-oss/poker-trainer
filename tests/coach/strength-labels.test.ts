import { describe, expect, it } from 'vitest'
import { CAT_WORD, strengthOf } from '../../src/coach/strength'
import { newDeck, seededRng, shuffle } from '../../src/engine/cards'

describe('strength labels', () => {
  it('never repeat the word shown above them (no "Weak Weak hand")', () => {
    const rng = seededRng(7)
    for (let i = 0; i < 3000; i++) {
      const deck = shuffle(newDeck(), rng)
      const boardSize = [0, 3, 4, 5][i % 4]
      const s = strengthOf(deck.slice(0, 2), deck.slice(2, 2 + boardSize))
      const word = CAT_WORD[s.cat].split(' ')[0].toLowerCase()
      expect(s.label.toLowerCase().split(/[\s,]+/), `${CAT_WORD[s.cat]} ${s.label}`).not.toContain(word)
    }
  })
})
