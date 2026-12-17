import { describe, expect, it, vi } from 'vitest'

vi.mock('idb-keyval', () => ({
  get: () => Promise.reject(new Error('no storage')),
  set: () => Promise.reject(new Error('no storage')),
}))

import { defaultProfile, isStorageAvailable, loadProfile, saveProfile } from '../../src/progress/store'

describe('store without storage', () => {
  it('loads defaults and saving does not throw', async () => {
    const p = await loadProfile()
    expect(p).toEqual(defaultProfile())
    expect(isStorageAvailable()).toBe(false)
    await expect(saveProfile({ ...p, xp: 5 })).resolves.toBeUndefined()
    expect((await loadProfile()).xp).toBe(5)
  })
  it('profile never contains a hand in progress', () => {
    expect(Object.keys(defaultProfile())).not.toContain('hand')
  })
})
