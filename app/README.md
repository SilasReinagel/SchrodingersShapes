# Schrödinger’s Shapes

A mobile-first deduction game built with React, TypeScript, and Vite. A cat can count as several shapes simultaneously. Tap clues to inspect their cells, pin two clues to compare them, and choose which cats to collapse.

## Run and verify

From the app directory, install the dependencies with `npm ci`. Run `npm run dev` for development. For a production build, run the following commands.

```sh
npm test
npm run lint
npm run build
npm run test:offline
npm run preview
```

With the production preview running, install WebKit with `npx playwright install webkit` and run `PWA_BROWSER=webkit node scripts/smoke-offline-browser.mjs http://localhost:4173`. It opens the game, waits for the service worker, switches offline, solves a previously unopened challenge, and verifies the saved result and campaign.

## Play and share

The campaign opens at `/game`. A first visit begins three authored lessons. The puzzle options menu supports all five difficulties and direct seed entry. Clue order, pins, pencil marks, undo, and active play time are saved per puzzle. Tool order and notebook palettes apply throughout the game.

The Daily Experiment follows UTC. Sharing a campaign puzzle embeds its initial board and clues in a versioned link. Daily links have a permanent dated ID. The result card can share a link, compare a friend’s result after solving, and export a spoiler-free postcard.

On iPhone, open the deployed site in Safari and use Share → Add to Home Screen. The install guide reports when offline play is ready. Puzzles can then resume offline.

The app checks for updates on launch, when returning to the foreground, on reconnect, and every five minutes while visible and online. An update notice is available on every screen. Choose **Update and restart** to install it, or **Later** to keep the current release, including after closing and reopening the app. A compact **Update available** button keeps that choice accessible. Close other Shapes windows before applying an update. Each release uses an immutable worker URL, so checking for updates does not install a deferred release. Existing installations using `/sw.js` receive this update flow through their previous update mechanism once.

## Rendering and deployment

The root Netlify configuration builds from `app`, publishes `dist`, and routes game URLs to the SPA. The build writes a service worker with integrity hashes for its complete offline release. The optional first-party play counter is at `/.netlify/functions/lab-events`. It accepts anonymous counters only after the player opts in under Play stats. First solves, later-day return solves, daily solves, and opened/completed friend challenges appear as `lab_play_counts` in Netlify’s function logs.

Open `/game?perf=1` to sample frame intervals. Use `/game?perf=1&effects=css` to compare the CSS solve animation with the WebGL treatment on the same puzzle and device. The game automatically uses a still effect under reduced motion and falls back to CSS when WebGL is unavailable. Measurements in an emulator or on desktop do not establish iPhone frame rate. To benchmark a physical iPhone, record a cold launch, a 4×4 board, fast clue taps, and a win after five minutes. The baseline target is 60 FPS on iPhone SE (3rd generation), p95 frame interval at most 18 ms, fewer than 1% above 33 ms, and p95 interaction latency under 100 ms.
