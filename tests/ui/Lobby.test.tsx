import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Lobby } from '../../src/ui/screens/Lobby'

describe('Lobby: pick a mode and a buy-in', () => {
  it('career only lets you buy in for what your bankroll covers', () => {
    const onStart = vi.fn()
    render(<Lobby bank={2_000} onStart={onStart} />)
    expect(screen.getByRole('button', { name: /^£50 buy-in/ })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /^£10 buy-in/ }))
    fireEvent.click(screen.getByRole('button', { name: /sit down/i }))
    expect(onStart).toHaveBeenCalledWith('career', 1_000)
  })

  it('free play lets you sit at £100 million', () => {
    const onStart = vi.fn()
    render(<Lobby bank={2_000} onStart={onStart} />)
    fireEvent.click(screen.getByRole('tab', { name: /free play/i }))
    fireEvent.click(screen.getByRole('button', { name: /^£100m buy-in/ }))
    fireEvent.click(screen.getByRole('button', { name: /sit down/i }))
    expect(onStart).toHaveBeenCalledWith('free', 10_000_000_000)
  })

  it('takes your own amount, and shows the blinds you will play', () => {
    const onStart = vi.fn()
    render(<Lobby bank={2_000} onStart={onStart} />)
    fireEvent.click(screen.getByRole('tab', { name: /free play/i }))
    fireEvent.change(screen.getByLabelText(/your own amount/i), { target: { value: '2.5k' } })
    expect(screen.getByText(/blinds £12.50\/£25/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /sit down/i }))
    expect(onStart).toHaveBeenCalledWith('free', 250_000)
  })

  it('in career, your own amount cannot be more than your bankroll', () => {
    render(<Lobby bank={2_000} onStart={() => {}} />)
    fireEvent.change(screen.getByLabelText(/your own amount/i), { target: { value: '50' } })
    expect(screen.getByText(/more than your bankroll/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sit down/i })).toBeDisabled()
  })
})
