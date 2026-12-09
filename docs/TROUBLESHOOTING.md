# Troubleshooting Guide

Common setup, runtime, and gameplay issues and how to resolve them.

## Startup & Environment

### `MONGO_URI is required` or `JWT_SECRET must be a new random value`
- **Cause**: Running the backend directly (`npm start` or `npm run dev -w backend`) without configuring `backend/.env`.
- **Fix**:
  - For local all-in-one development, run `npm run dev` from the repository root—this launches a managed local MongoDB instance in `.data/mongo/` and generates an ephemeral `JWT_SECRET` if unset.
  - When running the backend standalone, copy `backend/.env.example` to `backend/.env`, set a valid `MONGO_URI`, and replace `JWT_SECRET` with a random string of at least 32 characters (must not start with `replace-with-`).

### First `npm run dev` hangs or takes a long time
- **Cause**: `mongodb-memory-server` downloads the MongoDB binary into `node_modules/.cache/mongodb-memory-server` on the first run.
- **Fix**: Wait for the download to finish; subsequent runs reuse the cached binary.

### Integration or load tests fail to download MongoDB
- **Cause**: Offline environment before the `mongodb-memory-server` binary is cached.
- **Fix**: Ensure internet access for the initial binary download into `node_modules/.cache/mongodb-memory-server`, or run in an environment where MongoDB binaries are already cached.

## Connectivity & Realtime Races

### `Cannot reach the arena` or Socket.IO fails to connect
- **Cause**: Mismatch between `CLIENT_URL` (backend) and the browser origin, or `VITE_API_URL` (frontend) pointing to an unreachable or misconfigured URL.
- **Fix**:
  - Locally, use `http://127.0.0.1:5173` (matching `CLIENT_URL=http://127.0.0.1:5173` and Vite's `/api` + `/socket.io` proxy in `frontend/vite.config.js`).
  - In split production deployments, set `VITE_API_URL` to the exact backend HTTPS origin (no `/api/v1` and no trailing slash) and set backend `CLIENT_URL` to the exact frontend origin.

### Countdown shows `0` or feels slightly off on local machine
- **Cause**: Local system clock drift.
- **Fix**: The client performs 5 `time:ping` samples on socket connection and every 30 seconds (`useClock` in `frontend/src/lib.jsx`), taking the median offset. Ensure the socket stays connected (`rtt` indicator in the race header).

### Disconnected mid-race
- **Behavior**: The server holds your slot for **15 seconds** during `RUNNING` / `COUNTDOWN` / `SAVING`. Rejoining within 15 seconds restores accepted keys (`restoredKeys`), `nextSeq`, `startAt`, and passage text. After 15 seconds, the racer is marked **DNF**.

## Typing, Scoring & Leaderboards

### Typing seems stuck on a character
- **Behavior**: TypeRace uses **error-stop** typing. When an incorrect character is typed, further characters are blocked until you press **Backspace** to remove the mistake.

### Run does not appear on the Leaderboard
- **Requirements**: Leaderboards exclude **Solo Practice**, **Guest** runs, **DNF** runs, **flagged** runs, and **suspended** accounts. A registered racer must complete at least **10 unflagged multiplayer races** across their history to qualify.

### Practice / Sessions tab asks to sign in
- **Behavior**: Guest sessions are temporary (`2h` expiry) and do not persist personal bests, replays, or `/sessions` archives. Register an account to save and compare runs.

## Graphics & Browser Checks

### 3D Track or Garage shows 2D/2.5D fallback
- **Cause**: `Graphics quality` is set to `Low (2.5D)` in Preferences, or WebGL is unavailable/disabled in the browser (`hasWebGLSupport()` in `frontend/src/utils/webgl.js`).
- **Fix**: Open **Preferences** (gear icon in header) and select `Medium` or `High` graphics quality if your device supports WebGL.

### `npm run test:browser` cannot find browser executable
- **Fix**: Install Playwright's Chromium (`npx playwright install chromium`) or set `TEST_BROWSER_PATH` to a local Chrome/Edge binary path.
