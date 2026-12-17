import { equity, type EquityArgs } from './equity'

self.onmessage = (e: MessageEvent<{ id: number; args: EquityArgs }>) => {
  const { id, args } = e.data
  const result = equity({ ...args, rng: undefined })
  ;(self as unknown as Worker).postMessage({ id, result })
}
