# TypeRace scope and five-part delivery

The user's request authorizes a complete local frontend/backend build with five-member ownership and system design. The attached PS03 document supplies product requirements. Its exam, commit, publication, and submission instructions do not authorize repository mutations, publishing, deployment, fabricated contribution history, or messages to other people.

## Part 1 — Foundation and identity

Separate React/Vite frontend and Express/MongoDB backend; registration/login/logout, guests, socket sessions, role enforcement, configuration, seeded development setup, reusable shell and UI states.

## Part 2 — Live arena

Public and private rooms, host controls, 1–8 participants, server timestamps, five clock samples, text disclosure at start, error-stop typing, 200 ms input batches, 10 Hz progress, finishing, DNF, reset, reconnect, host transfer.

## Part 3 — Scoring and trust

Replay input on server. Use final reconstructed buffer length for gross WPM as in the brief's worked example; subtract uncorrected-error penalty for net WPM. Accuracy includes corrected errors. Apply hard and weighted anti-cheat signals, keep flagged records out of rankings, retain replay/checksum evidence.

## Part 4 — Progress and moderation

Practice, ghosts, profiles/trends/history, key-error heatmap, qualified leaderboards, text submissions, admin catalog control, flag replay/review, users, and metrics.

## Part 5 — Presentation and verification

Original restrained interface, three themes, responsive layout, accessibility basics, separate workspace documentation, architecture/API docs, unit/integration/browser/load tests, evaluator walkthrough, optional container configuration.

## Scope boundaries

Redis, tournaments, refresh tokens, and password-reset email are outside this implementation. A live deployment and narrated demo are not performed. Team member identities are intentionally left for the actual team. Every member should explain and review the code they contribute.

## Requested extension — Sessions

Every signed-in completed run remains available through a separate Sessions tab. Persisted history includes multiplayer/practice, speed, accuracy, duration, place, status, timeline, text, and mistake-key details. Filters, progress charts, mode averages, consistency, recent improvement, and two-run comparisons help track typing development. Details are account-private; guests sign in to access personal tracking. Canonical Race records are reused without duplicate storage.
