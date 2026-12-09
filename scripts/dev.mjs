import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const require = createRequire(new URL('../backend/package.json', import.meta.url));
const { MongoMemoryServer } = require('mongodb-memory-server');
const dotenv = require('dotenv');
const root = fileURLToPath(new URL('../', import.meta.url));
dotenv.config({ path: root + 'backend/.env' });
let mongo;
let uri = process.env.MONGO_URI;
if (!uri) {
  mkdirSync(root + '.data/mongo', { recursive: true });
  console.log('Starting local MongoDB (first run downloads the official MongoDB binary)…');
  mongo = await MongoMemoryServer.create({
    instance: { dbPath: root + '.data/mongo', storageEngine: 'wiredTiger', dbName: 'typerace' },
    binary: { downloadDir: root + 'node_modules/.cache/mongodb-memory-server' },
  });
  uri = mongo.getUri('typerace');
}
const env = {
  ...process.env,
  MONGO_URI: uri,
  JWT_SECRET: process.env.JWT_SECRET || randomBytes(48).toString('hex'),
  CLIENT_URL: process.env.CLIENT_URL || 'http://127.0.0.1:5173',
};
await new Promise((resolve, reject) => {
  const p = spawn(process.execPath, ['backend/scripts/seed.js', '--if-empty'], {
    cwd: root,
    env,
    stdio: 'inherit',
  });
  p.on('exit', (code) => (code === 0 ? resolve() : reject(new Error('Seed failed.'))));
});
const children = [
  spawn(process.execPath, ['--watch', 'backend/src/index.js'], {
    cwd: root,
    env,
    stdio: 'inherit',
  }),
  spawn(process.execPath, [root + 'node_modules/vite/bin/vite.js', '--host', '127.0.0.1'], {
    cwd: root + 'frontend',
    env,
    stdio: 'inherit',
  }),
];
console.log(
  '\nOpen http://127.0.0.1:5173 · demo password: ' + (env.DEMO_PASSWORD || 'DemoRace@123'),
);
let stopping = false;
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  children.forEach((p) => p.kill());
  if (mongo) await mongo.stop();
  process.exit(typeof code === 'number' ? code : 0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const p of children)
  p.on('exit', (code) => {
    if (!stopping) stop(code || 0);
  });
