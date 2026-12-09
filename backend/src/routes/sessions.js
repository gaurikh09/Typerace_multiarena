import { Router } from 'express';
import { z } from 'zod';
import { Race } from '../models.js';
import { auth, racer, wrap, ok, ApiError } from '../middleware.js';
import { finishedFilter } from './shared.js';
import { sessionAnalytics } from '../services/sessions.js';

function session(race, userId, detail = false) {
  const p = race.participants.find((participant) => participant.userId === userId);
  const run = {
    raceId: String(race._id),
    textId: String(race.textId?._id || race.textId),
    date: race.startAt,
    endedAt: race.endedAt,
    mode: race.mode,
    practice: !!race.practice,
    place: p.place,
    netWpm: p.netWpm,
    grossWpm: p.grossWpm,
    acc: p.acc,
    timeMs: p.timeMs,
    dnf: !!p.dnf,
    flagged: !!p.flagged,
    reasons: p.reasons || [],
  };
  if (detail) {
    run.wpmSeries = p.wpmSeries || [];
    run.keyStats = p.keyStats || {};
    run.text = race.textId?.body || '';
  }
  return run;
}
export function sessionRoutes() {
  const router = Router();
  router.get(
    '/users/me/sessions',
    auth,
    racer,
    wrap(async (req, res) => {
      const query = z
        .object({
          mode: z.enum(['all', 'quotes', 'code', 'hinglish', 'numbers']).default('all'),
          type: z.enum(['all', 'practice', 'multiplayer']).default('all'),
          period: z.enum(['7d', '30d', 'all']).default('all'),
          page: z.coerce.number().int().min(1).default(1),
          limit: z.coerce.number().int().min(1).max(100).default(15),
        })
        .parse(req.query);
      const filter = { ...finishedFilter, 'participants.userId': req.user.id };
      if (query.mode !== 'all') filter.mode = query.mode;
      if (query.type !== 'all') filter.practice = query.type === 'practice' ? true : { $ne: true };
      if (query.period !== 'all')
        filter.startAt = {
          $gte: new Date(Date.now() - (query.period === '7d' ? 7 : 30) * 86400000),
        };
      const races = await Race.find(filter)
        .select('-participants.keyStats -participants.wpmSeries')
        .sort({ startAt: -1, _id: -1 })
        .lean();
      const runs = races.map((race) => session(race, req.user.id));
      ok(res, {
        ...sessionAnalytics(runs),
        history: {
          items: runs.slice((query.page - 1) * query.limit, query.page * query.limit),
          page: query.page,
          limit: query.limit,
          total: runs.length,
          totalPages: Math.ceil(runs.length / query.limit),
        },
      });
    }),
  );
  router.get(
    '/users/me/sessions/compare',
    auth,
    racer,
    wrap(async (req, res) => {
      const ids = z
        .string()
        .transform((s) => s.split(','))
        .pipe(
          z
            .array(z.string().regex(/^[a-f\d]{24}$/i))
            .min(1)
            .max(2),
        )
        .parse(req.query.ids);
      const unique = [...new Set(ids.map((id) => id.toLowerCase()))];
      const races = await Race.find({
        ...finishedFilter,
        _id: { $in: unique },
        'participants.userId': req.user.id,
      })
        .populate('textId', 'body')
        .lean();
      if (races.length !== unique.length)
        throw new ApiError(404, 'NOT_FOUND', 'One of these sessions is not in your saved history.');
      ok(res, {
        items: unique.map((id) =>
          session(
            races.find((race) => String(race._id) === id),
            req.user.id,
            true,
          ),
        ),
      });
    }),
  );
  return router;
}
