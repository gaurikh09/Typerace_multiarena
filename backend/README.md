# Backend

Express and Socket.IO API for TypeRace. One HTTP server exposes `/api/v1` for REST and Socket.IO for live race traffic. MongoDB stores accounts, passages, races and replays; Zod validates requests, bcrypt hashes passwords and JWT carries sessions.

| Layer | Technology |
| --- | --- |
| HTTP | Express, Helmet, CORS and rate limiting |
| Realtime | Socket.IO rooms, countdowns, key batches and progress events |
| Data | MongoDB with Mongoose schemas and indexes |
| Validation | Zod request and event schemas |
| Auth | bcrypt password hashes and signed JWT sessions |

## Run locally

From the repository root:

~~~sh
npm ci
npm run dev
~~~

The root launcher starts the API on port 5000, the Vite client on port 5173 and a managed local MongoDB, then seeds an empty database. The first run downloads the MongoDB binary.

To run the backend alone, copy `.env.example` to `.env`, provide `MONGO_URI` and a strong `JWT_SECRET`, then run `npm run dev --workspace backend`. Run `npm run seed` explicitly if demo accounts and history are wanted.

## Configuration

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port, default `5000` |
| `MONGO_URI` | MongoDB connection string; `MONGODB_URI` is also accepted |
| `JWT_SECRET` | Private signing secret, at least 32 characters |
| `CLIENT_URL` | Exact frontend origin allowed by CORS and Socket.IO |
| `NODE_ENV` | Set to `production` on a hosted server |
| `TRUST_PROXY` | Set to `1` only behind one trusted reverse proxy |
| `SPEED_CEILING_WPM` | Optional scoring ceiling, default `220` |
| `DEMO_PASSWORD` | Password for the explicit local demo seed |

## Production environment

Set `NODE_ENV=production`, `CLIENT_URL` to the exact frontend origin, a private `JWT_SECRET` of at least 32 characters and `MONGO_URI` for the database. Set `TRUST_PROXY=1` when the service sits behind one trusted hosting proxy.

Production startup connects to MongoDB and seeds the built-in typing passages. Demo users and history are created only by the explicit seed command. Configure the host health check to call `/api/v1/health`, which returns `503` when MongoDB is disconnected.

## Backend layout

- `src/index.js`: configuration checks, database connection, HTTP and Socket.IO transport, security, shutdown.
- `src/routes.js` and `src/routes/`: auth, sessions, settings, rooms, texts, statistics, leaderboards and admin workflows.
- `src/realtime/rooms.js`: room state machine, matchmaking, synchronized starts, input batching and recovery, race finalization.
- `src/services/scoring.js`: pure error-stop reconstruction and weighted anti-cheat analysis.
- `src/services/sessions.js`: private history filters and comparison summaries.
- `src/models.js`: canonical persisted schemas and indexes.
- `src/middleware.js`: session and role checks, request schemas, paging, response and error shapes.

## Tests

| Command | Coverage |
| --- | --- |
| `npm test` | Pure scoring, recovery and session analytics tests |
| `npm run test:integration` | REST, Socket.IO and MongoDB flows against an isolated database |
| `npm run test:load` | Concurrent racers against an isolated backend |

Integration and load tests launch their own MongoDB instance and server, so they do not touch local development data.

## Documentation

See [`docs/API.md`](../docs/API.md) for REST routes and Socket.IO events and [`docs/SYSTEM_DESIGN.md`](../docs/SYSTEM_DESIGN.md) for architecture, scoring and persistence. The root [`README.md`](../README.md) covers full project setup and checks.
