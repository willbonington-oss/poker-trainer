import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { seededRng } from './engine/cards'
import { buildDailyDrill } from './drills/daily'
import { DRILL_NAMES, DRILL_TYPES, type DrillType } from './drills/generators'
import { BUY_IN_PRESETS, formatMoney, START_BANK } from './money/money'
import { defaultProfile, isStorageAvailable, loadProfile, saveProfile, type Profile } from './progress/store'
import { accuracy, todayString } from './progress/stats'
import { applyDrill, applyDrillFinished, applyHand, BADGES, levelFor } from './progress/xp'
import { Drill, type DrillAnswer } from './ui/screens/Drill'
import { Home, type ScreenName } from './ui/screens/Home'
import { Lobby, type Mode } from './ui/screens/Lobby'
import { Ranges } from './ui/screens/Ranges'
import { SettingsScreen } from './ui/screens/Settings'
import { StatsScreen } from './ui/screens/Stats'
import { Table, type HandSummary } from './ui/screens/Table'
import type { Settings } from './ui/settings'

export default function App() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [screen, setScreen] = useState<ScreenName>('home')
  const [drillType, setDrillType] = useState<DrillType | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [table, setTable] = useState<{ mode: Mode; buyIn: number; id: number } | null>(null)
  const profileRef = useRef<Profile | null>(null)

  useEffect(() => {
    loadProfile().then((p) => {
      profileRef.current = p
      setProfile(p)
    })
  }, [])

  const update = useCallback((fn: (p: Profile) => { profile: Profile; newBadges: string[] }) => {
    const cur = profileRef.current ?? defaultProfile()
    const before = levelFor(cur.xp).name
    const { profile: next, newBadges } = fn(cur)
    profileRef.current = next
    setProfile(next)
    void saveProfile(next)
    const after = levelFor(next.xp).name
    const msgs = [...newBadges.map((b) => `Badge earned: ${BADGES[b]?.name ?? b}`), ...(after !== before ? [`Level up: ${after}`] : [])]
    if (msgs.length) setToast(msgs.join('. '))
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(t)
  }, [toast])

  const today = todayString()
  const onHand = useCallback((h: HandSummary) => update((p) => applyHand(p, h, todayString())), [update])
  const onAnswer = useCallback((a: DrillAnswer) => update((p) => applyDrill(p, a, todayString())), [update])
  const onDrillDone = useCallback(
    (r: { score: number; total: number; daily: boolean }) => update((p) => applyDrillFinished(p, r, todayString())),
    [update],
  )
  const setSettings = (s: Settings) => update((p) => ({ profile: { ...p, settings: s }, newBadges: [] }))
  const home = () => {
    setScreen('home')
    setDrillType(null)
  }

  const dailySpots = useMemo(() => {
    if (screen !== 'daily' || !profileRef.current) return null
    const p = profileRef.current
    const acc = Object.fromEntries(DRILL_TYPES.map((t) => [t, accuracy(p.stats.byType[t])]))
    return buildDailyDrill({ deck: p.deck, accuracyByType: acc, today, rng: seededRng(Date.now() % 2 ** 31), mode: p.settings.grading })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen])

  if (!profile) return <div className="screen loading">Shuffling...</div>

  const go = (s: ScreenName) => {
    // Career: if you cannot afford even the smallest table, you get a free top-up.
    if (s === 'play' && profileRef.current && profileRef.current.bank < BUY_IN_PRESETS[0]) {
      update((p) => ({ profile: { ...p, bank: START_BANK }, newBadges: [] }))
      setToast(`Free top-up: your bankroll is back to ${formatMoney(START_BANK)}`)
    }
    setTable(null)
    setScreen(s)
  }

  let body
  switch (screen) {
    case 'play':
      body = table ? (
        <Table
          key={`table-${table.id}`}
          settings={profile.settings}
          buyIn={table.buyIn}
          mode={table.mode}
          canRebuy={table.mode === 'free' || profile.bank >= table.buyIn}
          onHandFinished={onHand}
          onExit={() => setTable(null)}
          onSettingsChange={setSettings}
        />
      ) : (
        <Lobby
          bank={profile.bank}
          initialMode={profile.settings.lastMode}
          initialBuyIn={profile.settings.lastBuyIn}
          onExit={home}
          onStart={(mode, buyIn) => {
            setSettings({ ...profile.settings, lastMode: mode, lastBuyIn: buyIn })
            setTable({ mode, buyIn, id: Date.now() })
          }}
        />
      )
      break
    case 'daily':
      body = <Drill key="daily" spots={dailySpots ?? []} daily mode={profile.settings.grading} onAnswered={onAnswer} onFinished={onDrillDone} onExit={home} />
      break
    case 'drills':
      body = drillType ? (
        <Drill key={drillType} drillType={drillType} mode={profile.settings.grading} onAnswered={onAnswer} onFinished={onDrillDone} onExit={home} />
      ) : (
        <div className="screen drill-pick">
          <header className="table-top">
            <button className="btn-link" onClick={home}>
              Home
            </button>
          </header>
          <h1>Pick a drill</h1>
          <div className="home-grid">
            {DRILL_TYPES.map((t) => {
              const a = accuracy(profile.stats.byType[t])
              return (
                <button key={t} className="home-tile" onClick={() => setDrillType(t)}>
                  <strong>{DRILL_NAMES[t]}</strong>
                  <span>{a === undefined ? 'Not tried yet' : `${Math.round(a * 100)}% right so far`}</span>
                </button>
              )
            })}
          </div>
        </div>
      )
      break
    case 'ranges':
      body = <Ranges tableSize={profile.settings.tableSize} mode={profile.settings.grading} onExit={home} />
      break
    case 'stats':
      body = <StatsScreen profile={profile} onExit={home} />
      break
    case 'settings':
      body = <SettingsScreen settings={profile.settings} onChange={setSettings} onExit={home} />
      break
    default:
      body = <Home profile={profile} storageAvailable={isStorageAvailable()} onGo={go} />
  }

  return (
    <>
      {body}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  )
}
