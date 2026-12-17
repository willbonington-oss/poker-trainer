import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Table } from '../../src/ui/screens/Table'
import { DEFAULT_SETTINGS } from '../../src/ui/settings'

describe('Table', () => {
  it('renders 6 seats with only your cards face up', () => {
    render(<Table settings={DEFAULT_SETTINGS} seed={3} button={3} botDelayMs={0} />)
    expect(screen.getAllByTestId('seat')).toHaveLength(5) // plus the hero panel
    expect(screen.getByTestId('hero-cards').querySelectorAll('[data-face="up"]')).toHaveLength(2)
    expect(document.querySelectorAll('[data-testid="seat"] [data-face="up"]')).toHaveLength(0)
  })

  it('helpers can be hidden', () => {
    const { rerender } = render(<Table settings={DEFAULT_SETTINGS} seed={3} button={3} botDelayMs={0} />)
    expect(screen.getByTestId('strength-meter')).toBeInTheDocument()
    expect(screen.getByTestId('win-chance')).toBeInTheDocument()
    rerender(<Table settings={{ ...DEFAULT_SETTINGS, showStrength: false, showWinChance: false }} seed={3} button={3} botDelayMs={0} />)
    expect(screen.queryByTestId('strength-meter')).toBeNull()
    expect(screen.queryByTestId('win-chance')).toBeNull()
  })

  it('coach mode asks before a bad all-in', () => {
    render(<Table settings={{ ...DEFAULT_SETTINGS, coachMode: true }} seed={3} button={3} botDelayMs={0} />)
    fireEvent.click(screen.getByRole('button', { name: /all-in/i }))
    expect(screen.getByRole('dialog')).toHaveTextContent(/are you sure/i)
  })
})
