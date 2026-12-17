# Poker Trainer

A personal No-Limit Hold'em practice app for home cash games. Play against four bot personalities, drill key spots, and get coached on hand strength, chance of winning and bet sizing. Play money only. Works offline once installed.

## Install on your phone or Mac

Open the app's link once (with internet), then:

- **iPhone:** in Safari, tap Share, then **Add to Home Screen**.
- **Mac (Safari):** File, then **Add to Dock**.
- **Mac (Chrome):** click the **Install** icon in the address bar.

After the first visit it works without internet. Progress is saved on each device separately.

## Run it locally

```bash
npm install
npm run dev        # development server
npm test           # unit and screen tests
npx playwright test --trace off   # offline install test (builds first)
npm run build      # production build in dist/
```

## Put it online for free (GitHub Pages)

1. Create a GitHub repository and push this folder to its `main` branch.
2. In the repository: Settings, Pages, Source: **GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` tests, builds and publishes on every push to `main`.
4. Your app will be at `https://<your-username>.github.io/<repo-name>/`.

## How it is built

- `src/engine`: cards, hand evaluation, betting rounds and side pots.
- `src/coach`: range charts, hand strength, chance of winning, bet sizing, decision grading.
- `src/bots`: Tight Tom, Loose Lou, Maniac Max, Solid Sam.
- `src/drills`: drill spots, the mistake deck and the Daily Drill.
- `src/progress`: XP, levels, streaks, badges, stats, on-device storage.
- `src/ui`: React screens and the Classic Casino theme.
