# TypeRace | Multiplayer Typing Arena

TypeRace turns a shared typing passage into a live car race. Up to eight players can race in one room. The server verifies scores from keystrokes and saves signed-in players’ results for replay and comparison.

## Race modes

See the [player guide](GAME_RULES.md) for typing controls, race limits, reconnecting and leaderboard eligibility.

- **Quick race** joins a public room as a guest or a signed-in racer. Everyone types the same passage after a shared countdown.
- **Private room** lets a signed-in host create a room, share its six-character code and start the race.
- **Solo practice** offers sprints and 3- or 5-minute Endurance runs. Endurance takes drivers along a curved highway, over a river bridge and into downtown. Practice can use a recorded ghost when one is available.

The player’s car reacts to the first correct keystroke, picks up speed as typing gets faster and eases to a stop over about 2.5 seconds when typing pauses. Correct a mistake with Backspace to keep progressing. Passages include English quotes, code, Hinglish, and numbers and symbols.

## Results and moderation

**Sessions** shows saved practice and multiplayer runs for signed-in racers. Compare two runs by speed, accuracy and missed keys. The leaderboard requires 10 completed, unflagged multiplayer races. Admins can review flagged runs with keystroke replay and moderate submitted passages.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, React Router, Socket.IO client, Recharts, Three.js |
| Backend | Node.js, Express, Socket.IO, MongoDB with Mongoose, JWT, Zod |
| Tooling | npm workspaces, ESLint, Prettier, Playwright, Node test runner |

## Project structure

| Path | Responsibility |
| --- | --- |
| `frontend/` | React and Vite client: pages, race components, typing engine and styles |
| `backend/` | Express API, Socket.IO arena, scoring, persistence and admin routes |
| `scripts/` | Development launcher plus lint, unit, integration, load and browser checks |
| `docs/` | API contract and system design; asset credits live under `frontend/public` |

## Run locally

Use Node.js **22.13+** and npm **10+**. Clone the repository and run the development launcher from the root:

~~~sh
git clone https://github.com/gaurikh09/Typerace_multiarena.git
cd Typerace_multiarena
npm ci
npm run dev
~~~

Open [localhost:5173](http://127.0.0.1:5173/). The launcher starts Vite, the API on port 5000 and a local MongoDB process, seeds an empty database and stores data in `.data/mongo/`. The first run downloads the MongoDB binary and needs internet access.

To run the workspaces separately, copy `backend/.env.example` to `backend/.env`, provide a real `MONGO_URI` and `JWT_SECRET`, then run `npm run dev --workspace backend` and `npm run dev --workspace frontend` from the root.

## Configuration

The backend reads `PORT`, `MONGO_URI`, `JWT_SECRET` and `CLIENT_URL` from the environment. `JWT_SECRET` must be a new random value of at least 32 characters. Keep database credentials and signing secrets out of `VITE_` variables: those values become public frontend code.

## Google sign-in

Create a Google OAuth client of type **Web application**. Add your frontend's exact origin under **Authorized JavaScript origins**. For local testing, use `http://localhost:5173` and open that URL after starting the app. Set `GOOGLE_CLIENT_ID` in `backend/.env` and the same value as `VITE_GOOGLE_CLIENT_ID` in `frontend/.env`. Set `CLIENT_URL` to the frontend origin on the backend, then restart the backend and rebuild the frontend. The OAuth client secret is unnecessary for this flow.

Google sign-in creates a racer account the first time. For an existing TypeRace account, open Settings while signed in and select **Link Google account**. Choose the Google account with the same email. Later Google sign-ins open that same TypeRace account with its race history and stats.

Set the OAuth branding privacy policy URL to your deployed frontend's `/privacy` page.

[Google Identity Services setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)

## Tournaments

From the Garage, signed-in racers can create or join a four-player bracket using its invite code. Each semifinal winner advances to the final. A match can be replayed if nobody posts an eligible finish. Brackets are hosted in memory and reset when the backend restarts. Race results use the same session storage as regular multiplayer races.

## Verify the project

| Command | Coverage |
| --- | --- |
| `npm run check` | ESLint, backend unit tests, production frontend build and integration tests |
| `npm run test:load` | Concurrent racers against an isolated backend and database |
| `npm run test:browser` | Playwright walkthrough against a running, seeded development app |

Browser checks use Chrome or Edge on Windows, or Chromium installed with `npx playwright install chromium`. `npm run check` starts its own isolated MongoDB process and does not touch local development data.

## Documentation

- [`docs/API.md`](docs/API.md) — REST routes and Socket.IO events
- [`docs/SYSTEM_DESIGN.md`](docs/SYSTEM_DESIGN.md) — architecture, room lifecycle and scoring
- [`frontend/README.md`](frontend/README.md) and [`backend/README.md`](backend/README.md) — workspace notes
- [`frontend/public/models/CREDITS.md`](frontend/public/models/CREDITS.md) and [`frontend/public/cinematics/CREDITS.md`](frontend/public/cinematics/CREDITS.md) — CC0 asset attribution
