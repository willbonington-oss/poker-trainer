import type { Card } from '../engine/cards'

export type Position = 'UTG' | 'UTG1' | 'MP' | 'LJ' | 'HJ' | 'CO' | 'BTN' | 'SB' | 'BB'
export type ChartAction = 'raise' | 'call' | 'fold'
export type Mode = 'simple' | 'pro'

const R = 'AKQJT98765432'
const rIdx = (c: string) => R.indexOf(c)
const EARLY: Position[] = ['UTG', 'UTG1', 'MP', 'LJ', 'HJ', 'CO']

export const POSITION_NAMES: Record<Position, string> = {
  UTG: 'Under the Gun',
  UTG1: 'Under the Gun +1',
  MP: 'Middle',
  LJ: 'Lojack',
  HJ: 'Hijack',
  CO: 'Cutoff',
  BTN: 'Button',
  SB: 'Small Blind',
  BB: 'Big Blind',
}

export function positionOf(seatIndex: number, button: number, tableSize: number): Position {
  const off = (seatIndex - button + tableSize) % tableSize
  if (tableSize === 2) return off === 0 ? 'BTN' : 'BB'
  if (off === 0) return 'BTN'
  if (off === 1) return 'SB'
  if (off === 2) return 'BB'
  const others = EARLY.slice(EARLY.length - (tableSize - 3))
  return others[off - 3]
}

/** Positions in seat order after the button for a table size (for the Ranges screen). */
export function positionsFor(tableSize: number): Position[] {
  return Array.from({ length: tableSize }, (_, k) => positionOf(k, 0, tableSize))
}

export function handCode(hole: Card[]): string {
  const [a, b] = hole[0].rank >= hole[1].rank ? hole : [hole[1], hole[0]]
  const ca = R[14 - a.rank]
  const cb = R[14 - b.rank]
  if (a.rank === b.rank) return ca + cb
  return ca + cb + (a.suit === b.suit ? 's' : 'o')
}

export function allHandCodes(): string[] {
  const out: string[] = []
  for (let i = 0; i < 13; i++)
    for (let j = 0; j < 13; j++) {
      if (i === j) out.push(R[i] + R[i])
      else if (i < j) out.push(R[i] + R[j] + 's')
      else out.push(R[j] + R[i] + 'o')
    }
  return out
}

/** Number of card combos a hand code represents. */
export function combos(code: string): number {
  return code.length === 2 ? 6 : code[2] === 's' ? 4 : 12
}

export function parseRange(spec: string): string[] {
  const out: string[] = []
  for (const raw of spec.split(',').map((t) => t.trim()).filter(Boolean)) {
    if (raw.includes('-')) {
      const [from, to] = raw.split('-')
      if (from.length === 2) {
        for (let k = rIdx(from[0]); k <= rIdx(to[0]); k++) out.push(R[k] + R[k])
      } else {
        for (let k = rIdx(from[1]); k <= rIdx(to[1]); k++) out.push(from[0] + R[k] + from[2])
      }
    } else if (raw.endsWith('+')) {
      const t = raw.slice(0, -1)
      if (t.length === 2) {
        for (let k = 0; k <= rIdx(t[0]); k++) out.push(R[k] + R[k])
      } else {
        for (let k = rIdx(t[0]) + 1; k <= rIdx(t[1]); k++) out.push(t[0] + R[k] + t[2])
      }
    } else out.push(raw)
  }
  return out
}

const OPEN: Record<Position, string> = {
  UTG: '77+, ATs+, KTs+, QTs+, JTs, AJo+, KQo',
  UTG1: '66+, A9s+, KTs+, QTs+, JTs, T9s, AJo+, KQo',
  MP: '55+, A8s+, K9s+, Q9s+, J9s+, T9s, 98s, ATo+, KJo+',
  LJ: '44+, A2s+, K9s+, Q9s+, J9s+, T9s, 98s, 87s, ATo+, KJo+, QJo',
  HJ: '33+, A2s+, K8s+, Q9s+, J9s+, T8s+, 97s+, 87s, 76s, A9o+, KTo+, QJo',
  CO: '22+, A2s+, K6s+, Q8s+, J8s+, T8s+, 97s+, 86s+, 76s, 65s, A8o+, KTo+, QTo+, JTo',
  BTN: '22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, K8o+, Q9o+, J9o+, T9o, 98o',
  SB: '22+, A2s+, K5s+, Q7s+, J8s+, T8s+, 97s+, 87s, 76s, 65s, A4o+, K9o+, QTo+, JTo',
  BB: '22+, A2s+, K5s+, Q7s+, J8s+, T8s+, 97s+, 87s, 76s, 65s, A4o+, K9o+, QTo+, JTo',
}

const THREE_BET_TIGHT = 'QQ+, AKs, AKo, A5s'
const THREE_BET_WIDE = 'JJ+, AQs+, AKo, KQs, A5s-A4s'
const CALL_EARLY = 'TT-77, AQs-AJs, KQs, KJs, QJs, JTs, AQo'
const CALL_LATE = 'TT-22, AJs-A2s, KJs-KTs, QJs-QTs, JTs, T9s, 98s, 87s, 76s, AQo-AJo, KQo'
const CALL_BB = CALL_LATE + ', K9s, Q9s, J9s, T8s, 97s, 65s, 54s, ATo, KJo, QJo, JTo'

/** Chen-style preflop score used to order hands (higher is better). */
export function handScore(code: string): number {
  const hi = 14 - rIdx(code[0])
  const lo = 14 - rIdx(code[1])
  const base = (r: number) => (r === 14 ? 10 : r === 13 ? 8 : r === 12 ? 7 : r === 11 ? 6 : r / 2)
  if (code.length === 2) return Math.max(5, base(hi) * 2)
  let s = base(hi)
  if (code[2] === 's') s += 2
  const gap = hi - lo - 1
  s -= gap === 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5
  if (gap <= 1 && hi < 12) s += 1
  return s
}

function trimPro(codes: string[]): string[] {
  const sorted = codes.slice().sort((a, b) => handScore(b) - handScore(a))
  return sorted.slice(0, Math.ceil(sorted.length * 0.85))
}

function chart(entries: [string[], ChartAction][]): Record<string, ChartAction> {
  const c: Record<string, ChartAction> = {}
  for (const code of allHandCodes()) c[code] = 'fold'
  for (const [codes, act] of entries) for (const code of codes) c[code] = act
  return c
}

const cache = new Map<string, Record<string, ChartAction>>()

export function openChart(pos: Position, mode: Mode): Record<string, ChartAction> {
  const key = `open-${pos}-${mode}`
  if (!cache.has(key)) {
    let codes = parseRange(OPEN[pos])
    if (mode === 'pro') codes = trimPro(codes)
    cache.set(key, chart([[codes, 'raise']]))
  }
  return cache.get(key)!
}

export function facingRaiseChart(pos: Position, mode: Mode): Record<string, ChartAction> {
  const key = `face-${pos}-${mode}`
  if (!cache.has(key)) {
    const late = pos === 'BTN' || pos === 'SB' || pos === 'BB' || pos === 'CO'
    let call = parseRange(pos === 'BB' ? CALL_BB : late ? CALL_LATE : CALL_EARLY)
    const raise = parseRange(late ? THREE_BET_WIDE : THREE_BET_TIGHT)
    if (mode === 'pro') call = trimPro(call)
    cache.set(key, chart([[call, 'call'], [raise, 'raise']]))
  }
  return cache.get(key)!
}

/** Share of all 1326 starting combos in a list of hand codes. */
export function rangePercent(codes: string[]): number {
  return codes.reduce((a, c) => a + combos(c), 0) / 1326
}
