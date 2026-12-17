import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { ChipTray } from '../../src/ui/components/ChipTray'

const base = { pot: 40, min: 4, max: 200, cat: 'strong' as const, street: 'flop' as const, facing: 0 }

describe('ChipTray', () => {
  it('adds the chip you tap to your bet', () => {
    const onChange = vi.fn()
    render(<ChipTray {...base} value={10} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add 5' }))
    expect(onChange).toHaveBeenCalledWith(15)
  })

  it('stops at all-in when a chip would take you past your stack', () => {
    const onChange = vi.fn()
    render(<ChipTray {...base} value={190} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Add 25' }))
    expect(onChange).toHaveBeenCalledWith(200)
  })

  it('clears your bet', () => {
    const onChange = vi.fn()
    render(<ChipTray {...base} value={30} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Clear bet' }))
    expect(onChange).toHaveBeenCalledWith(0)
  })

  it('asks you to tap chips before you have bet anything', () => {
    render(<ChipTray {...base} value={0} onChange={() => {}} />)
    expect(screen.getByTestId('chip-tray')).toHaveAttribute('data-verdict', 'none')
    expect(screen.getByText(/tap chips/i)).toBeInTheDocument()
  })

  it('flags an over-pot bet with a strong hand and offers the suggested size', () => {
    const onChange = vi.fn()
    render(<ChipTray {...base} value={60} onChange={onChange} />)
    expect(screen.getByTestId('chip-tray')).toHaveAttribute('data-verdict', 'too-big')
    expect(screen.getByText(/more than the pot/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /use suggested/i }))
    expect(onChange).toHaveBeenCalledWith(26)
  })

  it('shows a good verdict for half pot, and the half pot shortcut sets it', () => {
    const onChange = vi.fn()
    render(<ChipTray {...base} value={20} onChange={onChange} />)
    expect(screen.getByTestId('chip-tray')).toHaveAttribute('data-verdict', 'good')
    expect(screen.getByText('1/2 pot')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '1/2' }))
    expect(onChange).toHaveBeenCalledWith(20)
  })

  it('gives no advice when you are playing blind', () => {
    render(<ChipTray {...base} value={60} onChange={() => {}} coach={false} />)
    expect(screen.getByTestId('chip-tray')).toHaveAttribute('data-verdict', 'none')
    expect(screen.queryByText(/more than the pot/i)).toBeNull()
    expect(screen.queryByRole('button', { name: /use suggested/i })).toBeNull()
    expect(screen.getByRole('button', { name: '1/2' })).toBeInTheDocument()
  })

  it('does not promise coach help before you bet when playing blind', () => {
    render(<ChipTray {...base} value={0} onChange={() => {}} coach={false} />)
    expect(screen.queryByText(/coach/i)).toBeNull()
  })
})
