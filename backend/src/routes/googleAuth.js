import { randomBytes } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { config } from '../config.js';
import { ApiError, ok, tokenFor, wrap } from '../middleware.js';
import { GoogleChallenge, User } from '../models.js';
import { publicUser } from './shared.js';

const client = new OAuth2Client();
const input = z.strictObject({ credential: z.string().min(1).max(8192) });
const identity = z.object({
  sub: z.string().min(1).max(255),
  email: z
    .string()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  email_verified: z.literal(true),
  nonce: z.string().regex(/^[a-f0-9]{64}$/),
});

function requireGoogle() {
  if (!config.googleClientId)
    throw new ApiError(503, 'GOOGLE_DISABLED', 'Google sign-in is currently unavailable.');
}

export function googleAuth(router, limit) {
  router.post(
    '/auth/google/challenge',
    limit,
    wrap(async (_req, res) => {
      requireGoogle();
      const nonce = randomBytes(32).toString('hex');
      await GoogleChallenge.create({ _id: nonce, expiresAt: new Date(Date.now() + 600000) });
      res.set('Cache-Control', 'no-store');
      ok(res, { nonce });
    }),
  );

  router.post(
    '/auth/google',
    limit,
    wrap(async (req, res) => {
      requireGoogle();
      const { credential } = input.parse(req.body);
      let profile;
      try {
        const ticket = await client.verifyIdToken({
          idToken: credential,
          audience: config.googleClientId,
        });
        profile = identity.parse(ticket.getPayload());
      } catch {
        throw new ApiError(401, 'INVALID_GOOGLE_IDENTITY', 'Google could not verify this sign-in.');
      }
      const challenge = await GoogleChallenge.findOneAndDelete({
        _id: profile.nonce,
        expiresAt: { $gt: new Date() },
      });
      if (!challenge)
        throw new ApiError(
          401,
          'GOOGLE_CHALLENGE_EXPIRED',
          'Restart Google sign-in and try again.',
        );

      let user = await User.findOne({ googleSub: profile.sub });
      if (!user) {
        if (await User.exists({ email: profile.email }))
          throw new ApiError(
            409,
            'ACCOUNT_EXISTS',
            'This email already has an account. Sign in with your usual method.',
          );
        try {
          user = await User.create({
            username: 'racer_' + randomBytes(7).toString('hex'),
            email: profile.email,
            googleSub: profile.sub,
          });
        } catch (error) {
          if (error.code !== 11000) throw error;
          user = await User.findOne({ googleSub: profile.sub });
          if (!user) throw error;
        }
      }
      if (user.isBanned) throw new ApiError(403, 'BANNED', 'This account has been suspended.');
      res.set('Cache-Control', 'no-store');
      ok(res, { token: tokenFor(user), user: publicUser(user) });
    }),
  );
}
