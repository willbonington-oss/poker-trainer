import { useEffect, useState } from 'react'
import { equity, type EquityArgs } from '../../coach/equity'
import { cardToString } from '../../engine/cards'

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, (v: number) => void>()

function getWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null
  if (!worker) {
    try {
      worker = new Worker(new URL('../../coach/equity.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (e: MessageEvent<{ id: number; result: { equity: number } }>) => {
        pending.get(e.data.id)?.(e.data.result.equity)
        pending.delete(e.data.id)
      }
    } catch {
      worker = null
    }
  }
  return worker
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
    const w = getWorker()
    if (w) {
      const id = nextId++
      pending.set(id, (v) => live && setResult({ key, value: v }))
      w.postMessage({ id, args: { ...args, iterations: 5000, timeBudgetMs: 400 } })
    } else {
      const t = setTimeout(() => {
        const r = equity({ ...args, iterations: 600, timeBudgetMs: 150 })
        if (live) setResult({ key, value: r.equity })
      }, 0)
      return () => {
        live = false
        clearTimeout(t)
      }
    }
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return result && result.key === key ? result.value : null
}
