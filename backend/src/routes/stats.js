import { Router } from 'express';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import { User, Race, Keystroke, PersonalBest } from '../models.js';
import { auth, racer, wrap, ok, ApiError, modes, page } from '../middleware.js';
import { publicUser, finishedFilter } from './shared.js';
export function statsRoutes() {
  const router = Router();
  const statsLimit = rateLimit({
    windowMs: 15 * 60000,
    limit: 120,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  });
  router.get(
    '/races/:id',
    statsLimit,
    wrap(async (req, res) => {
      const race = await Race.findOne({ _id: req.params.id, ...finishedFilter })
        .select('-participants.keyStats')
        .lean();
      if (!race) throw new ApiError(404, 'NOT_FOUND', 'Race not found.');
      ok(res, race);
    }),
  );
  router.get(
    '/races/:id/replay/:userId',
    statsLimit,
    auth,
    racer,
    wrap(async (req, res) => {
      const best = await PersonalBest.exists({ raceId: req.params.id, userId: req.params.userId });
      if (req.user.role !== 'ADMIN' && req.user.id !== req.params.userId && !best)
        throw new ApiError(403, 'FORBIDDEN', 'Only personal and best-run replays are available.');
      const replay = await Keystroke.findOne({
        raceId: req.params.id,
        userId: req.params.userId,
      }).lean();
      if (!replay) throw new ApiError(404, 'NOT_FOUND', 'Replay has expired or is not available.');
      const race = await Race.findById(req.params.id).populate('textId');
      ok(res, { keys: replay.keys, text: race.textId?.body || '', checksum: replay.checksum });
    }),
  );
  router.get(
    '/users/me/weak-keys',
    statsLimit,
    auth,
    racer,
    wrap(async (req, res) => {
      const races = await Race.find({
        ...finishedFilter,
        'participants.userId': req.user.id,
      }).lean();
      const keys = {};
      for (const race of races)
        for (const p of race.participants)
          if (p.userId === req.user.id && !p.flagged)
            for (const [k, v] of Object.entries(p.keyStats || {})) {
              keys[k] ??= { presses: 0, errors: 0 };
              keys[k].presses += v.presses;
              keys[k].errors += v.errors;
            }
      ok(res, keys);
    }),
  );
  router.get(
    '/users/:username/stats',
    statsLimit,
    wrap(async (req, res) => {
      const user = await User.findOne({ username: req.params.username });
      if (!user) throw new ApiError(404, 'NOT_FOUND', 'Racer not found.');
      const races = await Race.find({ ...finishedFilter, 'participants.userId': String(user._id) })
        .sort({ startAt: -1 })
        .lean();
      const history = races.map((r) => ({
        ...r.participants.find((p) => p.userId === String(user._id)),
        raceId: r._id,
        mode: r.mode,
        date: r.startAt,
        practice: r.practice,
      }));
      const valid = history.filter((p) => !p.flagged && !p.dnf);
      const average = (field) =>
        valid.length
          ? Math.round((valid.reduce((s, p) => s + p[field], 0) / valid.length) * 10) / 10
          : 0;
      ok(res, {
        user: publicUser(user),
        stats: {
          races: history.length,
          avgWpm: average('netWpm'),
          bestWpm: Math.max(0, ...valid.map((p) => p.netWpm)),
          avgAcc: average('acc'),
          wins: valid.filter((p) => p.place === 1 && !p.practice).length,
        },
        trend: valid
          .slice(0, 30)
          .reverse()
          .map((p) => ({ date: p.date, wpm: p.netWpm, accuracy: p.acc })),
        history: page(history, req.query),
      });
    }),
  );
  router.get(
    '/leaderboard',
    statsLimit,
    wrap(async (req, res) => {
      const period = z
        .enum(['daily', 'weekly', 'all-time'])
        .default('daily')
        .parse(req.query.period);
      const mode = req.query.mode ? modes.parse(req.query.mode) : null;
      const since =
        period === 'daily'
          ? new Date(new Date().setUTCHours(0, 0, 0, 0))
          : period === 'weekly'
            ? new Date(Date.now() - 7 * 86400000)
            : new Date(0);
      const races = await Race.find({ ...finishedFilter, practice: { $ne: true } }).lean();
      const counts = new Map();
      const best = new Map();
      for (const race of races)
        for (const p of race.participants) {
          if (p.guest || p.flagged || p.dnf) continue;
          counts.set(p.userId, (counts.get(p.userId) || 0) + 1);
          if (new Date(race.startAt) < since || (mode && race.mode !== mode)) continue;
          if (!best.has(p.userId) || best.get(p.userId).netWpm < p.netWpm)
            best.set(p.userId, {
              userId: p.userId,
              username: p.username,
              netWpm: p.netWpm,
              acc: p.acc,
              mode: race.mode,
              raceId: race._id,
            });
        }
      const banned = new Set(
        (await User.find({ isBanned: true }).select('_id')).map((u) => String(u._id)),
      );
      const items = [...best.values()]
        .filter((p) => (counts.get(p.userId) || 0) >= 10 && !banned.has(p.userId))
        .sort((a, b) => b.netWpm - a.netWpm || b.acc - a.acc)
        .map((p, i) => ({ ...p, rank: i + 1, races: counts.get(p.userId) }));
      ok(res, {
        ...page(items, req.query),
        qualification: '10 completed, unflagged multiplayer races; daily resets at 00:00 UTC.',
      });
    }),
  );
  return router;
}
