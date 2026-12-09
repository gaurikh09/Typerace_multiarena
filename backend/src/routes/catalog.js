import { Router } from 'express';
import { z } from 'zod';
import { Text } from '../models.js';
import {
  auth,
  racer,
  wrap,
  ok,
  ApiError,
  modes,
  privateDuration,
  textInput,
  page,
} from '../middleware.js';
export function catalogRoutes(arena) {
  const router = Router();
  router.post(
    '/rooms',
    auth,
    racer,
    wrap(async (req, res) => {
      const input = z
        .object({
          mode: modes.default('quotes'),
          maxPlayers: z.number().int().min(2).max(8).default(8),
          durationMinutes: privateDuration.optional(),
        })
        .parse(req.body);
      const room = await arena.create(req.user, input);
      ok(res, arena.snapshot(room), 201);
    }),
  );
  router.get(
    '/rooms/:code',
    auth,
    wrap(async (req, res) => {
      const room = await arena.get(req.params.code);
      if (!room || (room.tournament && !room.tournament.playerIds.includes(req.user.id)))
        throw new ApiError(404, 'NOT_FOUND', 'Room not found.');
      ok(res, arena.snapshot(room));
    }),
  );
  router.get(
    '/texts',
    auth,
    racer,
    wrap(async (req, res) => {
      const filter = { status: 'ACTIVE', enduranceMinutes: { $exists: false } };
      if (req.query.mode) filter.mode = modes.parse(req.query.mode);
      const texts = await Text.find(filter)
        .select('mode difficulty source')
        .sort({ createdAt: 1 })
        .lean();
      ok(res, page(texts, req.query));
    }),
  );
  router.post(
    '/texts',
    auth,
    racer,
    wrap(async (req, res) => {
      const input = textInput.parse(req.body);
      ok(res, await Text.create({ ...input, submittedBy: req.user.id, status: 'PENDING' }), 201);
    }),
  );
  return router;
}
