import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
export const root = fileURLToPath(new URL('../', import.meta.url));
const backend = createRequire(new URL('../backend/package.json', import.meta.url));
const frontend = createRequire(new URL('../frontend/package.json', import.meta.url));
const { MongoMemoryServer } = backend('mongodb-memory-server');
const { MongoClient, ObjectId } = backend('mongodb');
const jwt = backend('jsonwebtoken');
const { io } = frontend('socket.io-client');
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));
export function event(socket, name, timeout = 20000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(name, fn);
      reject(new Error('Timed out: ' + name));
    }, timeout);
    function fn(data) {
      clearTimeout(timer);
      resolve(data);
    }
    socket.once(name, fn);
  });
}
export function send(socket, name, payload = {}) {
  return new Promise((resolve, reject) =>
    socket.timeout(6000).emit(name, payload, (err, result) => {
      if (err || !result?.success)
        reject(err || new Error(result?.error?.message || name + ' failed'));
      else resolve(result.data);
    }),
  );
}
export async function harness({ production = false } = {}) {
  mkdirSync(root + 'node_modules/.cache/mongodb-memory-server', { recursive: true });
  const mongo = await MongoMemoryServer.create({
    binary: { downloadDir: root + 'node_modules/.cache/mongodb-memory-server' },
    instance: { dbName: 'typerace_test' },
  });
  const port = await new Promise((resolve) => {
    const s = createServer();
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
  const base = `http://127.0.0.1:${port}`,
    secret = randomBytes(48).toString('hex');
  let output = '';
  const child = spawn(process.execPath, ['backend/src/index.js'], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      MONGO_URI: mongo.getUri(),
      JWT_SECRET: secret,
      NODE_ENV: production ? 'production' : 'test',
      CLIENT_URL: base,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => (output += d));
  child.stderr.on('data', (d) => (output += d));
  const client = new MongoClient(mongo.getUri());
  const db = client.db();
  const sockets = [];
  async function close() {
    sockets.forEach((s) => s.disconnect());
    child.kill();
    await new Promise((resolve) => {
      child.once('exit', resolve);
      setTimeout(resolve, 3000).unref();
    });
    await client.close();
    await mongo.stop();
  }
  try {
    await client.connect();
    let ready = false;
    for (let i = 0; i < 100; i++) {
      try {
        const r = await fetch(base + '/api/v1/health');
        if (r.ok) {
          ready = true;
          break;
        }
      } catch {}
      await pause(100);
    }
    if (!ready) throw new Error('Backend did not start: ' + output);
  } catch (e) {
    await close();
    throw e;
  }
  async function api(path, { method = 'GET', token, body, status = 200 } = {}) {
    const response = await fetch(base + '/api/v1' + path, {
      method,
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json();
    if (response.status !== status)
      throw new Error(
        `${method} ${path}: expected ${status}, got ${response.status}: ${JSON.stringify(result)}`,
      );
    return result;
  }
  async function user(name, role = 'RACER') {
    const _id = new ObjectId();
    await db.collection('users').insertOne({
      _id,
      username: name,
      email: name + '@test.local',
      passwordHash: 'test-fixture-not-a-login-hash',
      role,
      isBanned: false,
      tokenVersion: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    return {
      id: String(_id),
      username: name,
      role,
      token: jwt.sign({ id: String(_id), username: name, role, v: 0 }, secret, { expiresIn: '1h' }),
    };
  }
  async function connect(token, expectedEvent = 'connect') {
    const s = io(base, { auth: { token }, transports: ['websocket'], reconnection: false });
    sockets.push(s);
    const result = await event(s, expectedEvent);
    return expectedEvent === 'connect' ? s : result;
  }
  async function text(
    body = 'Small steps make a steady rhythm. Keep your eyes on the next word and give every key a little care.',
  ) {
    const result = await db.collection('texts').insertOne({
      body,
      mode: 'quotes',
      difficulty: 'easy',
      source: 'Integration fixture',
      status: 'ACTIVE',
      createdAt: new Date(),
    });
    return { id: String(result.insertedId), body };
  }
  return { base, api, user, connect, text, db, close, secret, sockets };
}
export async function typeRun(socket, run, { step = 105, bot = false, onProgress } = {}) {
  const keys = [...run.text].map((k, i) => ({
    k,
    t: bot ? 50 + i * 30 : 300 + i * step + (i % 3) * 17,
  }));
  let seq = 0,
    index = 0;
  const timer = setInterval(() => {
    const age = Date.now() - run.startAt;
    const batch = [];
    while (index < keys.length && keys[index].t <= age && batch.length < 60)
      batch.push(keys[index++]);
    if (batch.length)
      send(socket, 'race:keys', { raceId: run.raceId, seq: seq++, keys: batch })
        .then(() => onProgress?.(batch))
        .catch((e) => {
          clearInterval(timer);
          console.error(e.message);
        });
    if (index === keys.length) clearInterval(timer);
  }, 200);
  try {
    return await event(socket, 'race:result', 60000);
  } finally {
    clearInterval(timer);
  }
}
