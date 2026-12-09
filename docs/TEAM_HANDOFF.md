# Five-member ownership and handoff

This is a **review and contribution plan**, not a claim that five people have already authored this code. Replace Member 1–5 with your real names and roll numbers. Each person should inspect, understand, improve, and commit their own contribution. No automatic commits or pushes have been made.

| Member   | Part                                           | Primary files                                                                                                                                                                                                                             | Review responsibility                                                                | Evidence to demonstrate                                                          |
| -------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Member 1 | Frontend foundation and identity               | `frontend/src/main.jsx`, `lib.jsx`, `components.jsx`, `pages/Home.jsx`, `styles.css`                                                                                                                                                      | Session lifecycle, routing, API failures, design consistency, responsive shell       | Register, wrong-password error, login, logout, guest entry, theme settings       |
| Member 2 | Frontend race experience                       | `frontend/src/hooks/useTyping.js`, `components/Track.jsx`, `TypingArea.jsx`, `Results.jsx`, `pages/Race.jsx`, `Setup.jsx`                                                                                                                 | Input latency, error-stop parity, countdown, batch delivery, ghost rendering         | Two browser sessions in one room, mistakes corrected, real progress, reconnect   |
| Member 3 | Backend identity and persistence               | `backend/src/config.js`, `models.js`, `middleware.js`, `routes/auth.js`, `catalog.js`, `shared.js`, `backend/scripts/seed.js`                                                                                                             | Validation, hashes, tokens, permissions, indexes, safe configuration                 | Protected endpoints reject guests, persisted accounts, text queue, room capacity |
| Member 4 | Backend realtime and scoring                   | `backend/src/realtime/rooms.js`, `services/scoring.js`, `backend/test/`, `scripts/integration.mjs`                                                                                                                                        | State machine, timing trust, sequence recovery, anti-cheat, DNF, finalization        | Explain worked WPM calculation; demonstrate 400 WPM flag, paste, host transfer   |
| Member 5 | Analytics, moderation, and system verification | `frontend/src/pages/Stats.jsx`, `Admin.jsx`, `SubmitText.jsx`, `backend/src/routes/stats.js`, `admin.js`, `backend/src/index.js`, `docs/`, `scripts/load.mjs`, `browser.mjs`, `test-harness.mjs`, `check.mjs`, `dev.mjs`, container files | Ranking qualification, flag dismissal, replay access, architecture, full integration | Explain diagram; review replay; show profile/heatmap; run 50-racer load test     |

## Review order

1. Member 3 walks the team through the user/text/race models and response shapes.
2. Members 2 and 4 agree on socket payloads using `API.md`, then explain one entire race together.
3. Member 1 verifies page entry points and how anonymous users become temporary guests.
4. Member 5 checks all data screens against real persisted results, then runs the full verification.
5. Each member runs the app independently from a fresh install and records the feature they actually reviewed or changed.

## Shared files

The root lockfile, manifests, `frontend/src/styles.css`, `lib.jsx`, and shared component shell affect multiple parts. Have one member integrate dependency/shared-style changes at a time. Tests and the public socket/API contract should be agreed before changing event names or result fields. Install dependencies from the root to maintain one authoritative lockfile.

## Before each person's contribution is ready

- They can explain their assigned request/event, state changes, error path, and persistence behavior.
- Their feature works with another member's frontend/backend running independently.
- They run relevant checks and inspect the actual output.
- They replace placeholders in team submission metadata only with real details.
- They do not commit `.env`, `.data/`, dependency folders, or credentials for external services.

There are no staged changes or generated attribution instructions. Your team controls the final repository history and when to publish it.

## Sessions addition — Member 5

The personal archive adds `frontend/src/pages/Sessions.jsx`, `backend/src/routes/sessions.js`, `backend/src/services/sessions.js`, and `backend/test/sessions.test.js`. Member 5 owns its analytics/privacy review; Members 1 and 2 review navigation and the results-to-session link. Existing canonical race storage is reused. Integration and browser checks cover a newly completed run, reload persistence, filters, two-run comparison, and unauthorized access.
