import { Router } from 'express';
import { z } from 'zod';
import { auth, modes, ok, racer, wrap } from '../middleware.js';

const code = z.string().regex(/^[a-f0-9]{6}$/i, 'Enter a six-character tournament code.');

export function tournamentRoutes(arena) {
  const router = Router();
  router.use('/tournaments', auth, racer);
  router.post(
    '/tournaments',
    wrap(async (req, res) => {
      const { mode } = z.strictObject({ mode: modes.default('quotes') }).parse(req.body);
      ok(res, arena.tournaments.create(req.user, mode), 201);
    }),
  );
  router.get(
    '/tournaments/:code',
    wrap(async (req, res) =>
      ok(
        res,
        arena.tournaments.snapshot(arena.tournaments.get(code.parse(req.params.code)), req.user.id),
      ),
    ),
  );
  router.post(
    '/tournaments/:code/join',
    wrap(async (req, res) =>
      ok(res, arena.tournaments.join(arena.tournaments.get(code.parse(req.params.code)), req.user)),
    ),
  );
  router.post(
    '/tournaments/:code/matches/:match',
    wrap(async (req, res) =>
      ok(
        res,
        await arena.tournaments.enter(
          arena.tournaments.get(code.parse(req.params.code)),
          req.params.match,
          req.user,
        ),
      ),
    ),
  );
  return router;
}
