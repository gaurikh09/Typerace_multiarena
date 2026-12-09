# Request and implementation record

This records the actual high-level requests received and major implementation decisions. It does not invent 10–20 historical prompts or claim separate human authorship. Team members should append the real prompts and reviews they use while understanding and improving the project.

## User request 1

Build the linked TypeRace project completely, including frontend and backend; divide it into five parts; keep all work local until explicitly authorized to push; use a deliberate visual design.

Result: reviewed the supplied PS03 brief, inspected the empty linked repository, and created a local full-stack application with five delivery parts.

## User clarification 2

Keep frontend and backend in separate files/folders; five real team members will contribute to GitHub; an external tool will check the project; focus on frontend, backend, system design, and systematic implementation; do not perform further repository operations.

Result: separate `frontend/` and `backend/` workspaces, modular routes/components, one reproducible lockfile, five-member ownership plan, architecture/API documentation, independent verification commands. No commits, staging, pushing, deployment, or attributed team contributions.

## Implementation decisions for team review

- Follow the worked WPM example where glossary wording is ambiguous; cover it with a unit test.
- Reconstruct input on the server; use client calculations only for immediate visual feedback and local accuracy display.
- Keep hot room state in memory, durable completed history in MongoDB.
- Provide a real managed local MongoDB process for fresh-machine setup, plus external MongoDB configuration for deployment.
- Treat anti-cheat as combined plausibility evidence and admin review, not an automatic claim of cheating.
- Use original CSS/SVG artwork, local fonts, restrained color, and a calm typing interface.
- Validate real HTTP/socket/database flows, browser keyboard entry, and 50 concurrent racers.

## Add your review entries

For each actual team review, record date, member, exact prompt/question, files changed, what was learned, and checks run. Each member should be able to explain the contribution they commit.

## User request 3 — Saved sessions

After a race ends, keep that session's data in a separate tab with visualizations for tracking typing improvement and comparing runs.

Result: Sessions tab, private persisted-history APIs, filtered progress/mode charts, equal-window improvement and consistency metrics, one/two-run details with speed timelines and mistake keys, and a direct link from saved race results. Existing canonical MongoDB race records are reused. Added unit, integration, and browser coverage; no Git operations.

## User request 4 — TypeRace 2.0 AAA-inspired gamified UI/UX overhaul

Transform TypeRace into a competitive motorsport-inspired racing game ("YOUR KEYBOARD IS YOUR ENGINE") featuring a 3D Racing Garage hero, 3D multi-lane RaceTrack with 60 FPS damped server-authoritative car animation, automatic 2.5D track fallback, F1 starting lights, radial WPM speedometer HUD, Monkeytype-calm typing engine, victory podium, Hall of Speed leaderboard podium, Driver Career identity & interactive keyboard diagnostics, while preserving 100% of backend APIs, Socket.io events, and PS03 requirements.

Result:
- Installed `three`, `@react-three/fiber`, `@react-three/drei`, and `framer-motion` (React 19 compatible).
- Built reusable 3D and motorsport UI components: `CarModel` (`RacerCar` & `GhostCar` with shared geometries and GPU disposal), `GarageScene`, `RaceTrack3D` (sprite labels, 60 FPS ref-driven damped motion, finish-line gating), `RaceTrackFallback` (2.5D asphalt circuit), `Speedometer`, `RaceHUD`, `StartingLights` (5-pod F1 gantry synced to `startAt`), `GameModeTile`, `DriverCard`, `KeyboardHeatmap`, and elevated `Results` victory podium.
- Upgraded design system with `Rajdhani`, `Space Grotesk`, and `JetBrains Mono`, motorsport carbon palette (`#080B10`, `#0F1115`, `#1A1D24`, `#FACC15`, `#00D9FF`, `#8B5CF6`), Web Audio API sound effects, and graphics quality / livery / reduced-motion preferences.
- Verified with ESLint, Vite production build, unit tests, integration tests, 2-player live Playwright sync, 2.5D fallback, and 1920/1440/1366/768/360 responsive layout checks.
