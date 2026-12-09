# Deployment Guide

TypeRace can be deployed either as a single combined container (backend serving `frontend/dist`) or as split services (Vercel frontend + Render backend + MongoDB Atlas).

## 1. Environment Variables

### Backend (`backend/.env` or host secrets)

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | HTTP and Socket.IO listen port |
| `MONGO_URI` | Yes | — | MongoDB connection string (`MONGODB_URI` is also accepted) |
| `JWT_SECRET` | Yes | — | Random string, at least 32 characters (must not start with `replace-with-`) |
| `CLIENT_URL` | Yes in prod | `http://127.0.0.1:5173` | Exact allowed frontend origin for CORS, CSP `connect-src`, and Socket.IO |
| `NODE_ENV` | Yes in prod | `development` | Enables `0.0.0.0` binding and automatic passage seeding on startup |
| `TRUST_PROXY` | Behind proxy | — | Set to `1` only when behind one trusted reverse proxy |
| `SPEED_CEILING_WPM` | No | `220` | Hard anti-cheat net WPM threshold |
| `DEMO_PASSWORD` | Seed only | — | Password used only by `npm run seed` for local demo accounts |

### Frontend (`frontend/.env` or build environment)

| Variable | Required | Notes |
| --- | --- | --- |
| `VITE_API_URL` | Split hosting only | Public backend origin without `/api/v1` or trailing slash. Leave empty when served from the same origin or via Vite dev proxy. |

> Never put `MONGO_URI`, `JWT_SECRET`, or private credentials in any `VITE_*` variable—Vite embeds those values into client JavaScript.

## 2. Docker & Docker Compose

The root `Dockerfile` builds `frontend/dist` in a builder stage and runs `backend/src/index.js` as the non-root `node` user in the runtime stage.

```sh
JWT_SECRET="your-random-32-plus-character-secret" docker compose up --build
```

- `compose.yaml` starts `mongo:8.0` with a persistent `typerace-data` volume and waits for its `mongosh` ping healthcheck before starting `app` on port `5000`.
- The backend automatically serves the static bundle from `frontend/dist` when that directory exists and falls back to `index.html` for client-side routes.
- Container health checks probe `GET /api/v1/health`, which returns `200` when MongoDB is connected and `503` otherwise.

## 3. Split Hosting (Vercel + Render + MongoDB Atlas)

### Frontend (Vercel)

`vercel.json` configures Vite builds (`npm run build`, output `frontend/dist`) and SPA fallback rewrites (`/(.*) -> /index.html`).

- Set `VITE_API_URL` in Vercel environment variables to your Render backend HTTPS origin before building.

### Backend (Render)

`render.yaml` defines the web service:

- **Build command**: `npm ci --omit=dev --ignore-scripts -w backend`
- **Start command**: `npm start`
- **Health check path**: `/api/v1/health`
- **Environment**: `NODE_ENV=production`, `TRUST_PROXY=1`, `CLIENT_URL` set to the Vercel origin, generated `JWT_SECRET`, and `MONGO_URI` pointing to MongoDB Atlas.

## 4. Database Seeding & Operational Notes

- **Built-in passages**: In `NODE_ENV=production`, `backend/src/index.js` calls `seedPassages()` on startup to upsert the built-in sprint passages across `quotes`, `code`, `hinglish`, and `numbers`. Endurance passages are upserted on demand by `enduranceText()`.
- **Demo accounts**: Demo users and sample races are **not** created automatically in production; they are only inserted when explicitly running `backend/scripts/seed.js`.
- **Single-process arena**: Active room state and countdown timers live in memory inside a single `Arena` instance (`backend/src/realtime/rooms.js`). Restarting the backend clears active rooms while preserving completed races, replays, flags, and user records in MongoDB.
- **Graceful shutdown**: `SIGINT` and `SIGTERM` close active room timers, Socket.IO, HTTP server, and the MongoDB connection cleanly.
