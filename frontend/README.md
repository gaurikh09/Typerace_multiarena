# Frontend

React 19 and Vite, with React Router, Socket.io client, Recharts, and Lucide icons. The design uses local system fonts and CSS/SVG track artwork; it has no external image or font dependency.

Install from the project root with `npm ci`. Run `npm run dev --workspace frontend` with the backend available at `127.0.0.1:5000`, or run root `npm run dev` to launch everything. `npm run build --workspace frontend` creates `frontend/dist`.

`src/lib.jsx` owns the API helper, session context, socket connection, request state, and five-sample clock synchronization. Pages compose smaller track, typing, and results components. `src/hooks/useTyping.js` captures input locally, queues it immediately, and sends batches every 200 ms. Scores shown during a run come from socket progress; final scores come from server results.

Use `.env.example` for a separately hosted backend. Never put database credentials or signing secrets in a `VITE_` variable: those values become public frontend code.

See the root docs for ownership, contracts, browser checks, and setup.
