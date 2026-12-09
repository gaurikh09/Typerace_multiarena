import { z } from 'zod';
export const credentials = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z
    .string()
    .min(8)
    .max(72)
    .refine((s) => Buffer.byteLength(s, 'utf8') <= 72, 'Password must fit within 72 UTF-8 bytes.'),
});
export const username = z
  .string()
  .trim()
  .min(3)
  .max(20)
  .regex(/^[a-zA-Z0-9_]+$/, 'Use letters, numbers, and underscores.');
export const publicUser = (u) => ({
  id: String(u._id),
  username: u.username,
  role: u.role,
  googleLinked: Boolean(u.googleSub),
  settings: u.settings,
});
export const finishedFilter = { endedAt: { $ne: null } };
