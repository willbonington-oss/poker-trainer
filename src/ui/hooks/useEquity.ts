import { useEffect, useState } from 'react'
import { equity, type EquityArgs } from '../../coach/equity'
import { cardToString } from '../../engine/cards'

/** How long to wait for the worker before working it out here instead. */
export const WORKER_TIMEOUT_MS = 1500

interface Waiting {
  done: (v: number) => void
  fail: () => void
}

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, Waiting>()

/** Throws the worker away and tells everyone waiting on it, so the next request starts a fresh one. */
function dropWorker() {
  const w = worker
  worker = null
  try {
    w?.terminate()
  } catch {
    // already gone
  }
  const waiting = [...pending.values()]
  pending.clear()
  waiting.forEach((p) => p.fail())
}

function getWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null
  if (!worker) {
    try {
      const w = new Worker(new URL('../../coach/equity.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent<{ id: number; result?: { equity: number }; error?: string }>) => {
        const p = pending.get(e.data.id)
        pending.delete(e.data.id)
        if (!p) return
        if (e.data.result) p.done(e.data.result.equity)
        else p.fail()
      }
      const broken = () => {
        if (worker === w) dropWorker()
      }
      w.onerror = broken
      w.onmessageerror = broken
      worker = w
    } catch {
      worker = null
    }
  }
  return worker
}

/** A quicker estimate worked out on the page itself. */
function quickEquity(args: EquityArgs): number {
  return equity({ ...args, iterations: 600, timeBudgetMs: 150 }).equity
}

/** Chance of winning (0..1) for the hero, or null while calculating. */
export function useEquity(args: EquityArgs | null): number | null {
  const key = args
    ? `${args.hole.map(cardToString).join('')}|${args.board.map(cardToString).join('')}|${JSON.stringify(args.opponents)}`
    : ''
  const [result, setResult] = useState<{ key: string; value: number } | null>(null)
  useEffect(() => {
    if (!args) return
    let live = true
    let settled = false
    const timers: ReturnType<typeof setTimeout>[] = []
    const show = (v: number) => {
      if (settled) return
      settled = true
      timers.forEach(clearTimeout)
      if (live) setResult({ key, value: v })
    }
    const fallback = () => {
      if (settled) return
      timers.push(
        setTimeout(() => {
          if (live && !settled) show(quickEquity(args))
        }, 0),
      )
    }

    const w = getWorker()
    if (w) {
      const id = nextId++
      pending.set(id, { done: show, fail: fallback })
      timers.push(
        setTimeout(() => {
          if (settled || !pending.has(id)) return
          // No answer: the worker is stuck or was paused. Replace it next time.
          if (worker === w) dropWorker()
          else {
            pending.delete(id)
            fallback()
          }
        }, WORKER_TIMEOUT_MS),
      )
      try {
        w.postMessage({ id, args: { ...args, iterations: 5000, timeBudgetMs: 400 } })
      } catch {
        if (worker === w) dropWorker()
      }
    } else {
      fallback()
    }
    return () => {
      live = false
      timers.forEach(clearTimeout)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return result && result.key === key ? result.value : null
}
