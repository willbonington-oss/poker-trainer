# Poker Trainer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An offline, installable, Classic Casino styled No-Limit Hold'em trainer with bots, drills, hand-strength and win-chance helpers, a bet size coach and game-like progress.

**Architecture:** Pure TypeScript poker engine and coach modules (no UI imports, fully unit tested) under `src/engine`, `src/coach`, `src/bots`, `src/drills`, `src/progress`. A React UI under `src/ui` reads and drives them. Win-chance runs in a Web Worker. Progress is stored on the device in IndexedDB. vite-plugin-pwa makes it installable and offline.

**Tech Stack:** Vite, React 18, TypeScript (strict), Vitest, @testing-library/react, vite-plugin-pwa, idb-keyval.

**Spec:** `docs/2026-12-17-poker-trainer-design.md`

## Global Constraints

- No-Limit Texas Hold'em cash only. Play money only. No buying chips, no real money, no network calls after first load.
- Table size 2 to 9 seats, default 6. Blinds 1/2. Starting stack 200 chips (100 big blinds).
- £0 running cost: no paid APIs, no AI services, no accounts.
- Must work offline after first load on iPhone Safari and Mac Safari/Chrome.
- All progress on the device. If IndexedDB is unavailable, fall back to in-memory with no crash.
- UI copy: UK English, plain words, no em dashes. Every grade shows a one-line reason.
- Classic Casino look: green felt, realistic SVG cards and chips, gold accents. No copyrighted assets.
- Bet sizing rule: 1/3 to 3/4 pot is normal. Over pot is flagged unless hand is `monster`. All-in with `medium`, `weak` or `air` is flagged.
- Win chance: Monte Carlo, 5,000 iterations default, opponents drawn from ranges consistent with their actions.
- Daily Drill: 15 mixed spots, weighted to weak areas and the mistake deck.
- Levels: Fish, Minnow, Regular, Grinder, Shark.
- Bots: Tight Tom, Loose Lou, Maniac Max, Solid Sam.

## Review Focus

1. Several all-ins with unequal stacks: side pots must pay the right players and total chips must be conserved. Test in Task 3.
2. Split pots with odd chips: odd chip goes to the first winner left of the button, no chips lost. Test in Task 3.
3. A player or bot busts: bots rebuy to 200 between hands, the player is offered a free refill, the hand never starts with a 0-chip seat. Test in Task 9.
4. Win chance on the river (no cards to come) and against 8 opponents: must return exact showdown result on the river and finish in under 500 ms on a phone for 8 opponents (iterations scale down if needed). Test in Task 6.
5. Storage unavailable (Safari private mode) or reload mid-hand: app loads with defaults, no crash; a mid-hand reload starts a fresh hand. Test in Task 12.

---

## File Structure

```
poker-trainer/
  package.json, tsconfig.json, vite.config.ts, index.html
  src/engine/cards.ts        Card types, deck, seeded RNG, shuffle
  src/engine/evaluate.ts     Best 5 of 7 hand evaluation
  src/engine/game.ts         Hand state machine: blinds, actions, streets, showdown
  src/engine/pots.ts         Side pot building and payout
  src/coach/ranges.ts        Hand codes and preflop charts per position
  src/coach/strength.ts      Strength category, label, outs, pot odds
  src/coach/equity.ts        Monte Carlo win chance
  src/coach/equity.worker.ts Worker wrapper
  src/coach/betSizing.ts     Bet size rating
  src/coach/grade.ts         Decision grading with reasons
  src/bots/personalities.ts  Bot parameter sets
  src/bots/bot.ts            Bot decision function
  src/drills/generators.ts   Spot generators per drill type
  src/drills/mistakeDeck.ts  Spaced repetition scheduling
  src/drills/daily.ts        Daily Drill builder
  src/progress/store.ts      IndexedDB with memory fallback
  src/progress/xp.ts         XP, levels, streaks, badges
  src/progress/stats.ts      Stat aggregation
  src/ui/theme.css           Classic Casino theme
  src/ui/components/         PlayingCard, ChipStack, StrengthMeter, BetSlider, GradeBadge
  src/ui/screens/            Home, Table, Drill, Ranges, Stats, Settings
  src/ui/App.tsx             Screen routing (simple state router)
  tests/                     Mirrors src
```

---

### Task 1: Scaffold, cards and deck

**Files:**
- Create: project scaffold (`npm create vite@latest . -- --template react-ts`), `src/engine/cards.ts`
- Test: `tests/engine/cards.test.ts`

**Interfaces:**
- Produces:
  - `type Rank = 2|3|...|14`, `type Suit = 's'|'h'|'d'|'c'`, `interface Card { rank: Rank; suit: Suit }`
  - `cardToString(c: Card): string` (e.g. `"As"`, `"Td"`), `parseCard(s: string): Card`, `parseCards(s: string): Card[]` (space separated)
  - `type Rng = () => number`, `seededRng(seed: number): Rng` (mulberry32)
  - `newDeck(): Card[]` (52 cards), `shuffle(deck: Card[], rng: Rng): Card[]` (Fisher-Yates, returns new array)

- [ ] **Step 1:** Scaffold Vite React TS app, add vitest, @testing-library/react, jsdom. `git init`. Add `"test": "vitest run"` script.
- [ ] **Step 2: Write failing tests**
  - `newDeck()` has 52 unique cards.
  - `parseCard("As")` equals `{rank:14,suit:'s'}`; `cardToString(parseCard("Td")) === "Td"`.
  - `shuffle(newDeck(), seededRng(1))` equals `shuffle(newDeck(), seededRng(1))` and differs from `seededRng(2)` result; still 52 unique.
- [ ] **Step 3:** Run `npm test`. Expected: FAIL, module not found.
- [ ] **Step 4:** Implement `src/engine/cards.ts`.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** Commit `"scaffold app and card deck"`.

### Task 2: Hand evaluator

**Files:**
- Create: `src/engine/evaluate.ts`
- Test: `tests/engine/evaluate.test.ts`

**Interfaces:**
- Consumes: `Card`, `parseCards`
- Produces:
  - `type Category = 'high-card'|'pair'|'two-pair'|'trips'|'straight'|'flush'|'full-house'|'quads'|'straight-flush'`
  - `interface HandValue { category: Category; score: number; best: Card[]; name: string }` where higher `score` wins and equal scores tie
  - `evaluate(cards: Card[]): HandValue` for 5 to 7 cards
  - `compareHands(a: HandValue, b: HandValue): number`

- [ ] **Step 1: Write failing tests** (one per case):
  - `evaluate(parseCards("As Ks Qs Js Ts 2d 3c")).category === 'straight-flush'`
  - Wheel `"Ah 2d 3c 4s 5h 9d Kc"` is `straight` and loses to `"2h 3d 4c 5s 6h 9d Kc"`
  - Flush beats straight; full house beats flush; quads beat full house
  - Kicker: `"Ah Ad Kc 7s 4h 2d 3c"` beats `"Ah Ad Qc 7s 4h 2d 3c"`
  - Board plays tie: two players both using `"Ah Kh Qh Jh Th"` board compare 0
  - `name` reads in plain English, e.g. `"Pair of Aces"`, `"Flush, Ace high"`
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement: check all 21 five-card combos of 7, score = category index * 15^5 + ordered ranks in base 15. Simplicity over speed; Task 6 measures speed.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `"add hand evaluator"`.

### Task 3: Game engine and side pots

**Files:**
- Create: `src/engine/game.ts`, `src/engine/pots.ts`
- Test: `tests/engine/game.test.ts`, `tests/engine/pots.test.ts`

**Interfaces:**
- Consumes: `Card`, `Rng`, `newDeck`, `shuffle`, `evaluate`, `compareHands`
- Produces:
  - `type Street = 'preflop'|'flop'|'turn'|'river'|'showdown'`
  - `type ActionType = 'fold'|'check'|'call'|'bet'|'raise'|'allin'`
  - `interface Action { type: ActionType; amount?: number }` (amount = total committed this street after the action)
  - `interface Seat { id: string; name: string; stack: number; hole: Card[]; committed: number; totalCommitted: number; folded: boolean; allIn: boolean; isHuman: boolean; botId?: string }`
  - `interface HandState { seats: Seat[]; button: number; board: Card[]; street: Street; toAct: number; currentBet: number; minRaise: number; pot: number; history: {seat: number; street: Street; action: Action; potBefore: number}[]; deck: Card[]; winners?: Payout[] }`
  - `interface Payout { seat: number; amount: number; hand?: string }`
  - `startHand(seats: Pick<Seat,'id'|'name'|'stack'|'isHuman'|'botId'>[], button: number, rng: Rng, blinds = {sb:1, bb:2}): HandState`
  - `legalActions(s: HandState): { canCheck: boolean; callAmount: number; minBet: number; maxBet: number; canFold: boolean }`
  - `applyAction(s: HandState, a: Action): HandState` (pure, returns new state; advances street and deals; runs out the board when all remaining players are all-in; settles at showdown or when one player remains)
  - `buildPots(seats: Seat[]): { amount: number; eligible: number[] }[]`, `payout(pots, seats, board, button): Payout[]`

- [ ] **Step 1: Write failing tests**
  - Heads-up: button posts small blind and acts first preflop; acts last postflop.
  - 6 seats: blinds 1 and 2 posted by seats left of button; first to act is seat left of big blind.
  - Min raise: after a bet of 6 at blinds 1/2, `minBet` for a raise is 10.
  - Everyone folds to big blind: big blind wins the pot, `street === 'showdown'`.
  - Review Focus 1: stacks 50, 120, 200 all-in preflop: three-way main pot 150, side pot 140 between seats 2 and 3, remainder 80 returned to seat 3; sum of stacks after equals 370.
  - Review Focus 2: pot of 5 split between two tied winners gives 3 to the first winner left of the button and 2 to the other.
  - Chip conservation across 200 random hands played with random legal actions (seeded): total chips unchanged.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement `pots.ts` (layer pots by distinct `totalCommitted` levels among all-in players; folded players' chips stay in pots but they are not eligible), then `game.ts`.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `"add game engine with side pots"`.

### Task 4: Preflop ranges

**Files:**
- Create: `src/coach/ranges.ts`
- Test: `tests/coach/ranges.test.ts`

**Interfaces:**
- Produces:
  - `type Position = 'UTG'|'UTG1'|'MP'|'LJ'|'HJ'|'CO'|'BTN'|'SB'|'BB'`
  - `positionOf(seatIndex: number, button: number, tableSize: number): Position` (short tables drop early positions first: 6-max is LJ, HJ, CO, BTN, SB, BB)
  - `handCode(hole: Card[]): string` (e.g. `"AKs"`, `"T9o"`, `"77"`)
  - `type ChartAction = 'raise'|'call'|'fold'`
  - `openChart(pos: Position, mode: 'simple'|'pro'): Record<string, ChartAction>` (169 keys; RFI unopened pot)
  - `facingRaiseChart(pos: Position, mode): Record<string, ChartAction>` (raise = 3-bet)
  - `allHandCodes(): string[]` (13x13 grid order, row-major, pairs on diagonal)

- [ ] **Step 1: Write failing tests**
  - `handCode(parseCards("Ah Kh")) === "AKs"`, `"Kd Ah"` gives `"AKo"`, `"7c 7d"` gives `"77"`.
  - `allHandCodes().length === 169`.
  - `openChart('UTG','simple')["AA"] === 'raise'`, `["72o"] === 'fold'`; `openChart('BTN','simple')` raises strictly more hands than `UTG`.
  - `'pro'` UTG opens fewer or equal hands than `'simple'` UTG.
  - `positionOf` for 6 seats button 0: seat 1 SB, 2 BB, 3 LJ, 4 HJ, 5 CO.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement with charts expressed as compact range strings (`"22+, A2s+, KTs+, ATo+"`) and a small parser. Simple opening approx: UTG 12%, MP 16%, HJ 20%, CO 27%, BTN 42%, SB 36%. Pro trims 2 to 3 percentage points.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `"add preflop ranges"`.

### Task 5: Hand strength and pot odds

**Files:**
- Create: `src/coach/strength.ts`
- Test: `tests/coach/strength.test.ts`

**Interfaces:**
- Consumes: `evaluate`, `Card`
- Produces:
  - `type StrengthCat = 'monster'|'strong'|'medium'|'weak'|'draw'|'air'`
  - `strengthOf(hole: Card[], board: Card[]): { cat: StrengthCat; label: string; meter: number /*0..1*/; outs: number }`
  - `potOdds(callAmount: number, pot: number): number` (share of final pot, e.g. call 10 into 30 gives 0.25)
  - Preflop (`board.length === 0`) uses hand code tiers: premium = monster, broadway/suited aces = strong, etc.

- [ ] **Step 1: Write failing tests**
  - Set on dry board `"7h 7d"` with `"7s Kc 2d"` is `monster`.
  - Top pair good kicker `"Ah Kd"` with `"Ks 8c 3d"` is `strong`, label contains `"top pair"`.
  - Middle pair is `medium`; bottom pair is `weak`.
  - Four to a flush with no pair is `draw` with `outs === 9`; open-ended straight draw has `outs === 8`.
  - Nothing is `air`.
  - `potOdds(10, 30) === 0.25`.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `"add hand strength and pot odds"`.

### Task 6: Win chance (equity)

**Files:**
- Create: `src/coach/equity.ts`, `src/coach/equity.worker.ts`
- Test: `tests/coach/equity.test.ts`

**Interfaces:**
- Consumes: `evaluate`, `compareHands`, `newDeck`, `Rng`, `handCode`, chart types
- Produces:
  - `type RangeSpec = string[] | 'any'` (list of hand codes)
  - `equity(args: { hole: Card[]; board: Card[]; opponents: RangeSpec[]; iterations?: number; rng?: Rng; timeBudgetMs?: number }): { win: number; tie: number; iterations: number }`
  - `rangeFromActions(history, seatIndex, tableSize, button): RangeSpec` (open raise uses that position's open chart; call uses wider; 3-bet uses top 6%; limp or check uses `'any'` minus the 3-bet range)
  - Worker message: `{ id, args }` in, `{ id, result }` out. UI helper `useEquity(args)` lives in Task 9.

- [ ] **Step 1: Write failing tests**
  - `"Ah Ad"` vs one `'any'` preflop, 20,000 iterations seeded: win between 0.83 and 0.87.
  - Review Focus 4: river with complete board returns exactly 1 or 0 or a tie share (iterations used is 1 per opponent hand sample, result deterministic for a fixed opponent hand).
  - Review Focus 4: 8 opponents `'any'`, preflop, `timeBudgetMs: 400`: returns in under 500 ms and `iterations > 0`.
  - Dead cards respected: opponent samples never include hero or board cards.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement; stop early when `timeBudgetMs` is exceeded and report iterations used. Default iterations 5,000. If Task 2 evaluator is too slow to pass the 8-opponent test, replace scoring with a lookup-free bitmask fast path inside `evaluate.ts` keeping its interface and tests.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `"add win chance calculator"`.

### Task 7: Bet sizing coach and decision grader

**Files:**
- Create: `src/coach/betSizing.ts`, `src/coach/grade.ts`
- Test: `tests/coach/betSizing.test.ts`, `tests/coach/grade.test.ts`

**Interfaces:**
- Consumes: `StrengthCat`, `strengthOf`, `potOdds`, `openChart`, `facingRaiseChart`, `positionOf`, `HandState`, `Action`
- Produces:
  - `type BetVerdict = 'good'|'big'|'too-big'`
  - `rateBet(args: { amount: number; pot: number; cat: StrengthCat; street: Street; isAllIn: boolean; opponents: number }): { verdict: BetVerdict; reason: string; suggested: number; fraction: number }`
  - `sizeLabel(amount: number, pot: number): string` (e.g. `"1/2 pot"`, `"pot"`, `"2x pot"`)
  - `type Grade = 'great'|'ok'|'mistake'`
  - `gradeDecision(state: HandState, seat: number, action: Action, mode: 'simple'|'pro'): { grade: Grade; reason: string; better?: string }`

- [ ] **Step 1: Write failing tests**
  - `rateBet({amount:20,pot:40,cat:'strong',...})` is `good` (1/2 pot).
  - `amount:60,pot:40,cat:'strong'` is `too-big`, `suggested` between 13 and 30, reason mentions "pot".
  - `amount:60,pot:40,cat:'monster'` is not `too-big`.
  - `isAllIn:true,cat:'medium'` is `too-big`; reason is plain English with no em dash.
  - Preflop: UTG raising `"72o"` grades `mistake` with reason mentioning position; BTN raising `"A5s"` grades `great`.
  - Facing a pot-size river bet with `air` and pot odds 0.33, folding grades `great` ("Disciplined fold" eligible).
  - Calling with a `draw` getting better pot odds than its outs chance grades `great` or `ok`.
  - Home-game note: when opponents include a `Loose Lou` bot, bluffing with `air` grades `mistake` with reason containing "calls too much".
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement as rule tables. Rules follow spec section 9.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `"add bet sizing coach and decision grader"`.

### Task 8: Bots

**Files:**
- Create: `src/bots/personalities.ts`, `src/bots/bot.ts`
- Test: `tests/bots/bot.test.ts`

**Interfaces:**
- Consumes: `HandState`, `legalActions`, `Action`, `strengthOf`, `openChart`, `positionOf`, `Rng`
- Produces:
  - `interface Personality { id: 'tom'|'lou'|'max'|'sam'; name: string; tagline: string; looseness: number; aggression: number; bluff: number; foldToBet: number }`
  - `PERSONALITIES: Record<Personality['id'], Personality>`
  - `botDecide(state: HandState, seat: number, p: Personality, rng: Rng): Action` (always returns a legal action)

- [ ] **Step 1: Write failing tests**
  - Over 2,000 seeded random preflop spots: Lou plays (non-fold) more hands than Tom; Max raises more often than Sam.
  - Every action returned passes `legalActions` (fuzz 1,000 states from Task 3's random hand generator).
  - Tom never goes all-in with `air`.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `"add bot personalities"`.

### Task 9: Classic table and Play mode

**Files:**
- Create: `src/ui/theme.css`, `src/ui/components/{PlayingCard,ChipStack,StrengthMeter,BetSlider,GradeBadge}.tsx`, `src/ui/screens/Table.tsx`, `src/ui/hooks/useEquity.ts`, `src/ui/session.ts`
- Test: `tests/ui/session.test.ts`, `tests/ui/BetSlider.test.tsx`, `tests/ui/Table.test.tsx`

**Interfaces:**
- Consumes: Tasks 3 to 8
- Produces:
  - `session.ts`: `createSession(opts: { tableSize: number; seed?: number }): Session`, `nextHand(s: Session): Session` (moves button, rebuys bots below 1 chip to 200, flags `needsRefill` if human has 0), `refillHuman(s): Session`
  - `onHandFinished(cb: (summary: HandSummary) => void)` where `interface HandSummary { decisions: { street: Street; action: Action; grade: Grade; reason: string; betVerdict?: BetVerdict }[]; net: number; won: boolean }` (consumed by Task 12)
  - `Settings` used here: `{ showStrength: boolean; showWinChance: boolean; showPotOdds: boolean; coachMode: boolean; grading: 'simple'|'pro'; tableSize: number; sound: boolean }`

- [ ] **Step 1: Write failing tests**
  - Review Focus 3: session where a bot busts gets restacked to 200 on `nextHand`; human at 0 sets `needsRefill` and `nextHand` does not start until `refillHuman`.
  - `BetSlider` with pot 40 and strong hand: dragging to 60 shows amber/red state (`data-verdict="too-big"`), the reason text, and a "Use suggested" button that sets the amount.
  - `Table` renders 6 seats by default, shows hole cards face up for the human only, and toggles hide the strength meter and win chance.
  - Coach mode: confirming a `mistake` bet shows an "Are you sure?" dialog.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Bots act with a 500 to 900 ms delay for feel. Hand review panel after each hand lists decisions with `GradeBadge` and reasons. SVG cards and chips; felt via CSS radial gradient; gold accents `#d4af37`. Light card and chip sounds generated with the Web Audio API (no audio files), muted when `settings.sound` is false.
- [ ] **Step 4:** Run tests. Expected: PASS. Then `npm run dev` and play 5 hands on a 390 px wide viewport and a desktop viewport; take a screenshot of each.
- [ ] **Step 5:** Commit `"add classic table play mode"`.

### Task 10: Drill generators, mistake deck, Daily Drill

**Files:**
- Create: `src/drills/generators.ts`, `src/drills/mistakeDeck.ts`, `src/drills/daily.ts`
- Test: `tests/drills/*.test.ts`

**Interfaces:**
- Consumes: Tasks 2, 4, 5, 6, 7
- Produces:
  - `type DrillType = 'preflop'|'hand-strength'|'bet-sizing'|'postflop'|'odds'`
  - `interface Spot { id: string; type: DrillType; prompt: string; hole: Card[]; board: Card[]; position?: Position; pot?: number; toCall?: number; options: { id: string; label: string }[]; correct: string[]; explanation: string }`
  - `generateSpot(type: DrillType, rng: Rng, mode: 'simple'|'pro'): Spot`
  - `interface DeckEntry { spot: Spot; box: number; due: string /*ISO date*/ }`
  - `recordAnswer(deck: DeckEntry[], spot: Spot, correct: boolean, today: string): DeckEntry[]` (Leitner boxes: wrong goes to box 1 due tomorrow; right moves up a box; intervals 1, 3, 7, 14 days; leaves deck after box 4)
  - `buildDailyDrill(args: { deck: DeckEntry[]; accuracyByType: Record<DrillType, number>; today: string; rng: Rng }): Spot[]` (15 spots: due deck entries first, up to 5; rest weighted towards lowest accuracy types)

- [ ] **Step 1: Write failing tests**
  - Each `DrillType` generates a spot whose `correct` is a subset of option ids and whose `explanation` is non-empty.
  - `bet-sizing` spots offer at least 1/3, 1/2, 3/4, pot and 2x pot options.
  - `recordAnswer` wrong sets `box 1`, due tomorrow; right four times removes the entry.
  - `buildDailyDrill` returns 15 spots; includes all due deck entries up to 5; with `odds` accuracy 0.3 and others 0.9, at least 4 spots are `odds`.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `"add drills and daily drill"`.

### Task 11: Drill screen

**Files:**
- Create: `src/ui/screens/Drill.tsx`
- Test: `tests/ui/Drill.test.tsx`

**Interfaces:**
- Consumes: `Spot`, `generateSpot`, `buildDailyDrill`, `recordAnswer`, components from Task 9
- Produces: `onDrillAnswered(cb: (r: { type: DrillType; correct: boolean; spotId: string }) => void)` and `onDrillFinished(cb: (r: { score: number; total: number; daily: boolean }) => void)` for Task 12

- [ ] **Step 1: Write failing tests**
  - Answering shows Correct or Mistake, the explanation and a Next button.
  - A Daily Drill ends after 15 spots with a summary showing score and weakest type.
  - Free drill mode continues until the user taps Finish.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement with a satisfying correct-answer chip animation.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `"add drill screen"`.

### Task 12: Progress, XP, streaks, badges, storage

**Files:**
- Create: `src/progress/store.ts`, `src/progress/xp.ts`, `src/progress/stats.ts`
- Test: `tests/progress/*.test.ts`

**Interfaces:**
- Consumes: `HandSummary`, drill callbacks, `DeckEntry`, `Settings`
- Produces:
  - `interface Profile { xp: number; chips: number; streak: number; lastActive: string; badges: string[]; deck: DeckEntry[]; settings: Settings; stats: Stats }`
  - `loadProfile(): Promise<Profile>`, `saveProfile(p: Profile): Promise<void>` (idb-keyval; on any error use in-memory and set `storageAvailable = false`)
  - `levelFor(xp: number): { name: 'Fish'|'Minnow'|'Regular'|'Grinder'|'Shark'; next: number | null }` thresholds 0, 200, 600, 1500, 4000
  - `applyHand(p: Profile, h: HandSummary, today: string): { profile: Profile; newBadges: string[] }`, `applyDrill(...)` likewise
  - `updateStreak(p: Profile, today: string): Profile` (same day no change, next day +1, gap resets to 1)
  - Badges: `right-sized` (20 bets in a row rated `good`), `disciplined-fold` (a `great` fold of `strong` or `medium` hand facing a big bet), `first-win`, `streak-7`, `daily-10`
  - `Stats`: accuracy by drill type and position, over-bet rate per week (`big` or `too-big` / all bets), hands played, net chips

- [ ] **Step 1: Write failing tests**
  - XP: `great` +10, `ok` +4, `mistake` +0, finishing Daily Drill +50; `levelFor(650).name === 'Regular'`.
  - Streak rules as above.
  - `right-sized` awarded on the 20th consecutive `good` bet, not before; a `too-big` resets the count.
  - Over-bet rate computed per ISO week.
  - Review Focus 5: with idb-keyval mocked to throw, `loadProfile()` resolves to defaults and `saveProfile` does not throw.
  - Review Focus 5: no hand state is persisted; reloading gives a fresh hand.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement and wire into App so Table and Drill callbacks update the profile.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `"add progress, xp, streaks and badges"`.

### Task 13: Home, Ranges, Stats, Settings screens

**Files:**
- Create: `src/ui/screens/{Home,Ranges,Stats,Settings}.tsx`, `src/ui/App.tsx`
- Test: `tests/ui/screens.test.tsx`

**Interfaces:**
- Consumes: `Profile`, `levelFor`, `openChart`, `allHandCodes`, `Stats`

- [ ] **Step 1: Write failing tests**
  - Home shows streak, level name, XP bar, chips and buttons Play, Daily Drill, Drills, Ranges, Stats.
  - Ranges renders a 13x13 grid with 169 cells; switching position changes cell colours; a legend explains raise, call, fold.
  - Stats shows over-bet rate as the headline figure.
  - Settings toggles persist through `saveProfile`, including table size 2 to 9 and Simple/Pro grading.
  - A "storage not available, progress will not be saved" notice appears when `storageAvailable` is false.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement. Over-bet chart: simple SVG line by week, no chart library.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `"add home, ranges, stats and settings"`.

### Task 14: Installable offline app

**Files:**
- Modify: `vite.config.ts`, `index.html`
- Create: `public/icons/icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (generated from an SVG spade-and-chip logo)
- Test: `tests/e2e/offline.spec.ts` (Playwright)

- [ ] **Step 1:** Configure vite-plugin-pwa: `registerType: 'autoUpdate'`, precache all build assets, manifest name "Poker Trainer", theme colour felt green `#0b5d2e`, `display: 'standalone'`. Add Apple meta tags. Set `base` from env `BASE_PATH` (default `/`) for GitHub Pages.
- [ ] **Step 2: Write failing e2e test:** build, `vite preview`, load once, set context offline, reload: Home renders and a hand can be started.
- [ ] **Step 3:** Run `npx playwright test --trace off`. Expected: FAIL before config, PASS after.
- [ ] **Step 4:** Run full `npm test` and `npm run build`. Expected: all pass, build succeeds.
- [ ] **Step 5:** Write `README.md` with install steps for iPhone (Safari, Share, Add to Home Screen) and Mac (Safari File, Add to Dock; Chrome Install) and a GitHub Pages deploy workflow `.github/workflows/deploy.yml` (not run until Will has a GitHub repo).
- [ ] **Step 6:** Commit `"make app installable and offline"`.
