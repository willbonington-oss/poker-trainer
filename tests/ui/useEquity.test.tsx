import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parseCards } from '../../src/engine/cards'

type Mode = 'silent' | 'error' | 'throws'
let mode: Mode = 'silent'
let created = 0

class FakeWorker {
  onmessage: ((e: MessageEvent) => void) | null = null
  onerror: ((e: Event) => void) | null = null
  constructor() {
    created++
    if (mode === 'throws') throw new Error('cannot start worker')
  }
  postMessage() {
    if (mode === 'error') setTimeout(() => this.onerror?.(new Event('error')), 10)
    // 'silent': never answers, like a worker iOS paused in the background
  }
  terminate() {}
}

const args = { hole: parseCards('As Ah'), board: [], opponents: ['any' as const] }

async function loadHook() {
  vi.resetModules()
  return (await import('../../src/ui/hooks/useEquity')).useEquity
}

describe('useEquity when the worker lets us down', () => {
  beforeEach(() => {
    created = 0
    vi.stubGlobal('Worker', FakeWorker)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('still shows a chance of winning when the worker never answers', async () => {
    mode = 'silent'
    const useEquity = await loadHook()
    const { result } = renderHook(() => useEquity(args))
    expect(result.current).toBeNull()
    await waitFor(() => expect(result.current).not.toBeNull(), { timeout: 4000 })
    expect(result.current!).toBeGreaterThan(0.7)
  })

  it('still shows a chance of winning when the worker errors', async () => {
    mode = 'error'
    const useEquity = await loadHook()
    const { result } = renderHook(() => useEquity(args))
    await waitFor(() => expect(result.current).not.toBeNull(), { timeout: 1000 })
    expect(result.current!).toBeGreaterThan(0.7)
  })

  it('starts a fresh worker for the next hand after one fails', async () => {
    mode = 'error'
    const useEquity = await loadHook()
    const { result, rerender } = renderHook(({ a }) => useEquity(a), { initialProps: { a: args } })
    await waitFor(() => expect(result.current).not.toBeNull(), { timeout: 1000 })
    rerender({ a: { ...args, hole: parseCards('Ks Kh') } })
    await waitFor(() => expect(result.current).not.toBeNull(), { timeout: 1000 })
    expect(created).toBe(2)
  })
})
