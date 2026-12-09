# Architecture & Module Reference

This reference maps every backend and frontend module in `typerace-multiarena` to its responsibilities, key exports, and interactions.

---

## 1. Backend Architecture (`backend/src/`)

### 1.1 Entry & Configuration

- **`backend/src/config.js`**
  - Loads `backend/.env` via `dotenv`.
  - Exports `config`:
    - `port`: `Number(process.env.PORT || 5000)`
    - `mongo`: `process.env.MONGO_URI || process.env.MONGODB_URI`
    - `secret`: `process.env.JWT_SECRET`
    - `origin`: `process.env.CLIENT_URL || 'http://127.0.0.1:5173'`
    - `production`: `process.env.NODE_ENV === 'production'`
    - `ceiling`: `Number(process.env.SPEED_CEILING_WPM || 220)`
  - Exports `validateConfig()`: enforces a present `MONGO_URI` and a `JWT_SECRET` at least 32 characters long that does not start with `replace-with-`.

- **`backend/src/index.js`**
  - Calls `validateConfig()` and connects Mongoose (`serverSelectionTimeoutMS: 10000`).
  - When `config.production` is `true`, calls `seedPassages()`.
  - Initializes Express + `http.createServer` + Socket.IO (`maxHttpBufferSize: 32000`, CORS restricted to `config.origin`).
  - Attaches `Arena` (`arena.connect()`).
  - Configures `helmet` CSP (`connect-src`, `script-src`, `style-src`, `img-src`), `cors`, `express.json({ limit: '32kb' })`, and recursive input key sanitization rejecting keys starting with `$` or containing `.`.
  - Mounts `/api/v1` routes, serves `frontend/dist` with SPA fallback when present, and registers `SIGINT`/`SIGTERM` graceful shutdown.

### 1.2 Middleware & Schemas

- **`backend/src/middleware.js`**
  - `ApiError`: structured HTTP error (`status`, `code`, `message`).
  - `wrap(fn)` & `ok(res, data, status = 200)`: uniform async error forwarding and `{ success: true, data }` envelopes.
  - `tokenFor(user)` / `verifyToken(token)`: JWT signing (`2h` for `GUEST`, `1d` for registered accounts) and live database validation of `isBanned` and `tokenVersion`.
  - `auth`, `racer`, `admin`: authentication and role-based access guards.
  - `modes` & `textInput`: Zod validators (`quotes | code | hinglish | numbers`, 80–400 printable ASCII/newline characters, NFC normalization).
  - `page(items, query)`: pagination (`page`, `limit` 1–100), case-insensitive `search`, and whitelisted sorting (`createdAt`, `username`, `netWpm`, `mode`, `status`).
  - `errorHandler`: normalizes `ZodError` (`400`), Mongo duplicate key `11000` (`409`), Mongoose `CastError` (`404`), and generic `500` responses.

- **`backend/src/models.js`**
  - `User` (`users`): unique `username` & `email`, `passwordHash` (`select: false`), `role` (`RACER` | `ADMIN`), `isBanned`, `tokenVersion`, `settings` (`theme`, `sound`, `fontSize`).
  - `Text` (`texts`): `body`, `mode`, `difficulty`, `source`, `status` (`PENDING` | `ACTIVE` | `DISABLED`), `submittedBy`, `enduranceMinutes`.
  - `Race` (`races`): `roomId`, `textId`, `mode`, `startAt`, `endedAt`, `practice`, `participants` subdocuments (`userId`, `username`, `guest`, `place`, `netWpm`, `grossWpm`, `acc`, `timeMs`, `dnf`, `flagged`, `reasons`, `keyStats`, `wpmSeries`).
    - Compound indexes: `{ 'participants.userId': 1, startAt: -1 }` and `{ mode: 1, startAt: -1, 'participants.netWpm': -1 }`.
  - `Keystroke` (`keystrokes`): `raceId`, `userId`, `keys` (`{ k, t }`), `checksum` (SHA-256), `expiresAt` TTL index (`expireAfterSeconds: 0`).
  - `PersonalBest` (`personalbests`): unique `{ userId, textId }`, `netWpm`, `raceId`.
  - `Flag` (`flags`): `raceId`, `userId`, `username`, `reasons`, `score`, `status` (`OPEN` | `CONFIRMED` | `DISMISSED`), `reviewedBy`.
  - `PrivateRoom` (`rooms`): unique `code`, `hostId`, `mode`, `maxPlayers`.

### 1.3 Route Modules (`backend/src/routes/` & `backend/src/routes.js`)

| File | Prefix / Endpoints | Responsibility |
| --- | --- | --- |
| `routes.js` | `/health`, `/arena` | DB health probe (`503` if disconnected), online counts, sub-router mounting |
| `routes/shared.js` | — | Shared `credentials`, `username`, `publicUser`, and `finishedFilter` helpers |
| `routes/auth.js` | `/auth/*`, `/users/me/settings` | Registration, login, guest tokens, session check, logout revocation, settings updates |
| `routes/catalog.js` | `/rooms*`, `/texts` | Private room creation/lookup, approved sprint text metadata list, community submissions |
| `routes/stats.js` | `/races/:id*`, `/users/*`, `/leaderboard` | Race standings, replay authorization, weak-key aggregation, user profile stats, qualified leaderboard |
| `routes/sessions.js` | `/users/me/sessions*` | Private filtered session history, analytics summary, and 1–2 run comparison |
| `routes/admin.js` | `/admin/*` | Live arena metrics, text catalog moderation, flag review/dismissal, user suspension |

### 1.4 Services & Realtime Engine

- **`backend/src/realtime/rooms.js` (`Arena`)**
  - Owns the in-memory `rooms` Map and 100 ms (`10 Hz`) `race:progress` broadcast loop.
  - Manages room lifecycle (`WAITING -> PREPARING -> COUNTDOWN -> RUNNING -> SAVING -> FINISHED -> WAITING`).
  - Enforces public room auto-start (10s timer or full capacity), ghost lookup (`personal` / `top` / solo-public fallback), 5-second synchronized countdown (`startAt = Date.now() + 5000`), and 5-minute safety / 120-second post-first-finisher deadlines.
  - Handles keystroke batch validation (`batch` Zod schema: 1–60 keys, max `t = 600000`, rate limit 10 batches/sec), sequence reordering (`pending` Map, 30-batch recovery window, 2-second `SEQ_GAP` timer), 20,000-key cap, and 15-second disconnect grace window with host transfer.

- **`backend/src/services/scoring.js`**
  - `reconstruct(text, keys, timeMs)`: pure error-stop state machine producing `typed`, `pos`, `typedChars`, `correctKeystrokes`, `totalKeystrokes`, `uncorrectedErrors`, `finishT`, `grossWpm`, `netWpm`, `acc`, `timeMs`, `keyStats`, and 1-second `wpmSeries`.
  - `analyse(keys, result, signals, ceiling)`: computes inter-key standard deviation, 2-second burst window (`> 50` attempts), identical-timestamp paste detection (`> 20` keys), and weighted/hard trust scoring (`flagged = hard || score >= 0.8`).

- **`backend/src/services/sessions.js`**
  - `sessionAnalytics(runs)`: computes verified-only `avgWpm`, `bestWpm`, `avgAcc`, `minutes`, `consistency`, equal-window `improvement` (`window = min(5, floor(valid / 2))`), up to 100 chronological `trend` points, and per-mode breakdown.

- **`backend/src/services/seedPassages.js` & `backend/src/services/endurance.js`**
  - `seedPassages()`: idempotently upserts 16 built-in sprint passages per mode (`quotes`, `code`, `hinglish`, `numbers`).
  - `enduranceText(minutes)`: builds the 3-minute (3-section) or 5-minute (5-section) River City Endurance passage with deterministic ObjectIds.

---

## 2. Frontend Architecture (`frontend/src/`)

### 2.1 Core Shell & State

- **`frontend/src/main.jsx`**: Lazy-loaded `BrowserRouter` routes wrapped in `ErrorBoundary`, `MotionConfig reducedMotion="user"`, `AppProvider`, and `Shell`.
- **`frontend/src/lib.jsx`**:
  - `api(path, options)`: REST wrapper targeting `VITE_API_URL + '/api/v1'`.
  - `AppProvider`: persists `session` in `sessionStorage`, `settings` in `localStorage`, manages Socket.IO lifecycle (`websocket` + `polling` fallback), syncs registered user preferences, and provides `ensureGuest()` / `logout()`.
  - `emit(socket, event, payload)`: waits up to 20s for connection and applies a 5s ack timeout.
  - `useData(path, options)`: declarative fetch hook with `reload()`.
  - `useClock(socket)`: runs 5 `time:ping` samples on connect and every 30s, selecting the median offset.

### 2.2 Pages (`frontend/src/pages/`)

| Page | Route | Key Capabilities |
| --- | --- | --- |
| `Home.jsx` | `/` | 3D/2D `GarageScene`, car model & paint selector, `CinematicReel`, mode selector, Quick Race, private room code join, daily leaderboard preview |
| `Race.jsx` | `/race/:code` | Live room state machine, `StartingLights`, `Track`, `RaceCinematic`, `RaceHUD`, `TypingArea`, `Results`, ghost binary-search interpolation, `Tab + Enter` practice restart |
| `Setup.jsx` | `/room/new`, `/practice` | `CreateRoom` (mode + 2–8 players + grid preview) and `Practice` (Sprint or 3/5-min Endurance, passage picker, ghost selector) |
| `Sessions.jsx` | `/sessions` | Private session filters (`period`, `mode`, `type`), KPI cards, equal-window improvement banner, Recharts trend & mode bar charts, 1–2 run comparison (`RunComparison`) |
| `Stats.jsx` | `/leaderboard`, `/u/:username` | `Leaderboard` (Top 3 podium + ranked table + pinned personal standing) and `Profile` (`DriverCard`, stats, trend chart, `KeyboardHeatmap`, history) |
| `SubmitText.jsx` | `/texts/submit` | Authenticated form for community passage submissions (80–400 chars, live preview) |
| `Admin.jsx` | `/admin` | Metrics cards, `Flag review` with interactive `Replay` modal, `Text library` CRUD/approval, `Racers` suspension controls, `Live rooms` monitor |

### 2.3 Reusable UI, Typing, & 3D Components

- **Typing & Audio (`hooks/useTyping.js`, `components/TypingArea.jsx`, `utils/sound.js`, `utils/carMotion.js`)**:
  - Captures keystrokes immediately, prevents paste/drop (while emitting `race:signal`), queues up to 60 keys per 200 ms interval with 3 retries, tracks window blur/focus/visibility, drives damped car impulses (`COAST_MS = 2500`), and synthesizes optional Web Audio feedback.
- **2D / HUD Components (`components/`)**:
  - `Track.jsx`, `RaceTrackFallback.jsx`, `RaceHUD.jsx`, `Speedometer.jsx`, `StartingLights.jsx`, `Results.jsx`, `DriverCard.jsx`, `KeyboardHeatmap.jsx`, `GameModeTile.jsx`, `Circuit.jsx`, `CinematicReel.jsx`, `RaceCinematic.jsx`.
- **3D WebGL Scene (`components/three/`)**:
  - `GarageScene.jsx` (showroom turntable + SVG fallback), `RaceTrack3D.jsx` (curved/straight ribbon track, lane highlight, sprite tags, chase/trackside cameras), `CarModel.jsx` (`RacerCar`/`GhostCar` fallback chassis), `SpectralCar.jsx` (merged GLB + spinning wheels + custom clearcoat paint), `OpenWheelCar.jsx`, `AlpinePanorama.jsx` (HDR sky), `AlpineRoadside.jsx` (terrain slopes, instanced `pine.glb` forest, guardrails, bend signs), `EnduranceRoadside.jsx` (highway, river shader, bridge, downtown towers), `CourseGeometry.jsx`, `raceCourse.js` (`courseFrame`, `courseRibbon`).
