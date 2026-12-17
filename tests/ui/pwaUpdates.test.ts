import { afterEach, describe, expect, it, vi } from 'vitest'
import { UPDATE_EVERY_MS, watchForUpdates } from '../../src/pwa'

function fakeRegistration() {
  return { update: vi.fn(() => Promise.resolve()) } as unknown as ServiceWorkerRegistration & { update: ReturnType<typeof vi.fn> }
}
function setVisibility(v: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('checking for a new version', () => {
  let stop: (() => void) | undefined
  afterEach(() => {
    stop?.()
    vi.useRealTimers()
  })

  it('checks when you come back to the app', () => {
    const reg = fakeRegistration()
    stop = watchForUpdates(reg)
    setVisibility('hidden')
    expect(reg.update).not.toHaveBeenCalled()
    setVisibility('visible')
    expect(reg.update).toHaveBeenCalledTimes(1)
  })

  it('checks every hour while the app stays open', () => {
    vi.useFakeTimers()
    const reg = fakeRegistration()
    stop = watchForUpdates(reg)
    vi.advanceTimersByTime(UPDATE_EVERY_MS)
    expect(reg.update).toHaveBeenCalledTimes(1)
  })

  it('a failed check (no internet) does not throw', async () => {
    const reg = { update: vi.fn(() => Promise.reject(new Error('offline'))) } as unknown as ServiceWorkerRegistration
    stop = watchForUpdates(reg)
    setVisibility('visible')
    await Promise.resolve()
  })
})
