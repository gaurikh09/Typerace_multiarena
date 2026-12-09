# Verification record

Validated locally on 9 December 2026, Windows, Node.js 22.18.0. No cloud deployment or GitHub mutation was part of these checks.

| Check                                          | Observed result                                                     | Evidence                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------- |
| ESLint                                         | Passed                                                              | `validation/check-output.txt`                               |
| Scoring, recovery, and session analytics tests | 17 passed                                                           | `validation/sessions-unit-output.txt`                       |
| Production frontend build                      | Passed, including lazy-loaded Sessions page                         | `validation/sessions-build-output.txt`                      |
| REST/socket/MongoDB integration                | 17 checks passed, including private session filters and comparisons | `validation/sessions-integration-output.txt`                |
| Load                                           | 50/50 racers finished, seven rooms, zero errors                     | `validation/load-result.json`, `validation/load-output.txt` |
| Progress latency                               | p50 63 ms; p95 111 ms; 2,650 observed progress samples              | `validation/load-result.json`                               |
| Browser                                        | Nine check groups passed, no runtime errors                         | `validation/browser-result.json`                            |
| Dependency audit                               | Zero reported vulnerabilities                                       | `validation/audit-result.json`                              |

## Fresh-install verification

A second source copy was made without node_modules, runtime data, build output, or Git metadata. `npm ci --ignore-scripts` installed from the lockfile successfully with zero audit findings. `npm run check` was then run against that independent installation, reusing only the already-downloaded official MongoDB executable through `MONGOMS_SYSTEM_BINARY`. See `validation/fresh-install-output.txt`.

## Coverage

Unit tests cover the brief's worked scoring example, corrected mistakes, unfinished errors, empty input, bot/human timing, paste and clock plausibility, sequence reordering, duplicate suppression, two-second gap recovery, reconnect state restoration, 15-second DNF/host transfer, and batch limits.

Integration covers real registration/hash/login errors, duplicates, protected roles and guest permissions, text review, private rooms and host authorization, shared countdown timestamps, pre-start text hiding/input rejection, real-time key batches, bot flags, persisted result tables, replay evidence, leaderboard exclusion, admin dismissal, profiles/key stats, logout revocation, and account suspension.

The browser test checks real UI sign-in, data-driven profile/history/heatmap, practice countdown, a saved ghost, actual keyboard typing with an intentionally corrected mistake, a server-verified final result, theme settings, 360 px layouts for six page types, and an admin playing a stored replay.

## Screenshots

- [Desktop arena](validation/home-desktop.png)
- [Mobile arena](validation/home-mobile.png)
- [Profile](validation/profile-desktop.png)
- [Active race](validation/race-desktop.png)
- [Results](validation/results-desktop.png)
- [Admin replay](validation/admin-replay.png)

## Interpretation and limits

The load measurement includes batching-independent send-to-observed-progress time on this local machine. It is not a claim of public-network latency or production throughput. The suite generates isolated test records, separate from the labelled synthetic development seed data. A third-party evaluator may run additional checks.

Docker/Compose files were inspected but not executed because Docker is not installed. No claims are made for horizontal scaling, refresh tokens, Redis, tournaments, email recovery, or a live deployment. The browser test expects the seeded development accounts; backend integration and load tests are self-contained.

## Sessions addition verification

The session archive adds four analytics unit tests (17 unit/recovery tests total) and one integration check group (17 total), including history pagination, period/mode/type filters, owned details, comparisons, guest denial, and private-access rejection. `validation/sessions-integration-output.txt` records the new integration run.

The expanded browser suite now has nine check groups. It finishes a real practice race, follows View saved session, reloads the page, selects two saved runs, filters practice sessions, and verifies the authenticated Sessions page at 360 px. See `validation/sessions-desktop.png`, `validation/sessions-mobile.png`, and `validation/browser-result.json`. The earlier fresh-install and load reports refer to the foundation build; race transport and persistence are unchanged by this read-only analytics feature.

## Public race results regression check

The integration suite requests the public race result during the countdown and expects HTTP `404`. After both racers finish, it requests the same race ID and checks that its results were persisted. This covers the results boundary separately from the Socket.IO check that keeps the passage hidden before the start.

## Hosted release verification

The live Vercel frontend connected to the Render backend over WebSockets in two independent browser sessions. Both racers joined one room, received the same passage, finished, and retrieved their saved Sessions records under the same race ID. The hosted health endpoint reported MongoDB connected.

A separate hosted API smoke test covered registration, login, guest access, private room creation, all four passage modes, replay, profile stats and session comparison. A normal account received `403` on admin endpoints. Admin moderation success cases were exercised in the local integration suite.
