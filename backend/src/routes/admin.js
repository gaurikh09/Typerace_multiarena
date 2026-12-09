import { Router } from 'express';
import { z } from 'zod';
import { User, Text, Race, Keystroke, Flag, PersonalBest } from '../models.js';
import { auth, admin, wrap, ok, ApiError, textInput, page } from '../middleware.js';
import { publicUser } from './shared.js';
export function adminRoutes(arena) {
  const router = Router();
  router.use('/admin', auth, admin);
  router.get(
    '/admin/metrics',
    wrap(async (req, res) =>
      ok(res, {
        ...arena.metrics(),
        flags: await Flag.countDocuments({ status: 'OPEN' }),
        pendingTexts: await Text.countDocuments({ status: 'PENDING' }),
      }),
    ),
  );
  router.get(
    '/admin/texts',
    wrap(async (req, res) => {
      const filter = {};
      if (req.query.status)
        filter.status = z.enum(['PENDING', 'ACTIVE', 'DISABLED']).parse(req.query.status);
      const items = await Text.find(filter).sort({ createdAt: -1 }).lean();
      const search = String(req.query.search || '').toLowerCase();
      ok(
        res,
        page(
          items.filter((x) => x.body.toLowerCase().includes(search)),
          req.query,
        ),
      );
    }),
  );
  router.post(
    '/admin/texts',
    wrap(async (req, res) =>
      ok(
        res,
        await Text.create({
          ...textInput.parse(req.body),
          status: 'ACTIVE',
          submittedBy: req.user.id,
        }),
        201,
      ),
    ),
  );
  router.patch(
    '/admin/texts/:id',
    wrap(async (req, res) => {
      const input = textInput
        .partial()
        .extend({
          status: z.enum(['PENDING', 'ACTIVE', 'DISABLED']).optional(),
          difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
          source: z.string().trim().max(100).optional(),
        })
        .strict()
        .parse(req.body);
      const text = await Text.findByIdAndUpdate(req.params.id, input, {
        returnDocument: 'after',
        runValidators: true,
      });
      if (!text) throw new ApiError(404, 'NOT_FOUND', 'Text not found.');
      ok(res, text);
    }),
  );
  router.get(
    '/admin/flags',
    wrap(async (req, res) =>
      ok(res, page(await Flag.find().sort({ createdAt: -1 }).lean(), req.query)),
    ),
  );
  router.patch(
    '/admin/flags/:id',
    wrap(async (req, res) => {
      const { status } = z.object({ status: z.enum(['CONFIRMED', 'DISMISSED']) }).parse(req.body);
      const flag = await Flag.findById(req.params.id);
      if (!flag) throw new ApiError(404, 'NOT_FOUND', 'Flag not found.');
      flag.status = status;
      flag.reviewedBy = req.user.id;
      await flag.save();
      await Race.updateOne(
        { _id: flag.raceId, 'participants.userId': flag.userId },
        { $set: { 'participants.$.flagged': status === 'CONFIRMED' } },
      );
      if (status === 'DISMISSED') {
        const race = await Race.findById(flag.raceId);
        const p = race.participants.find((x) => x.userId === flag.userId);
        const best = await PersonalBest.findOne({ userId: flag.userId, textId: race.textId });
        if (!p.dnf && (!best || best.netWpm < p.netWpm)) {
          await PersonalBest.findOneAndUpdate(
            { userId: flag.userId, textId: race.textId },
            { netWpm: p.netWpm, raceId: race._id },
            { upsert: true },
          );
          await Keystroke.updateOne(
            { raceId: race._id, userId: flag.userId },
            { $unset: { expiresAt: 1 } },
          );
        }
      }
      ok(res, flag);
    }),
  );
  router.get(
    '/admin/users',
    wrap(async (req, res) => {
      const search = String(req.query.search || '').toLowerCase();
      ok(
        res,
        page(
          (await User.find().sort({ createdAt: -1 }).lean()).filter((u) =>
            u.username.toLowerCase().includes(search),
          ),
          req.query,
        ),
      );
    }),
  );
  router.patch(
    '/admin/users/:id',
    wrap(async (req, res) => {
      const { isBanned } = z.object({ isBanned: z.boolean() }).parse(req.body);
      if (req.params.id === req.user.id)
        throw new ApiError(400, 'SELF_BAN', 'You cannot suspend your own account.');
      const user = await User.findByIdAndUpdate(
        req.params.id,
        { isBanned },
        { returnDocument: 'after' },
      );
      if (!user) throw new ApiError(404, 'NOT_FOUND', 'User not found.');
      if (isBanned)
        for (const socket of arena.io.sockets.sockets.values())
          if (socket.data.user.id === req.params.id) socket.disconnect(true);
      ok(res, publicUser(user));
    }),
  );
  return router;
}
