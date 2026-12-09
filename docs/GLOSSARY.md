# TypeRace Glossary

Definitions of gameplay, scoring, anti-cheat, and analytics terms used across the TypeRace codebase and documentation.

---

## Gameplay & Modes

- **Quick Race**: Public multiplayer matchmaking (`room:quick`). Places up to 8 racers into a shared `WAITING` room for the chosen mode, auto-starting after 10 seconds or immediately when full.
- **Private Room**: Invite-only multiplayer room (`POST /api/v1/rooms`) identified by a 6-character alphanumeric code. Requires a registered account to create; guests may join via code/link.
- **Solo Practice**: Single-player time trial (`practice:start`) for registered accounts. Supports Sprint passages or 3- and 5-minute Endurance runs, with optional Ghost replay.
- **River City Endurance**: Longer multi-paragraph English practice mode (`3` or `5` minutes) taking racers along a highway, river bridge, and downtown route (`backend/src/services/endurance.js`).
- **Error-Stop Mode**: Typing rule where a wrong character blocks cursor progression until `Backspace` removes it. Prevents skipping past mistakes and enforces clean passage completion.
- **DNF (Did Not Finish)**: Status assigned when a racer fails to complete the passage before the 2-minute post-first-finisher deadline, the 5-minute race safety limit, the Endurance timer, or the 15-second disconnect grace period.
- **Ghost**: A recorded replay of either the user's personal best (`personal`) or the overall fastest verified run (`top`) for a specific `textId`. Solo public rooms also attach a top ghost automatically when available.

## Scoring & Metrics

- **Gross WPM**: `(final reconstructed buffer length / 5) / elapsedMinutes`.
- **Net WPM**: `max(0, grossWpm - uncorrectedErrors / elapsedMinutes)`. Rounded to 1 decimal place on the server.
- **Accuracy (`acc`)**: `(correct character attempts / total character attempts) * 100`. `Backspace` is excluded from the denominator, while corrected mistakes remain counted in total character attempts.
- **WPM Series (`wpmSeries`)**: Per-second (`>= 1000 ms` intervals) snapshots of reconstructed WPM during a race, used for post-race area charts and session comparisons.
- **Key Stats (`keyStats`)**: Map of expected character -> `{ presses, errors }` collected during server reconstruction. Aggregated across unflagged runs to power the Weak-Keys Heatmap.

## Trust & Anti-Cheat

- **Clock Offset**: Median of five `time:ping` / `time:pong` round-trip estimates (`serverNow - (t0 + rtt / 2)`), used to align client countdowns and relative keystroke timestamps with the server clock.
- **Sequence Gap (`SEQ_GAP`)**: Trust signal (`+0.5`) triggered when an out-of-order `race:keys` batch leaves a missing sequence number unrecovered for more than 2 seconds.
- **Keystroke Checksum**: SHA-256 hex digest of the serialized accepted `keys` array stored on `Keystroke` documents for replay integrity verification.
- **Hard Flag vs. Weighted Score**: Signals `SPEED_CEILING`, `PASTE`, and `CLOCK_MISMATCH` immediately flag a run (`hard = true`). Weighted signals (`LOW_VARIANCE` +0.6, `SEQ_GAP` +0.5, `BLUR` +0.4, `IMPOSSIBLE_FIRST_KEY` +0.3) flag a run when their sum reaches `>= 0.8`.

## Progression, Leaderboards, & Sessions

- **Leaderboard Qualification**: Requires at least **10 completed, unflagged multiplayer races** on a registered non-suspended account. Guest runs, practice runs, DNF runs, and flagged runs do not count.
- **Driver Tier**: Career badge derived from verified server stats (`bestWpm` and `races`):
  - `Grid Rookie` (default)
  - `Street Racer` (`50+` WPM, `3+` races)
  - `Track Specialist` (`75+` WPM, `10+` races)
  - `Apex Pro` (`100+` WPM, `15+` races)
  - `Grandmaster` (`130+` WPM, `25+` races)
- **Speed Consistency**: `max(0, 100 - (stdDev(netWpm) / mean(netWpm)) * 100)` across verified runs in the current Sessions filter (requires at least 2 verified runs).
- **Recent Improvement**: Compares the latest `N` verified runs against the preceding `N` verified runs, where `N = min(5, floor(validCount / 2))`.
