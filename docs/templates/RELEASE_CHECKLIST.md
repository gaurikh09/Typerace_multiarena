# Release Verification Checklist

Use this checklist before tagging a release or deploying updates to Vercel, Render, or Docker.

## 1. Automated Verification

- [ ] Clean install succeeds: `npm ci`
- [ ] Full check gate passes: `npm run check`
  - [ ] `npm run lint` (ESLint clean across backend, frontend, and scripts)
  - [ ] `npm test` (`scoring.test.js`, `rooms.test.js`, `sessions.test.js`)
  - [ ] `npm run build` (`frontend/dist` builds cleanly)
  - [ ] `npm run test:integration` (all REST, Socket.IO, and MongoDB assertions pass)
- [ ] Load benchmark verified (if realtime/scoring code changed): `npm run test:load` (`0` errors, `progressP95Ms < 150`)
- [ ] Browser walkthrough verified (if UI/3D/typing code changed): `npm run test:browser`

## 2. Configuration & Security Review

- [ ] `JWT_SECRET` is a strong random secret (`>= 32` characters, not a placeholder)
- [ ] `CLIENT_URL` matches the exact production frontend origin
- [ ] `VITE_API_URL` points to the public backend origin (no trailing slash, no `/api/v1`)
- [ ] `TRUST_PROXY=1` is set only if behind one trusted reverse proxy
- [ ] No secrets or database credentials exist in `frontend/` or `VITE_*` variables
- [ ] `NODE_ENV=production` is set so `seedPassages()` ensures built-in passages without creating demo accounts

## 3. Post-Deploy Smoke Checks

- [ ] `GET /api/v1/health` returns `200` with `{ "status": "ok", "database": "connected" }`
- [ ] `GET /api/v1/arena` returns live socket and room counts
- [ ] Client deep links (e.g., `/practice`, `/sessions`, `/race/ABC123`) resolve via SPA fallback
- [ ] Quick Race connects over Socket.IO, starts after countdown, and persists verified results
- [ ] Low graphics (`2.5D`) fallback renders cleanly if WebGL is disabled
