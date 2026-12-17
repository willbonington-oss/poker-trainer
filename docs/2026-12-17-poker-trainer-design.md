# Poker Trainer: Design

Date: 17 December 2026
Status: Approved by Will, 17 December 2026

## 1. Intent and why

A personal poker practice app for Will. He plays No-Limit Texas Hold'em cash games with friends once a week, up to 9 players, and knows the rules at a basic level.

Why: to understand how strong his hands are and what to do with them, and to fix his main leak, which is betting too much. It must be fun enough that he keeps opening it.

Success: Will understands hand strength and sensible bet sizes, and his oversized bets drop over time (the app tracks this).

## 2. Goals

1. Teach hand strength and what to do, with a plain-English reason for every decision.
2. Fix over-betting: the app coaches bet size on every bet.
3. Engaging and game-like: streaks, levels, badges, satisfying feedback.
4. Free to run, works offline, on iPhone and Mac.

## 3. Non-goals (not in this build)

- Real money, buying chips, or anything gambling-like
- Online multiplayer or playing with real friends
- Accounts, logins, cloud sync
- Paid AI or any running cost
- Importing or logging real hands
- Tournaments, Omaha, other variants

## 4. Anti-goals (failure even if it works)

- Feels like homework or a maths test
- Grades without explaining why
- Shows solver-style numbers a beginner cannot read
- Encourages reckless play (e.g. rewards for big bets or all-ins)

## 5. Constraints

- Platform: installable web app (PWA). iPhone: Safari, "Add to Home Screen". Mac: Safari "Add to Dock" or Chrome "Install".
- Fully offline after first load.
- £0 running cost. Free static hosting.
- All data saved on the device. Phone and Mac progress are separate (no sync).
- Play money only.

## 6. Approaches considered

1. Installable web app (PWA). One build for phone and Mac, offline, free hosting. CHOSEN.
2. Native phone app. Slightly smoother on iPhone, poor on Mac, needs a paid Apple developer account (about £79 a year). Rejected.
3. Single page hosted in Claude. Quickest, but needs internet, so it fails the offline need. Rejected.

## 7. What Will decided

- Look: Classic Casino. Green felt, realistic cards and chips, gold accents.
- Modes: play against bots, plus drills.
- Table: up to 9 players.
- Chance of winning % shown, with an on/off toggle.
- Simple strategy first, with an option for tougher grading later.
- Streaks, levels and badges.

## 8. The app as Will meets it

### Home screen
- Streak flame, level and XP bar, chip balance (play money).
- Big buttons: Play, Daily Drill, Drills, Ranges, Stats.

### Play mode
- Table of 2 to 9 seats (default 6, adjustable). Blinds 1/2. Everyone starts with 200 chips (100 big blinds).
- Bots with personalities:
  - Tight Tom: plays few hands, bets when strong
  - Loose Lou: calls too much
  - Maniac Max: bets and raises a lot
  - Solid Sam: a decent, balanced player
- Helpers panel (each can be toggled):
  - Hand strength meter: a word plus a bar ("Strong: top pair, good kicker")
  - Chance of winning %: against the hands opponents could hold, given their actions
  - Pot odds: "You need to win 25% of the time to call"
- Bet size coach: as Will drags the bet slider, the pot is shown and sizes are labelled (1/3 pot, 1/2 pot, pot). If the bet is too big for his hand, the slider turns amber or red with a one-line reason and a suggested size.
- After each hand: a short replay of his decisions, each graded Great / OK / Mistake with a reason.
- Optional "Coach mode": asks "Are you sure?" before a bet the coach rates a Mistake.

### Drills (short, quick-fire)
1. Preflop: hand plus seat, choose Fold / Call / Raise.
2. Hand strength: which hand is best? What do I have?
3. Bet sizing: pick the right size for a spot (directly targets the leak).
4. Postflop: flop, turn or river decision.
5. Odds: count outs, estimate chance of winning, pot odds call or fold.
- Daily Drill: 15 mixed spots, weighted towards weak areas and past mistakes.
- Mistake deck: wrong answers come back on later days (spaced repetition).

### Ranges
- 13 x 13 hand grid for each seat, colour-coded raise / call / fold, in simple "home game" ranges.

### Stats
- Accuracy by drill type and by seat.
- Over-bet rate over time (headline stat for the leak).
- Hands played, win rate in play money.

### Rewards
- XP for correct decisions and finished sessions. Levels with names (e.g. Fish to Shark).
- Daily streak.
- Badges, e.g. "Right-sized: 20 bets in a row sized well", "Disciplined fold".
- Chip balance refills free if it runs out. No buying chips.

## 9. Strategy rules (simple version)

- Preflop: simplified ranges by position for full-ring and short tables, looser in late position.
- Postflop: decisions based on hand strength category (monster, strong, medium, weak, draw, air), position, number of opponents and pot odds.
- Bet sizing: value bets and bluffs mostly 1/3 to 3/4 pot. Over pot size is flagged unless the hand is very strong and the spot suits it. All-ins with weak or medium hands are flagged.
- Home-game adjustment: against calling stations, bluff less and value bet more. Explanations say this.
- "Pro grading" option: stricter, tighter ranges. Same rules engine with harder thresholds. Real solver data is out of scope.

## 10. Builder notes (calls left to the builder, stated)

- Stack: React, TypeScript, Vite, vite-plugin-pwa. Tests for the poker engine.
- Hand evaluation: a well-tested open-source evaluator or a custom one with tests.
- Chance of winning: Monte Carlo simulation in a web worker, about 5,000 runs, opponents' hands drawn from ranges that fit their actions.
- Storage: IndexedDB (or localStorage for small data).
- Card and chip art: custom-drawn SVG, no copyrighted assets.
- Sound: light card and chip sounds with a mute toggle.

## 11. Build order

1. Engine: deck, dealing, betting rounds, side pots, hand evaluator, tests.
2. Play mode against bots with the Classic table, plus the strength meter, win % and bet size coach.
3. Drills, Daily Drill and mistake deck.
4. Ranges, Stats, XP, levels, streaks, badges.
5. PWA offline install and free hosting.

## 12. Open items

- Hosting: GitHub Pages needs a free GitHub account and a repository. Netlify is an alternative.
