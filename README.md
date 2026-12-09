# TypeRace | Multiplayer Typing Arena

Race a friend through the same passage, chase your fastest recorded run, or find out which keys keep slowing you down. TypeRace turns typing progress into a live car race and saves signed-in racers’ results for comparison after the finish.

**Project status.** The application has been built locally. This repository starts with the project overview. The five-person team will publish the source in separate contributions. The setup and test commands below apply to the full source tree.

## On the starting grid

| Mode | How it works |
| --- | --- |
| Quick race | Join a public room as a guest or a signed-in racer. Up to eight players share a countdown and receive the passage at the start. |
| Private room | Create a room and share its six-character code. The host chooses the text mode and starts the race. |
| Solo practice | Race at your own pace. When a recorded run is available, add a ghost to see where you gain or lose ground. |

In the chase view, each car follows its racer’s progress through the passage. A mistake holds your position until you correct it. The server reconstructs the run from keystrokes and calculates net words per minute (WPM), accuracy, elapsed time and finish order.

## After the finish

Open **Sessions** from a signed-in account to revisit practice and multiplayer runs. Select two runs to compare their speed curves, accuracy and most frequently missed keys. Filter by text mode or race type to compare similar passages. Flagged and unfinished runs stay in history and are excluded from improvement metrics.

Daily, weekly and all-time leaderboards track eligible multiplayer scores. Administrators can review flagged replays and moderate submitted passages.

## Run locally

Use Node.js **22.13 or later** and npm **10 or later**. From the directory containing the root package.json, run:

~~~sh
npm ci
npm run dev
~~~

Open **http://127.0.0.1:5173**. The API listens on port **5000**. The development launcher starts both workspaces and a local MongoDB process, then seeds an empty database. The first run needs internet access for the MongoDB binary. Local data persists in `.data/mongo/` between restarts.

For a quick walkthrough, register a racer account. Open **Practice**, finish a passage, then choose **View saved session** to inspect the run.

## How the project fits together

| Directory | Responsibility |
| --- | --- |
| `frontend/` | React and Vite client for matchmaking, the race view, typing input, results and session charts |
| `backend/` | Express REST API, Socket.IO race rooms, scoring and MongoDB persistence |
| `scripts/` | Local launcher, integration checks, browser walkthrough and load tests |
| `docs/` | System design, API and socket contracts, evaluation guide and team handoff |

Socket.IO carries countdowns, keystroke batches and live progress. The backend owns the live room state and finalizes scores. Completed race records in MongoDB power the Sessions tab, profiles and rankings.

## Verification

| Command | Coverage |
| --- | --- |
| `npm run check` | Lint, backend unit tests, production frontend build and integration tests |
| `npm run test:load` | Concurrent racers against an isolated backend and database |
| `npm run test:browser` | Sign-in, practice, saved sessions, comparisons and responsive layouts. Run against the seeded development app in a second terminal. |

For browser checks, use Chrome or Edge on Windows, or install Chromium with `npx playwright install chromium`.

## Five-part contribution plan

1. **Frontend foundation** — Navigation, sign-in, guest entry and the arena home.
2. **Race experience** — Countdown, keyboard input, chase view, ghosts and results.
3. **Identity and storage** — Authentication, permissions, database models and passage catalog.
4. **Realtime engine** — Room lifecycle, reconnection, scoring and race validation.
5. **Analytics and verification** — Saved sessions, comparisons, moderation, system design and end-to-end checks.
