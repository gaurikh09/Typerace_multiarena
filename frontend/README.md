# Frontend

React 19 and Vite, with React Router, Socket.io client, Recharts, and Lucide icons. The race uses React Three Fiber and bundled 3D assets. A lighter 2.5D track is available on Low graphics and when WebGL is unavailable.

Install from the project root with `npm ci`. Run `npm run dev --workspace frontend` with the backend available at `127.0.0.1:5000`, or run root `npm run dev` to launch everything. `npm run build --workspace frontend` creates `frontend/dist`.

`src/lib.jsx` owns the API helper, session context, socket connection, request state, and five-sample clock synchronization. Pages compose smaller track, typing, and results components. `src/hooks/useTyping.js` captures input locally, queues it immediately, and sends batches every 200 ms. Scores shown during a run come from socket progress; final scores come from server results.

Use `.env.example` for a separately hosted backend. Never put database credentials or signing secrets in a `VITE_` variable: those values become public frontend code.

See `docs/API.md` and the root README for contracts, checks and setup.

## Deploy the frontend

Set the public `VITE_API_URL` to the backend’s HTTPS origin, without `/api/v1` or a trailing slash. Both REST requests and the Socket.IO client use this origin. Change it before building, then redeploy so Vite embeds the new value.

Build with `npm run build` from the repository root. Serve `frontend/dist` and route browser deep links such as `/race/:code` to `index.html`. The root `vercel.json` configures both for Vercel.
