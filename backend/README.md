# Backend

Express, Socket.io, Mongoose, Zod, bcrypt, JWT, Helmet, CORS, and rate limits. Source is separate from the frontend and exposes `/api/v1` plus Socket.io on one HTTP server.

Install from the root with `npm ci`. For a standalone process, copy `.env.example` to `.env`, provide a real `MONGO_URI` and strong `JWT_SECRET`, and run `npm run dev --workspace backend` from the root. Run `npm run seed` explicitly if demo records are wanted. Root `npm run dev` can instead manage a local MongoDB automatically.

- `src/index.js`: configuration checks, database connection, transport, security, static frontend hosting, shutdown.
- `src/routes/`: auth/session/settings, rooms/texts, stats/replays/leaderboards, admin workflows.
- `src/realtime/rooms.js`: room state machine, matching, synchronized starts, batching/recovery, race finalization.
- `src/services/scoring.js`: pure error-stop reconstruction and weighted anti-cheat analysis.
- `src/models.js`: canonical persisted schemas and indexes.
- `src/middleware.js`: session/role checks, schemas, paging, response/error shapes.

`npm test` runs the pure scoring tests. `npm run test:integration` and `npm run test:load` launch independent databases and servers. No MongoDB write occurs per progress tick: completed race data is persisted once.

See `docs/API.md` and `docs/SYSTEM_DESIGN.md` in the root for contracts and rationale.

## Production environment

Set `NODE_ENV=production`, `CLIENT_URL` to the exact frontend origin, and a private `JWT_SECRET` of at least 32 characters. Use `MONGO_URI` for the database connection. The Atlas integration’s `MONGODB_URI` name is also accepted. Set `TRUST_PROXY=1` when the service sits behind one trusted hosting proxy.

Production startup connects to MongoDB and seeds the built-in typing passages. The explicit demo seed command adds demo users and history for local evaluation. Configure the host health check to call `/api/v1/health`, which returns `503` when MongoDB is disconnected.
