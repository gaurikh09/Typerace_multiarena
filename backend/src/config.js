import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
export const config = {
  port: Number(process.env.PORT || 5000),
  mongo: process.env.MONGO_URI || process.env.MONGODB_URI,
  secret: process.env.JWT_SECRET,
  origin: process.env.CLIENT_URL || 'http://127.0.0.1:5173',
  googleClientId: process.env.GOOGLE_CLIENT_ID?.trim(),
  production: process.env.NODE_ENV === 'production',
  ceiling: Number(process.env.SPEED_CEILING_WPM || 220),
};
export function validateConfig() {
  if (!config.mongo)
    throw new Error('MONGO_URI is required. Use npm run dev for a managed local database.');
  if (!config.secret || config.secret.length < 32 || config.secret.startsWith('replace-with-'))
    throw new Error('JWT_SECRET must be a new random value with at least 32 characters.');
}
