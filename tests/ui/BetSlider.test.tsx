import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { BetSlider } from '../../src/ui/components/BetSlider'

describe('BetSlider', () => {
  it('flags an over-pot bet with a strong hand and offers the suggested size', () => {
    const onChange = vi.fn()
    render(<BetSlider pot={40} min={4} max={200} value={60} onChange={onChange} cat="strong" street="flop" facing={0} />)
    const root = screen.getByTestId('bet-slider')
    expect(root).toHaveAttribute('data-verdict', 'too-big')
    expect(screen.getByText(/more than the pot/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /use suggested/i }))
    expect(onChange).toHaveBeenCalledWith(26)
  })

  it('shows a good verdict for half pot', () => {
    render(<BetSlider pot={40} min={4} max={200} value={20} onChange={() => {}} cat="strong" street="flop" facing={0} />)
    expect(screen.getByTestId('bet-slider')).toHaveAttribute('data-verdict', 'good')
    expect(screen.getByText('1/2 pot')).toBeInTheDocument()
  })
})
