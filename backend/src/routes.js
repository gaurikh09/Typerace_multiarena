import { Router } from 'express';
import mongoose from 'mongoose';
import { wrap, ok, ApiError } from './middleware.js';
import { authRoutes } from './routes/auth.js';
import { catalogRoutes } from './routes/catalog.js';
import { statsRoutes } from './routes/stats.js';
import { adminRoutes } from './routes/admin.js';
import { sessionRoutes } from './routes/sessions.js';
import { tournamentRoutes } from './routes/tournaments.js';
export function routes(arena) {
  const router = Router();
  router.get(
    '/health',
    wrap(async (req, res) => {
      if (mongoose.connection.readyState !== 1)
        throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'Database is reconnecting.');
      ok(res, { status: 'ok', database: 'connected' });
    }),
  );
  router.get(
    '/arena',
    wrap(async (req, res) =>
      ok(res, {
        racersOnline: arena.io.engine.clientsCount,
        rooms: [...arena.rooms.values()].filter((r) => r.type === 'PUBLIC').length,
      }),
    ),
  );
  router.use(authRoutes(arena));
  router.use(catalogRoutes(arena));
  router.use(statsRoutes(arena));
  router.use(sessionRoutes());
  router.use(tournamentRoutes(arena));
  router.use(adminRoutes(arena));
  return router;
}
