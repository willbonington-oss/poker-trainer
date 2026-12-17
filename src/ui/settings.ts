import type { Mode } from '../coach/ranges'

export interface Settings {
  showStrength: boolean
  showWinChance: boolean
  showPotOdds: boolean
  coachMode: boolean
  grading: Mode
  tableSize: number
  sound: boolean
  /** The last table you picked, so the picker starts there. */
  lastMode?: 'career' | 'free'
  lastBuyIn?: number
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
