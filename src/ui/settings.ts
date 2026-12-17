import type { Mode } from '../coach/ranges'

export interface Settings {
  showStrength: boolean
  showWinChance: boolean
  showPotOdds: boolean
  coachMode: boolean
  grading: Mode
  tableSize: number
  sound: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  showStrength: true,
  showWinChance: true,
  showPotOdds: true,
  coachMode: false,
  grading: 'simple',
  tableSize: 6,
  sound: true,
}
