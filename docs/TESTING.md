# Testing & Verification Guide

TypeRace includes five layers of automated verification, from pure unit tests to multi-racer load and end-to-end browser checks.

## Quick Reference

| Command | Scope | Requires Running Server? |
| --- | --- | --- |
| `npm run lint` | ESLint across all `.js`, `.mjs`, and `.jsx` files | No |
| `npm test` | Node test runner unit tests (`backend/test/*.test.js`) | No |
| `npm run build` | Production Vite build (`frontend/dist`) | No |
| `npm run test:integration` | Full REST, Socket.IO, and isolated MongoDB suite | No (self-hosted) |
| `npm run check` | Runs `lint`, `test`, `build`, and `test:integration` sequentially | No |
| `npm run test:load` | 50 concurrent racers across 7 rooms latency & completion benchmark | No (self-hosted) |
| `npm run test:browser` | Playwright desktop + mobile walkthrough | Yes (`npm run dev`) |

## 1. Unit Tests (`npm test`)

Located in `backend/test/`:

- **`scoring.test.js`**: Verifies `reconstruct()` and `analyse()` against the worked 230-character / 40.6s example (68 WPM, 96.2% accuracy), error-stop Backspace behavior, uncorrected error penalties, empty-run safety, and anti-cheat signals (`SPEED_CEILING`, `LOW_VARIANCE`, `PASTE`, `CLOCK_MISMATCH`, `BLUR`).
- **`rooms.test.js`**: Uses mock sockets and `t.mock.timers` to test out-of-order batch recovery, duplicate sequence ignoring, the 2-second `SEQ_GAP` timeout, reconnect state restoration (`restoredKeys`, `nextSeq`, `startAt`), 15-second disconnect DNF + host transfer, and batch rate/window limits.
- **`sessions.test.js`**: Verifies `sessionAnalytics()` summary KPIs, exclusion of DNF/flagged runs from averages while retaining history counts, equal-window recent improvement (`min(5, floor(valid / 2))`), consistency calculation, mode breakdowns, and chronological trend capping at 100 entries.

## 2. Integration Tests (`npm run test:integration`)

Implemented in `scripts/integration.mjs` using `scripts/test-harness.mjs`:

- Spawns an isolated `mongodb-memory-server` instance and backend process on an ephemeral port (`127.0.0.1`).
- Covers registration validation, bcrypt password hashing, duplicate conflict errors, RBAC (`GUEST`, `RACER`, `ADMIN`), text submission and admin moderation, private room host controls, synchronized countdown and hidden text before `race:start`, real keystroke batching + bot flagging, flag dismissal and leaderboard exclusion, profile stats + weak keys, private `/users/me/sessions` filtering/comparison/access control, logout token revocation, and user suspension.

## 3. Load Test (`npm run test:load`)

Implemented in `scripts/load.mjs`:

- Connects **50 simulated racers across 7 rooms** (one 8-player room and six 7-player rooms).
- Measures round-trip `race:progress` observation latency and `race:keys` acknowledgement latency.
- Asserts all 50 racers finish with `0` errors and `progressP95Ms < 150` ms.
- Writes raw metrics to `docs/validation/load-result.json` (git-ignored/prettier-ignored validation output).

## 4. Browser End-to-End Walkthrough (`npm run test:browser`)

Implemented in `scripts/browser.mjs` using `@playwright/test` (Chromium):

- Requires the seeded dev app running (`npm run dev` on `http://127.0.0.1:5173`, or set `TEST_BASE_URL`).
- Tests showroom car/livery selection, `open-wheel.glb` loading, Alpine race cinematic modal, demo sign-in, profile charts & weak-keys heatmap, practice mode with ghost + starting lights cinematic, real keyboard typing with error correction and mobile line-wrap auto-scroll (`390x820`), session persistence & two-run comparison, theme switching, `360px` horizontal overflow checks across routes, and admin keystroke replay.
- Captures screenshots and `docs/validation/browser-result.json` under `docs/validation/`.
