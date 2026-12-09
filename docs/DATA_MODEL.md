# Data Model & Persistence Reference

Detailed reference for the seven Mongoose models defined in `backend/src/models.js`, including fields, defaults, constraints, indexes, and retention behavior.

---

## 1. `User` (`users` collection)

Stores registered racer and administrator accounts. Guest participants are ephemeral JWT claims and are **not** written to `users`.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `username` | `String` | `required`, `unique`, `index` | Validated on input: 3–20 `[a-zA-Z0-9_]` characters |
| `email` | `String` | `required`, `unique` | Normalized to lowercase and trimmed on input (max 254 chars) |
| `passwordHash` | `String` | `required`, `select: false` | bcrypt hash (cost factor 12); excluded from ordinary queries |
| `role` | `String` | `enum: ['RACER', 'ADMIN']`, default `'RACER'` | Checked against DB on every `verifyToken()` call |
| `isBanned` | `Boolean` | default `false` | Suspended accounts fail token verification and have active sockets closed |
| `tokenVersion` | `Number` | default `0` | Incremented on `POST /api/v1/auth/logout` to invalidate active JWTs |
| `settings.theme` | `String` | default `'carbon'` | Allowed via API: `'carbon'`, `'paper'`, `'midnight'` |
| `settings.sound` | `Boolean` | default `false` | Toggles Web Audio keystroke, countdown, and finish chimes |
| `settings.fontSize` | `Number` | default `24` | Allowed via API: `18`–`32` px |
| `createdAt`, `updatedAt` | `Date` | Mongoose `timestamps: true` | Automatic audit timestamps |

### Public Projection (`publicUser`)

Returned by `/auth/register`, `/auth/login`, `/auth/me`, `/users/:username/stats`, and `/admin/users/:id`:

```json
{
  "id": "6610...",
  "username": "neha",
  "role": "RACER",
  "settings": {
    "theme": "carbon",
    "sound": false,
    "fontSize": 24
  }
}
```

---

## 2. `Text` (`texts` collection)

Stores sprint passages (`quotes`, `code`, `hinglish`, `numbers`) and on-demand River City Endurance passages.

| Field | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `body` | `String` | `required` | Community/admin inputs require 80–400 chars matching `^[\x20-\x7E\n]+$` |
| `mode` | `String` | `enum: ['quotes', 'code', 'hinglish', 'numbers']`, `required` | Passage category |
| `difficulty` | `String` | `enum: ['easy', 'medium', 'hard']`, default `'medium'` | Curated difficulty label |
| `source` | `String` | default `'TypeRace originals'` | Max 100 chars on submission |
| `status` | `String` | `enum: ['PENDING', 'ACTIVE', 'DISABLED']`, default `'PENDING'` | Only `'ACTIVE'` passages are selected for races |
| `submittedBy` | `ObjectId` | optional | User ID of submitter or admin creator |
| `enduranceMinutes` | `Number` | optional (`3` or `5`) | Present only on Endurance passages; excluded from normal sprint queries |
| `createdAt`, `updatedAt` | `Date` | `timestamps: true` | Automatic audit timestamps |

---

## 3. `Race` (`races` collection)

Canonical record for both multiplayer races and solo practice sessions (`practice: true`). Also serves as the backing store for `/users/me/sessions` and `/users/me/sessions/compare`.

| Field | Type | Notes |
| --- | --- | --- |
| `roomId` | `String` | Room code (e.g., 6-character code or `'DEMO'` for seeded data) |
| `textId` | `ObjectId` | `ref: 'Text'` |
| `mode` | `String` | `'quotes'`, `'code'`, `'hinglish'`, or `'numbers'` |
| `startAt` | `Date` | Synchronized race start timestamp |
| `endedAt` | `Date` | Set when finalization completes; `endedAt: { $ne: null }` marks finished races |
| `practice` | `Boolean` | `true` for solo practice / endurance; `false` for public & private multiplayer |
| `participants` | `[Participant]` | Embedded array (no `_id` per subdocument) |

### `Participant` Subdocument

| Field | Type | Meaning |
| --- | --- | --- |
| `userId` | `String` | MongoDB user ID string or `'guest-<uuid>'` |
| `username` | `String` | Display name at race time |
| `guest` | `Boolean` | `true` if `role === 'GUEST'` |
| `place` | `Number` | 1-based finish position (`null` for DNF) |
| `netWpm` | `Number` | Server-computed net WPM (1 decimal place) |
| `grossWpm` | `Number` | Server-computed gross WPM (1 decimal place) |
| `acc` | `Number` | Accuracy percentage (1 decimal place) |
| `timeMs` | `Number` | Duration in milliseconds |
| `dnf` | `Boolean` | Did Not Finish flag |
| `flagged` | `Boolean` | Anti-cheat review flag (`true` excludes from leaderboards & analytics) |
| `reasons` | `[String]` | Triggered signal codes |
| `keyStats` | `Mixed` | Map of expected character -> `{ presses, errors }` |
| `wpmSeries` | `[{ t, wpm }]` | Per-second reconstructed WPM points |

### Indexes on `races`

- `{ 'participants.userId': 1, startAt: -1 }` — optimizes profile history, weak-keys aggregation, and `/users/me/sessions`.
- `{ mode: 1, startAt: -1, 'participants.netWpm': -1 }` — optimizes leaderboard queries by mode and time window.

---

## 4. `Keystroke` (`keystrokes` collection)

Stores accepted keystroke timing arrays for registered racers to support admin replay and ghost racing.

| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `raceId` | `ObjectId` | `ref: 'Race'` |
| `userId` | `String` | Registered user ID |
| `keys` | `[{ k, t }]` | Sequence of `{ k: String, t: Number }` (`_id: false`) |
| `checksum` | `String` | SHA-256 hex digest of `JSON.stringify(keys)` |
| `expiresAt` | `Date` | Set to `now + 30 days` for ordinary runs; unset for personal bests |

### Indexes on `keystrokes`

- `{ raceId: 1, userId: 1 }` (`unique: true`)
- `{ expiresAt: 1 }` (`expireAfterSeconds: 0`) — MongoDB TTL index automatically purges expired non-best replays.

---

## 5. `PersonalBest` (`personalbests` collection)

Tracks each registered racer's fastest unflagged, non-DNF run per passage (`textId`) to power `personal` and `top` ghosts.

| Field | Type | Notes |
| --- | --- | --- |
| `userId` | `String` | Registered user ID |
| `textId` | `ObjectId` | Passage ID |
| `netWpm` | `Number` | Highest verified net WPM achieved on `textId` |
| `raceId` | `ObjectId` | Winning race reference (points to `Keystroke` replay) |

- Unique index: `{ userId: 1, textId: 1 }`.

---

## 6. `Flag` (`flags` collection)

Stores moderation items created when `analyse()` marks a registered racer's run as `flagged: true`.

| Field | Type | Constraints / Default |
| --- | --- | --- |
| `raceId` | `ObjectId` | Race reference |
| `userId` | `String` | Flagged user ID |
| `username` | `String` | Snapshot of username |
| `reasons` | `[String]` | Triggered anti-cheat signal names |
| `score` | `Number` | Weighted trust score |
| `status` | `String` | `enum: ['OPEN', 'CONFIRMED', 'DISMISSED']`, default `'OPEN'` |
| `reviewedBy` | `String` | Admin user ID set on review |

---

## 7. `PrivateRoom` (`rooms` collection)

Persists private invite room metadata so codes survive lookups before players connect or if the room is lazily reloaded into memory.

| Field | Type | Notes |
| --- | --- | --- |
| `code` | `String` | `unique: true`, 6 uppercase hex characters |
| `hostId` | `String` | Creator user ID |
| `mode` | `String` | Selected passage mode |
| `maxPlayers` | `Number` | Room capacity (`2`–`8`) |
