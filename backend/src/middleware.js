import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from './config.js';
import { GuestRevocation, User } from './models.js';
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
export const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
export function tokenFor(user) {
  return jwt.sign(
    {
      id: String(user._id || user.id),
      username: user.username,
      role: user.role,
      v: user.tokenVersion || 0,
    },
    config.secret,
    { expiresIn: user.role === 'GUEST' ? '2h' : '1d' },
  );
}
export async function verifyToken(token) {
  let claims;
  try {
    claims = jwt.verify(token, config.secret);
  } catch {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.');
  }
  if (claims.role === 'GUEST') {
    if (await GuestRevocation.exists({ _id: claims.id }))
      throw new ApiError(401, 'UNAUTHENTICATED', 'This guest session has ended.');
    return claims;
  }
  const user = await User.findById(claims.id);
  if (!user || user.isBanned || user.tokenVersion !== claims.v)
    throw new ApiError(401, 'UNAUTHENTICATED', 'This session is no longer available.');
  return { ...claims, role: user.role, username: user.username };
}
export const auth = wrap(async (req, res, next) => {
  req.user = await verifyToken(req.headers.authorization?.replace(/^Bearer /, ''));
  next();
});
export const racer = (req, res, next) =>
  req.user.role === 'GUEST'
    ? next(new ApiError(403, 'FORBIDDEN', 'Create an account to use this feature.'))
    : next();
export const admin = (req, res, next) =>
  req.user.role !== 'ADMIN'
    ? next(new ApiError(403, 'FORBIDDEN', 'Administrator access required.'))
    : next();
export const modes = z.enum(['quotes', 'code', 'hinglish', 'numbers']);
export const privateDuration = z.union([z.literal(2), z.literal(5), z.literal(7)]).nullable();
export const textInput = z.object({
  body: z
    .string()
    .trim()
    .min(80)
    .max(400)
    .regex(/^[\x20-\x7E\n]+$/, 'Use standard keyboard characters only.')
    .transform((s) => s.normalize('NFC')),
  mode: modes,
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  source: z.string().trim().max(100).default('Community submission'),
});
export function page(items, query) {
  const p = Math.max(1, Math.floor(Number(query.page) || 1)),
    limit = Math.min(100, Math.max(1, Math.floor(Number(query.limit) || 20)));
  if (query.search) {
    const search = String(query.search).toLowerCase();
    items = items.filter((item) =>
      ['username', 'body', 'mode', 'source'].some((key) =>
        String(item[key] || '')
          .toLowerCase()
          .includes(search),
      ),
    );
  }
  if (query.sort) {
    const sort = String(query.sort),
      descending = sort.startsWith('-'),
      key = sort.replace(/^-/, '');
    if (['createdAt', 'username', 'netWpm', 'mode', 'status'].includes(key))
      items = [...items].sort((a, b) => {
        const x = a[key],
          y = b[key];
        return (
          (typeof x === 'string' ? x.localeCompare(String(y)) : x > y ? 1 : x < y ? -1 : 0) *
          (descending ? -1 : 1)
        );
      });
  }
  return {
    items: items.slice((p - 1) * limit, p * limit),
    page: p,
    limit,
    total: items.length,
    totalPages: Math.ceil(items.length / limit),
  };
}
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof z.ZodError)
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: err.issues[0]?.message || 'Invalid request',
        details: err.issues.map((x) => ({ field: x.path.join('.'), message: x.message })),
      },
    });
  if (err.code === 11000)
    return res.status(409).json({
      success: false,
      error: { code: 'CONFLICT', message: 'That username or email is already in use.' },
    });
  if (err.name === 'CastError') err = new ApiError(404, 'NOT_FOUND', 'Record not found.');
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({
    success: false,
    error: {
      code: err.code || 'SERVER_ERROR',
      message: err.status ? err.message : 'Something went wrong. Please try again.',
    },
  });
}
