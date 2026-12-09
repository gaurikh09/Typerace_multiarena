import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { config, validateConfig } from './config.js';
import { routes } from './routes.js';
import { Arena } from './realtime/rooms.js';
import { ApiError, errorHandler } from './middleware.js';
import { seedPassages } from './services/seedPassages.js';
validateConfig();
await mongoose.connect(config.mongo, { serverSelectionTimeoutMS: 10000 });
if (config.production) await seedPassages();
const app = express();
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
const http = createServer(app);
const io = new Server(http, { cors: { origin: config.origin }, maxHttpBufferSize: 32000 });
const arena = new Arena(io);
arena.connect();
app.use(
  helmet({
    crossOriginOpenerPolicy: {
      policy: config.googleClientId ? 'same-origin-allow-popups' : 'same-origin',
    },
    contentSecurityPolicy: {
      directives: {
        'connect-src': [
          "'self'",
          config.origin,
          ...(config.googleClientId ? ['https://accounts.google.com/gsi/'] : []),
        ],
        'script-src': [
          "'self'",
          ...(config.googleClientId ? ['https://accounts.google.com/gsi/client'] : []),
        ],
        'style-src': [
          "'self'",
          "'unsafe-inline'",
          ...(config.googleClientId ? ['https://accounts.google.com/gsi/style'] : []),
        ],
        'frame-src': config.googleClientId ? ['https://accounts.google.com/gsi/'] : ["'none'"],
        'img-src': ["'self'", 'data:'],
      },
    },
  }),
);
app.use(cors({ origin: config.origin }));
app.use(express.json({ limit: '32kb' }));
// Object operators and dotted paths are never accepted from untrusted input.
app.use((req, res, next) => {
  const unsafe = (o) =>
    o &&
    typeof o === 'object' &&
    Object.entries(o).some(([k, v]) => k.startsWith('$') || k.includes('.') || unsafe(v));
  if (unsafe(req.body))
    return next(new ApiError(400, 'INVALID_INPUT', 'Object operators are not allowed.'));
  next();
});
app.use('/api/v1', routes(arena));
app.use('/api', (req, res, next) => next(new ApiError(404, 'NOT_FOUND', 'Endpoint not found.')));
const dist = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(dist + '/index.html'));
}
app.use((req, res, next) => next(new ApiError(404, 'NOT_FOUND', 'Not found.')));
app.use(errorHandler);
http.listen(config.port, config.production ? '0.0.0.0' : '127.0.0.1', () =>
  console.log(`TypeRace API listening on http://127.0.0.1:${config.port}`),
);
async function shutdown() {
  arena.close();
  io.close();
  http.close();
  await mongoose.disconnect();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
