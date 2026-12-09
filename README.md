# TypeRace | Multiplayer Typing Arena

TypeRace turns a shared typing passage into a live car race. Up to eight players can race in one room. The server verifies scores from keystrokes and saves signed-in players’ results for replay and comparison.

## Play online

| Service | Link |
| --- | --- |
| Game · Vercel | [Play TypeRace](https://p3-six-kohl.vercel.app/) |
| API · Render | [Health check](https://typerace-p3-api.onrender.com/api/v1/health) |
| Deployed source | [gaurikh09/p3](https://github.com/gaurikh09/p3) |
| API reference | [REST routes and Socket.IO events](docs/API.md) |

This repository contains the team’s source. The live Vercel and Render deployments build from the linked `p3` repository.

## Race modes

See the [player guide](GAME_RULES.md) for typing controls, race limits, reconnecting and leaderboard eligibility.

- **Quick race** joins a public room as a guest or a signed-in racer. Everyone types the same passage after a shared countdown.
- **Private room** lets a signed-in host create a room, share its six-character code and start the race.
- **Solo practice** offers sprints and 3- or 5-minute Endurance runs. Endurance takes drivers along a curved highway, over a river bridge and into downtown. Practice can use a recorded ghost when one is available.

The player’s car reacts to the first correct keystroke, picks up speed as typing gets faster and eases to a stop over about 2.5 seconds when typing pauses. Correct a mistake with Backspace to keep progressing. Passages include English quotes, code, Hinglish, and numbers and symbols.

## Results and moderation

**Sessions** shows saved practice and multiplayer runs for signed-in racers. Compare two runs by speed, accuracy and missed keys. The leaderboard requires 10 completed, unflagged multiplayer races. Admins can review flagged runs with keystroke replay and moderate submitted passages.

## Production hosting

| Layer | What it runs |
| --- | --- |
| Vercel | React and Vite frontend. The build outputs `frontend/dist` and serves client routes such as `/race/:code`. |
| Render | Express REST API and a single Socket.IO server. It manages matchmaking, countdowns, reconnects, live progress and scoring. |
| MongoDB Atlas | Singapore database for accounts, passages, results and replays. The Render database user can read and write the `typerace` database. |

The Vercel Production setting `VITE_API_URL` points to the public Render origin. Render stores `MONGO_URI` and `JWT_SECRET` as private environment variables and uses `CLIENT_URL` for the allowed frontend origin. The backend seeds the built-in passages at startup. The Render free service can take longer to respond after inactivity.

## Run locally

Use Node.js **22.13+** and npm **10+**. Clone the team repository and run the development launcher from the root:

~~~sh
git clone https://github.com/gaurikh09/Typerace_multiarena.git
cd Typerace_multiarena
npm ci
npm run dev
~~~

Open [localhost:5173](http://127.0.0.1:5173/). The development launcher starts Vite, the API on port 5000 and local MongoDB. It seeds an empty local database and stores data in `.data/mongo/`.

## Verify the project

| Command | Coverage |
| --- | --- |
| `npm run check` | Lint, backend unit tests, frontend production build and integration tests |
| `npm run test:load` | Concurrent racers against an isolated backend |
| `npm run test:browser` | Browser walkthrough against a running, seeded dev app |

A live two-player race was verified from separate browser sessions. Both players received the same passage over WebSockets, finished, and saw results saved under the same race ID. Live API checks covered auth, rooms, passages, race results, replay, profile stats and session comparison. Admin moderation was exercised in the local integration suite.
