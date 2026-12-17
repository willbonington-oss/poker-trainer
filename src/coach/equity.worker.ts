import { equity, type EquityArgs } from './equity'

self.onmessage = (e: MessageEvent<{ id: number; args: EquityArgs }>) => {
  const { id, args } = e.data
  try {
    const result = equity({ ...args, rng: undefined })
    ;(self as unknown as Worker).postMessage({ id, result })
  } catch (err) {
    // Always answer, so the page never waits forever.
    ;(self as unknown as Worker).postMessage({ id, error: String(err) })
  }
}
