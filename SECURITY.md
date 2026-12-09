# Security Policy

## Reporting a Vulnerability

If you discover a security issue in TypeRace, please report it privately to the project maintainers rather than opening a public issue. Include:

- A clear description of the affected endpoint, socket event, or component.
- Steps to reproduce or a minimal proof of concept.
- Potential impact and any suggested remediation.

Please avoid testing against public deployments or accessing other users' accounts or data.

## Implemented Security Controls

TypeRace enforces server-side validation, session checks, and transport protections across the stack:

- **Authentication & Passwords**:
  - Passwords are hashed with `bcryptjs` (cost factor 12) and bounded to 8–72 UTF-8 bytes (`backend/src/routes/shared.js`).
  - JWTs expire after `1d` for registered accounts and `2h` for guest sessions (`backend/src/middleware.js`).
  - Registered accounts carry a `tokenVersion`; logging out increments `tokenVersion` and disconnects active sockets (`backend/src/routes/auth.js`).
  - Suspended accounts (`isBanned: true`) are blocked from REST and Socket.IO access and disconnected immediately (`backend/src/routes/admin.js`).
- **Authorization**:
  - Guest accounts are restricted from private room creation, solo practice, text submission, settings persistence, and session archives (`racer` middleware).
  - Admin routes require `role === 'ADMIN'` (`admin` middleware).
  - Private session history and comparisons (`/users/me/sessions*`) enforce account ownership.
  - Replay access (`/races/:id/replay/:userId`) is restricted to the replay owner, admins, or saved `PersonalBest` runs.
- **Input & Query Safety**:
  - Request payloads and Socket.IO events are validated with `zod`.
  - JSON request bodies and Socket.IO payloads (`maxHttpBufferSize`) are capped at `32kb`.
  - Incoming request bodies containing `$`-prefixed keys or `.`-containing keys are rejected (`backend/src/index.js`) to prevent MongoDB operator injection.
- **Transport & Rate Limiting**:
  - `helmet` configures security headers including Content Security Policy (`'self'` and configured `CLIENT_URL`).
  - `cors` restricts browser origins to `CLIENT_URL`.
  - Rate limits protect `/auth/*` (40 requests / 15 min), `/races/*` & stats endpoints (120 requests / 15 min), socket event rates (40 events / sec), and `race:keys` batch rates (10 batches / sec, max 60 keys / batch).

## Operator Checklist

- Always provide a unique, random `JWT_SECRET` of at least 32 characters (do not use placeholder values from `.env.example`).
- Set `NODE_ENV=production` and exact `CLIENT_URL` in production environments.
- Only set `TRUST_PROXY=1` when deployed behind a single trusted reverse proxy.
- Keep `MONGO_URI` and `JWT_SECRET` strictly in backend environment variables; never prefix private credentials with `VITE_`.
