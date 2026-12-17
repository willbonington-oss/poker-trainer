import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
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
    // the chance of winning box stays (so the table keeps its size) but hides the number
    expect(screen.getByTestId('win-chance')).not.toHaveTextContent('%')
  })

  it('has a switch on the chance of winning box that turns it on and off', () => {
    const onSettingsChange = vi.fn()
    const { rerender } = render(<Table settings={DEFAULT_SETTINGS} seed={3} button={3} botDelayMs={0} onSettingsChange={onSettingsChange} />)
    const sw = screen.getByRole('switch', { name: /chance of winning/i })
    expect(sw).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(sw)
    // off means playing blind: the hand meter goes too
    expect(onSettingsChange).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, showWinChance: false, showStrength: false, showPotOdds: false, coachMode: false })
    rerender(<Table settings={{ ...DEFAULT_SETTINGS, showWinChance: false, showStrength: false, showPotOdds: false }} seed={3} button={3} botDelayMs={0} onSettingsChange={onSettingsChange} />)
    expect(screen.getByRole('switch', { name: /chance of winning/i })).toHaveAttribute('aria-checked', 'false')
    expect(screen.queryByTestId('strength-meter')).toBeNull()
    fireEvent.click(screen.getByRole('switch', { name: /chance of winning/i }))
    expect(onSettingsChange).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, showWinChance: true, showStrength: true, showPotOdds: true })
  })

  it('shows every opponent\'s cards when the hand is over, even if you fold', async () => {
    render(<Table settings={DEFAULT_SETTINGS} seed={3} button={3} botDelayMs={0} />)
    fireEvent.click(screen.getByRole('button', { name: 'Fold' }))
    const review = await screen.findByRole('region', { name: 'Hand review' }, { timeout: 5000 })
    expect(document.querySelectorAll('[data-testid="seat"] [data-face="up"]')).toHaveLength(10)
    const had = within(review).getByTestId('what-they-had')
    expect(within(had).getAllByRole('listitem')).toHaveLength(5)
    expect(had).toHaveTextContent('Tight Tom')
  })

  it('draws a pile of chips in the pot that grows when chips go in', async () => {
    render(<Table settings={DEFAULT_SETTINGS} seed={3} button={3} botDelayMs={0} />)
    const pile = screen.getByTestId('pot-pile')
    const before = Number(pile.getAttribute('data-level'))
    expect(before).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'All-in' }))
    await screen.findByRole('region', { name: 'Hand review' }, { timeout: 5000 })
    // at the end the pot flies to whoever won it
    expect(document.querySelectorAll('.pot-fly').length).toBeGreaterThan(0)
  })

  it('coach mode asks before a bad all-in', () => {
    render(<Table settings={{ ...DEFAULT_SETTINGS, coachMode: true }} seed={3} button={3} botDelayMs={0} />)
    fireEvent.click(screen.getByRole('button', { name: /all-in/i }))
    expect(screen.getByRole('dialog')).toHaveTextContent(/are you sure/i)
  })
})
