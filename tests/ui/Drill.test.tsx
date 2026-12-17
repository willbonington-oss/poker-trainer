import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Drill } from '../../src/ui/screens/Drill'
import type { Spot } from '../../src/drills/generators'

const spot = (i: number): Spot => ({
  id: `s${i}`, type: i % 2 ? 'odds' : 'preflop', prompt: `Question ${i}?`, hole: [], board: [],
  options: [{ id: 'a', label: 'Right' }, { id: 'b', label: 'Wrong' }], correct: ['a'], explanation: `Because ${i}.`,
})

describe('Drill screen', () => {
  it('shows the result, explanation and a Next button after answering', () => {
    const onAnswered = vi.fn()
    render(<Drill spots={[spot(1), spot(2)]} mode="simple" onAnswered={onAnswered} />)
    fireEvent.click(screen.getByRole('button', { name: 'Wrong' }))
    expect(screen.getByText('Mistake')).toBeInTheDocument()
    expect(screen.getByText('Because 1.')).toBeInTheDocument()
    expect(onAnswered).toHaveBeenCalledWith(expect.objectContaining({ correct: false, spotId: 's1', type: 'odds' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Question 2?')).toBeInTheDocument()
  })

  it('a daily drill ends after 15 spots with a score and weakest area', () => {
    const onFinished = vi.fn()
    const spots = Array.from({ length: 15 }, (_, i) => spot(i))
    render(<Drill spots={spots} daily mode="simple" onFinished={onFinished} />)
    for (let i = 0; i < 15; i++) {
      fireEvent.click(screen.getByRole('button', { name: i % 2 ? 'Wrong' : 'Right' }))
      fireEvent.click(screen.getByRole('button', { name: i === 14 ? 'See results' : 'Next' }))
    }
    expect(screen.getByText(/8 \/ 15/)).toBeInTheDocument()
    expect(screen.getByText(/Odds and outs/)).toBeInTheDocument()
    expect(onFinished).toHaveBeenCalledWith({ score: 8, total: 15, daily: true })
  })

  it('free practice keeps going until you finish', () => {
    const onFinished = vi.fn()
    render(<Drill drillType="odds" seed={2} mode="simple" onFinished={onFinished} />)
    for (let i = 0; i < 20; i++) {
      fireEvent.click(screen.getAllByRole('button', { name: /outs|%/ })[0])
      fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    }
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    expect(onFinished).toHaveBeenCalledWith(expect.objectContaining({ total: 20, daily: false }))
  })
})
