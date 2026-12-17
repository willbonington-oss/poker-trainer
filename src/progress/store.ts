import { get, set } from 'idb-keyval'
import type { DeckEntry } from '../drills/mistakeDeck'
import { DEFAULT_SETTINGS, type Settings } from '../ui/settings'
import { emptyStats, type Stats } from './stats'

export interface Profile {
  xp: number
  chips: number
  streak: number
  lastActive: string
  badges: string[]
  deck: DeckEntry[]
  settings: Settings
  stats: Stats
}

export const START_BANKROLL = 1000

export const defaultProfile = (): Profile => ({
  xp: 0,
  chips: START_BANKROLL,
  streak: 0,
  lastActive: '',
  badges: [],
  deck: [],
  settings: { ...DEFAULT_SETTINGS },
  stats: emptyStats(),
})

const KEY = 'poker-trainer-profile-v1'
let available = true
let memory: Profile | null = null

export const isStorageAvailable = () => available

export async function loadProfile(): Promise<Profile> {
  if (memory && !available) return structuredClone(memory)
  try {
    const stored = (await get(KEY)) as Partial<Profile> | undefined
    const base = defaultProfile()
    if (!stored) return base
    return {
      ...base,
      ...stored,
      // Older versions could save a negative bankroll.
      chips: Math.max(0, Number.isFinite(stored.chips) ? (stored.chips as number) : base.chips),
      settings: { ...base.settings, ...stored.settings },
      stats: { ...base.stats, ...stored.stats },
    }
  } catch {
    available = false
    return memory ? structuredClone(memory) : defaultProfile()
  }
}

export async function saveProfile(p: Profile): Promise<void> {
  memory = structuredClone(p)
  if (!available) return
  try {
    await set(KEY, p)
  } catch {
    available = false
  }
}
