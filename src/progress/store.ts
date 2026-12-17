import { get, set } from 'idb-keyval'
import type { DeckEntry } from '../drills/mistakeDeck'
import { DEFAULT_SETTINGS, type Settings } from '../ui/settings'
import { emptyStats, type Stats } from './stats'
import { START_BANK } from '../money/money'

export interface Profile {
  xp: number
  /** Career bankroll in pence. */
  bank: number
  streak: number
  lastActive: string
  badges: string[]
  deck: DeckEntry[]
  settings: Settings
  stats: Stats
}


export const defaultProfile = (): Profile => ({
  xp: 0,
  bank: START_BANK,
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
    const old = stored as Partial<Profile> & { chips?: number }
    const stats = { ...base.stats, ...stored.stats }
    // Older versions kept winnings in chips at 1/2 blinds.
    if (stored.stats && stored.stats.netBB === undefined && typeof stored.stats.net === 'number') stats.netBB = stored.stats.net / 2
    delete stats.net
    // Older versions kept a chip bankroll (1,000 chips becomes £1,000) and could save it negative.
    const bank = Number.isFinite(stored.bank) ? (stored.bank as number) : Number.isFinite(old.chips) ? (old.chips as number) * 100 : base.bank
    const { chips: _chips, ...rest } = old
    void _chips
    return { ...base, ...rest, bank: Math.max(0, bank), settings: { ...base.settings, ...stored.settings }, stats }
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
