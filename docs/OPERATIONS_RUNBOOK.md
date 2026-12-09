# Operations & Moderation Runbook

Standard operating procedures for monitoring TypeRace, moderating community content, reviewing anti-cheat flags, and managing MongoDB data.

---

## 1. Service Health & Live Monitoring

### Health Endpoint

- **Route**: `GET /api/v1/health`
- **Healthy (`200`)**: `{ "success": true, "data": { "status": "ok", "database": "connected" } }`
- **Degraded (`503`)**: `{ "success": false, "error": { "code": "DATABASE_UNAVAILABLE", "message": "Database is reconnecting." } }`
  - Indicates `mongoose.connection.readyState !== 1`. Check `MONGO_URI`, network access, or Atlas cluster status.

### Public Arena Pulse

- **Route**: `GET /api/v1/arena`
- Returns `racersOnline` (Socket.IO connected clients) and `rooms` (active `PUBLIC` rooms).

### Admin Metrics

- **Route**: `GET /api/v1/admin/metrics` (requires `ADMIN` role)
- Returns:
  - `racersOnline`: total connected sockets.
  - `rooms`: live snapshots of all in-memory rooms (`WAITING`, `PREPARING`, `COUNTDOWN`, `RUNNING`, `SAVING`, `FINISHED`).
  - `uptime`: backend process uptime in seconds.
  - `flags`: count of `OPEN` anti-cheat flags awaiting review.
  - `pendingTexts`: count of community passages in `PENDING` status.

---

## 2. Anti-Cheat Flag Review Workflow

Flags are generated in `backend/src/services/scoring.js` (`analyse()`) and persisted to the `flags` collection when `hard === true` or `score >= 0.8`.

### Signal Reference

| Signal | Condition | Weight / Effect | Review Guidance |
| --- | --- | --- | --- |
| `SPEED_CEILING` | Net WPM > `SPEED_CEILING_WPM` (default `220`) or `> 50` attempts in 2s | Hard flag | Replay keystrokes to distinguish inhuman bursts from misconfigured ceiling |
| `PASTE` | Client `paste` event or `> 20` characters with identical timestamp `t` | Hard flag | Confirm if characters appear instantaneously without natural typing cadence |
| `CLOCK_MISMATCH` | Timestamp regression, future timestamp `> 250` ms ahead of server elapsed, or `> 20,000` keys | Hard flag | Indicates tampered timestamps, extreme client clock manipulation, or buffer flooding |
| `LOW_VARIANCE` | `>= 50` characters and inter-key SD `< 12` ms | `+0.6` | Weak signal alone; only flags when combined with another signal |
| `SEQ_GAP` | Missing `race:keys` sequence unrecovered after 2s | `+0.5` | Can occur during severe packet loss; inspect replay continuity |
| `BLUR` | Character progress while client reported window `blur` / hidden | `+0.4` | Check if typing continued off-focus or was a brief focus glitch |
| `IMPOSSIBLE_FIRST_KEY` | First character timestamp `< 120` ms after `startAt` | `+0.3` | Weak signal; check alongside total rhythm |

### Admin Review Steps (`/admin` -> Flag review)

1. Click **Replay** on an `OPEN` flag to open the keystroke replay modal (`GET /api/v1/races/:id/replay/:userId`).
2. Step or play at `0.25x`–`4x` speed to inspect character cadence and error corrections.
3. Choose an outcome (`PATCH /api/v1/admin/flags/:id`):
   - **Dismiss (`DISMISSED`)**: Sets `participants.$.flagged = false` on the `Race` document. If the run is not `dnf` and beats the user's current `PersonalBest` for that `textId`, the backend updates `PersonalBest` and removes `expiresAt` on the `Keystroke` replay so it remains permanently available for ghosts.
   - **Confirm (`CONFIRMED`)**: Keeps `participants.$.flagged = true`. The run remains visible in race history labeled `In review` / flagged, but stays excluded from leaderboards, profile averages, and session analytics.
4. **Account Suspension (Separate Action)**:
   - Confirming a flag does **not** automatically ban a user.
   - To suspend an account (`PATCH /api/v1/admin/users/:id` with `{ "isBanned": true }`), verify repeat or deliberate abuse. Suspension immediately disconnects matching active sockets and invalidates future REST/Socket authentication. Self-suspension is blocked (`SELF_BAN`).

---

## 3. Passage Catalog Moderation (`/admin` -> Text library)

Community submissions (`POST /api/v1/texts`) enter with `status: 'PENDING'`.

1. Filter or inspect `PENDING` texts via `GET /api/v1/admin/texts?status=PENDING`.
2. Verify passage quality:
   - Length is 80–400 characters, printable ASCII (`\x20-\x7E`) or newlines (`\n`).
   - Matches the tagged `mode` (`quotes`, `code`, `hinglish`, `numbers`) and `difficulty` (`easy`, `medium`, `hard`).
   - Contains accurate `source` attribution and no offensive or corrupted formatting.
3. Approve (`status: 'ACTIVE'`), edit (`PATCH /api/v1/admin/texts/:id`), or disable (`status: 'DISABLED'`). Only `ACTIVE` sprint texts (without `enduranceMinutes`) are randomly selected for public/private sprint matchmaking.

---

## 4. Database Collections & Retention

| Collection | Retention Policy | Operational Notes |
| --- | --- | --- |
| `users` | Persistent | `passwordHash` excluded by default (`select: false`); `tokenVersion` invalidates JWTs on logout |
| `texts` | Persistent | Built-in sprint texts auto-upserted in `production`; endurance texts upserted on demand |
| `rooms` | Persistent metadata | Stores private room invite codes (`code`, `hostId`, `mode`, `maxPlayers`); live player state is in memory |
| `races` | Persistent | Canonical storage for race results, profile stats, leaderboards, and `/sessions` archive |
| `keystrokes` | **30-day TTL** for non-best runs | `expiresAt` is unset for `PersonalBest` runs so ghost replays never expire |
| `personalbests` | Persistent | One record per `(userId, textId)` pointing to winning `raceId` |
| `flags` | Persistent | Audit trail of `OPEN`, `CONFIRMED`, and `DISMISSED` trust reviews |

---

## 5. Graceful Shutdown & Restart Impact

- `backend/src/index.js` traps `SIGINT` and `SIGTERM` to clear all room timers (`arena.close()`), close Socket.IO and HTTP listeners, and disconnect Mongoose.
- **Restart impact**:
  - In-flight `WAITING`, `COUNTDOWN`, or `RUNNING` rooms in memory are cleared on backend restart.
  - All completed `races`, `keystrokes`, `personalbests`, `flags`, `texts`, `rooms` (private code configs), and `users` remain intact in MongoDB.
