import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Home } from '../../src/ui/screens/Home'
import { Ranges } from '../../src/ui/screens/Ranges'
import { StatsScreen } from '../../src/ui/screens/Stats'
import { SettingsScreen } from '../../src/ui/screens/Settings'
import { defaultProfile } from '../../src/progress/store'
import { DEFAULT_SETTINGS } from '../../src/ui/settings'
import { isoWeek, todayString } from '../../src/progress/stats'

describe('Home', () => {
  it('shows progress and the main buttons', () => {
    const p = { ...defaultProfile(), xp: 650, streak: 4, bank: 124_000 }
    render(<Home profile={p} storageAvailable onGo={() => {}} />)
    expect(screen.getByText('Regular')).toBeInTheDocument()
    expect(screen.getByText(/4 day streak/i)).toBeInTheDocument()
    expect(screen.getByText('£1,240')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    for (const name of ['Play', 'Daily Drill', 'Drills', 'Ranges', 'Stats']) {
      expect(screen.getByRole('button', { name: new RegExp(`^${name}`) })).toBeInTheDocument()
    }
  })
  it('warns when progress cannot be saved', () => {
    render(<Home profile={defaultProfile()} storageAvailable={false} onGo={() => {}} />)
    expect(screen.getByText(/progress will not be saved/i)).toBeInTheDocument()
  })
})

describe('Ranges', () => {
  it('renders a 13 by 13 grid that changes with position', () => {
    render(<Ranges tableSize={6} />)
    const cells = screen.getAllByTestId('range-cell')
    expect(cells).toHaveLength(169)
    const before = cells.filter((c) => c.dataset.action === 'raise').length
    fireEvent.click(screen.getByRole('button', { name: 'BTN' }))
    const after = screen.getAllByTestId('range-cell').filter((c) => c.dataset.action === 'raise').length
    expect(after).toBeGreaterThan(before)
    expect(screen.getByText(/Raise/)).toBeInTheDocument()
    expect(screen.getByText(/Fold/)).toBeInTheDocument()
  })
})

describe('Stats', () => {
  it('leads with the over-bet rate', () => {
    const p = defaultProfile()
    p.stats.betsByWeek[isoWeek(todayString())] = { bets: 10, over: 3 }
    render(<StatsScreen profile={p} />)
    expect(screen.getByTestId('overbet-headline')).toHaveTextContent('30%')
  })
})

describe('Settings', () => {
  it('changes table size and grading', () => {
    const onChange = vi.fn()
    render(<SettingsScreen settings={DEFAULT_SETTINGS} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText(/players at the table/i), { target: { value: '9' } })
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ tableSize: 9 }))
    fireEvent.click(screen.getByLabelText(/pro/i))
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ grading: 'pro' }))
    fireEvent.click(screen.getByLabelText(/coach mode/i))
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ coachMode: true }))
  })
})
