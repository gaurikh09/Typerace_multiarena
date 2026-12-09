# Local Development & Seeding Reference

Reference for running TypeRace locally, managing the embedded MongoDB process, and understanding workspace scripts.

---

## 1. Root & Workspace Scripts (`package.json`)

| Script | Command | Purpose |
| --- | --- | --- |
| `npm run dev` | `node scripts/dev.mjs` | Starts managed local MongoDB (if `MONGO_URI` unset), seeds if empty, launches backend watch + Vite dev server |
| `npm run build` | `npm run build -w frontend` | Builds production static bundle into `frontend/dist` |
| `npm start` | `npm start -w backend` | Starts backend production server (`backend/src/index.js`) |
| `npm run seed` | `npm run seed -w backend` | Runs `backend/scripts/seed.js` explicitly |
| `npm test` | `node --test backend/test/*.test.js` | Runs backend unit tests |
| `npm run test:integration` | `node scripts/integration.mjs` | Runs REST, Socket.IO, and isolated MongoDB integration suite |
| `npm run test:load` | `node scripts/load.mjs` | Runs 50-racer, 7-room concurrency benchmark |
| `npm run test:browser` | `node scripts/browser.mjs` | Runs Playwright desktop & mobile end-to-end walkthrough |
| `npm run lint` | `eslint .` | Lints all `.js`, `.mjs`, and `.jsx` files |
| `npm run format` | `prettier --write .` | Formats repository files per `.prettierrc.json` |
| `npm run check` | `node scripts/check.mjs` | Runs `lint`, `test`, `build`, and `test:integration` in sequence |

---

## 2. How `npm run dev` (`scripts/dev.mjs`) Works

1. Reads `backend/.env` if present (not required for local development).
2. If `MONGO_URI` is not set:
   - Creates `.data/mongo` (git-ignored).
   - Launches `MongoMemoryServer` with `storageEngine: 'wiredTiger'` and `dbName: 'typerace'`, caching the MongoDB binary under `node_modules/.cache/mongodb-memory-server`.
3. Generates an ephemeral random `JWT_SECRET` (48 random bytes as hex) if `JWT_SECRET` is not already defined in the environment.
4. Sets `CLIENT_URL` to `http://127.0.0.1:5173` if unset.
5. Runs `backend/scripts/seed.js --if-empty` so an empty database is populated automatically while existing local data is preserved.
6. Spawns:
   - `node --watch backend/src/index.js` (API & Socket.IO on `127.0.0.1:5000`)
   - Vite dev server (`127.0.0.1:5173`) with `/api` and `/socket.io` proxied to `127.0.0.1:5000`.
7. Handles `SIGINT` / `SIGTERM` and child exits to cleanly stop Vite, the backend, and the local MongoDB process.

---

## 3. Standalone Backend Mode

To run the backend against an external MongoDB instance instead of the managed local database:

1. Copy `backend/.env.example` to `backend/.env`.
2. Configure `MONGO_URI` and a random `JWT_SECRET` (`>= 32` characters).
3. Run the backend and frontend workspaces separately:

```sh
npm run dev -w backend
npm run dev -w frontend
```

4. Optionally populate sample passages, demo accounts, and history:

```sh
npm run seed
```

---

## 4. What `backend/scripts/seed.js` Creates

- **With `--if-empty`**: Exits immediately without changes if any `User` document already exists.
- **Built-in Passages (`seedPassages()`)**: Upserts 16 sprint passages in each of the four modes (`quotes`, `code`, `hinglish`, `numbers`) with rotating `easy`, `medium`, and `hard` difficulties.
- **Local Demo Users & Races** (development only):
  - Creates 8 demo `RACER` accounts and 1 `ADMIN` account using `process.env.DEMO_PASSWORD` (or the local seed fallback) if not already present.
  - Inserts 160 unflagged demo races (`roomId: 'DEMO'`) with matching `Keystroke` and `PersonalBest` records across recent days, plus 2 flagged runs and `Flag` records so leaderboard qualification, charts, weak-keys heatmaps, and `/admin` replay review work immediately in local development.
- **Production Note**: Production startup (`NODE_ENV=production`) runs `seedPassages()` only; demo accounts and sample races are never created automatically in production.
