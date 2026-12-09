import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { GuestRevocation, User } from '../models.js';
import { auth, racer, wrap, ok, tokenFor, ApiError } from '../middleware.js';
import { credentials, username, publicUser } from './shared.js';
import { googleAuth } from './googleAuth.js';
export function authRoutes(arena) {
  const router = Router();
  const authLimit = rateLimit({
    windowMs: 15 * 60000,
    limit: 40,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new ApiError(429, 'RATE_LIMIT', 'Too many attempts. Try again in a few minutes.')),
  });
  googleAuth(router, authLimit);
  router.post(
    '/auth/register',
    authLimit,
    wrap(async (req, res) => {
      const input = credentials.extend({ username }).parse(req.body);
      const user = await User.create({
        ...input,
        password: undefined,
        passwordHash: await bcrypt.hash(input.password, 12),
      });
      ok(res, { token: tokenFor(user), user: publicUser(user) }, 201);
    }),
  );
  router.post(
    '/auth/login',
    authLimit,
    wrap(async (req, res) => {
      const input = credentials.parse(req.body);
      const user = await User.findOne({ email: input.email }).select('+passwordHash');
      if (!user?.passwordHash || !(await bcrypt.compare(input.password, user.passwordHash)))
        throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
      if (user.isBanned) throw new ApiError(403, 'BANNED', 'This account has been suspended.');
      ok(res, { token: tokenFor(user), user: publicUser(user) });
    }),
  );
  router.post(
    '/auth/guest',
    authLimit,
    wrap(async (req, res) => {
      const input = z.object({ username: username.optional() }).parse(req.body);
      const user = {
        id: 'guest-' + randomUUID(),
        username: input.username || 'guest_' + randomUUID().slice(0, 5),
        role: 'GUEST',
      };
      ok(res, { token: tokenFor(user), user });
    }),
  );
  router.get(
    '/auth/me',
    auth,
    wrap(async (req, res) => {
      if (req.user.role === 'GUEST')
        return ok(res, { id: req.user.id, username: req.user.username, role: 'GUEST' });
      ok(res, publicUser(await User.findById(req.user.id)));
    }),
  );
  router.post(
    '/auth/logout',
    auth,
    wrap(async (req, res) => {
      if (req.user.role === 'GUEST') {
        await GuestRevocation.updateOne(
          { _id: req.user.id },
          { $setOnInsert: { expiresAt: new Date(req.user.exp * 1000) } },
          { upsert: true },
        );
      } else {
        await User.findByIdAndUpdate(req.user.id, { $inc: { tokenVersion: 1 } });
      }
      for (const socket of arena.io.sockets.sockets.values())
        if (socket.data.user.id === req.user.id) socket.disconnect(true);
      ok(res, { loggedOut: true });
    }),
  );
  router.patch(
    '/users/me/settings',
    auth,
    racer,
    wrap(async (req, res) => {
      const settings = z
        .object({
          theme: z.enum(['carbon', 'paper', 'midnight']),
          fontSize: z.number().min(18).max(32),
          sound: z.boolean(),
        })
        .parse(req.body);
      await User.findByIdAndUpdate(req.user.id, { settings });
      ok(res, settings);
    }),
  );
  return router;
}
