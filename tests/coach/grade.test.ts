import { describe, expect, it } from 'vitest'
import { parseCards } from '../../src/engine/cards'
import { makeSpotState } from '../../src/engine/spot'
import { gradeDecision } from '../../src/coach/grade'

describe('gradeDecision', () => {
  it('opening 72o under the gun is a mistake that mentions position', () => {
    const s = makeSpotState({ tableSize: 9, heroSeat: 3, button: 0, hole: parseCards('7c 2d'), board: [] })
    const g = gradeDecision(s, 3, { type: 'raise', amount: 6 }, 'simple')
    expect(g.grade).toBe('mistake')
    expect(g.reason).toMatch(/Under the Gun/)
  })
  it('opening A5s on the button is great', () => {
    const s = makeSpotState({ tableSize: 6, heroSeat: 0, button: 0, hole: parseCards('Ah 5h'), board: [] })
    expect(gradeDecision(s, 0, { type: 'raise', amount: 6 }, 'simple').grade).toBe('great')
  })
  it('folding air to a pot-size river bet is great', () => {
    const s = makeSpotState({
      tableSize: 6, heroSeat: 0, button: 0, hole: parseCards('2c 4d'),
      board: parseCards('Ks Jh 9c 7d Qh'), pot: 40, facingBet: 40,
    })
    expect(gradeDecision(s, 0, { type: 'fold' }, 'simple').grade).toBe('great')
  })
  it('folding top pair to a small bet is a mistake', () => {
    const s = makeSpotState({
      tableSize: 6, heroSeat: 0, button: 0, hole: parseCards('Ah Kd'),
      board: parseCards('Ks 8c 3d'), pot: 30, facingBet: 10,
    })
    expect(gradeDecision(s, 0, { type: 'fold' }, 'simple').grade).toBe('mistake')
  })
  it('calling a flush draw with a good price is not a mistake', () => {
    const s = makeSpotState({
      tableSize: 6, heroSeat: 0, button: 0, hole: parseCards('Ah 5h'),
      board: parseCards('Kh 8h 2c'), pot: 30, facingBet: 10,
    })
    expect(gradeDecision(s, 0, { type: 'call' }, 'simple').grade).not.toBe('mistake')
  })
  it('over-betting top pair is graded a mistake for sizing', () => {
    const s = makeSpotState({
      tableSize: 6, heroSeat: 0, button: 0, hole: parseCards('Ah Kd'),
      board: parseCards('Ks 8c 3d'), pot: 20,
    })
    const g = gradeDecision(s, 0, { type: 'bet', amount: 60 }, 'simple')
    expect(g.grade).toBe('mistake')
    expect(g.better).toBeDefined()
    expect(gradeDecision(s, 0, { type: 'bet', amount: 12 }, 'simple').grade).toBe('great')
  })
  it('bluffing into Loose Lou is a mistake', () => {
    const s = makeSpotState({
      tableSize: 6, heroSeat: 0, button: 0, hole: parseCards('2c 4d'),
      board: parseCards('Ks Jh 9c'), pot: 20, villainBotIds: ['lou'],
    })
    const g = gradeDecision(s, 0, { type: 'bet', amount: 10 }, 'simple')
    expect(g.grade).toBe('mistake')
    expect(g.reason).toMatch(/calls too much/)
  })
})
