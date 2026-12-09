import { randomBytes, createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Text, Race, Keystroke, PersonalBest, Flag, PrivateRoom } from '../models.js';
import { verifyToken, ApiError, modes, privateDuration } from '../middleware.js';
import { reconstruct, analyse } from '../services/scoring.js';
import { config } from '../config.js';
import { enduranceText, timedRoomText } from '../services/endurance.js';
import { Tournaments } from './tournaments.js';
const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid record ID.');
const batch = z.strictObject({
  raceId: objectId,
  seq: z.number().int().min(0),
  keys: z
    .array(
      z.strictObject({
        k: z
          .string()
          .refine((k) => (k.length === 1 && /^[\x20-\x7e\n]$/.test(k)) || k === 'Backspace'),
        t: z.number().min(0).max(600000),
      }),
    )
    .min(1)
    .max(60),
});
const empty = z.strictObject({});

function liveWpm(room, player, now) {
  if (player.final) return player.final.netWpm;
  if (!player.result) return 0;
  const minutes = Math.max(1, player.lastT || 0, now - room.startAt - 250) / 60000;
  const words = player.result.typedChars / 5 - player.result.uncorrectedErrors;
  return Math.round(Math.max(0, words / minutes) * 10) / 10;
}
function durationMs(room) {
  const minutes = room.durationMinutes || room.enduranceMinutes;
  return minutes ? minutes * 60000 : undefined;
}

export class Arena {
  constructor(io) {
    this.io = io;
    this.rooms = new Map();
    this.latencies = [];
    this.tournaments = new Tournaments(this);
    this.tick = setInterval(() => this.broadcast(), 100);
  }
  close() {
    clearInterval(this.tick);
    for (const r of this.rooms.values()) {
      clearTimeout(r.timer);
      clearTimeout(r.deadline);
      clearTimeout(r.safety);
      for (const p of r.players.values()) {
        clearTimeout(p.disconnectTimer);
        clearTimeout(p.gapTimer);
      }
    }
  }
  snapshot(r) {
    return {
      code: r.code,
      type: r.type,
      hostId: r.hostId,
      mode: r.mode,
      maxPlayers: r.maxPlayers,
      enduranceMinutes: r.enduranceMinutes,
      durationMinutes: r.durationMinutes,
      tournamentCode: r.tournament?.code,
      status: r.status,
      startAt: r.startAt,
      raceId: r.raceId,
      textLength: r.status === 'RUNNING' ? r.text?.body.length : undefined,
      resetAt: r.resetAt,
      players: [...r.players.values()].map((p) => ({
        userId: p.id,
        username: p.username,
        guest: p.guest,
        connected: p.connected,
        pos: p.result?.pos || 0,
        wpm: liveWpm(r, p, Date.now()),
        done: !!p.final,
        place: p.final?.place,
        dnf: p.final?.dnf,
      })),
    };
  }
  state(r) {
    this.io.to(r.code).emit('room:state', this.snapshot(r));
  }
  async create(user, { mode = 'quotes', maxPlayers = 8, type = 'PRIVATE', durationMinutes } = {}) {
    const code = randomBytes(5).toString('hex').slice(0, 6).toUpperCase();
    const r = {
      code,
      type,
      hostId: user.id,
      mode,
      maxPlayers,
      durationMinutes,
      status: 'WAITING',
      players: new Map(),
      createdAt: Date.now(),
    };
    this.rooms.set(code, r);
    if (type === 'PRIVATE')
      await PrivateRoom.create({ code, hostId: user.id, mode, maxPlayers, durationMinutes });
    return r;
  }
  async get(code) {
    code = code.toUpperCase();
    let r = this.rooms.get(code);
    if (!r) {
      const saved = await PrivateRoom.findOne({ code });
      if (saved) {
        r = {
          code,
          type: 'PRIVATE',
          hostId: saved.hostId,
          mode: saved.mode,
          maxPlayers: saved.maxPlayers,
          durationMinutes: saved.durationMinutes,
          status: 'WAITING',
          players: new Map(),
          createdAt: Date.now(),
        };
        this.rooms.set(code, r);
      }
    }
    return r;
  }
  async join(socket, r) {
    const user = socket.data.user;
    if (r.tournament && !r.tournament.playerIds.includes(user.id))
      throw new ApiError(403, 'FORBIDDEN', 'This tournament match is invite-only.');
    const old = r.players.get(user.id);
    if (old?.socketId !== socket.id && old?.connected)
      throw new ApiError(409, 'ALREADY_JOINED', 'This account is already connected to this room.');
    if (!old && r.status !== 'WAITING')
      throw new ApiError(409, 'RACE_IN_PROGRESS', 'This race has started. Try another room.');
    if (!old && r.players.size >= r.maxPlayers)
      throw new ApiError(409, 'ROOM_FULL', 'This room is full.');
    if (socket.data.room && socket.data.room !== r.code) this.leave(socket);
    if (old) {
      clearTimeout(old.disconnectTimer);
      old.connected = true;
      old.socketId = socket.id;
    } else
      r.players.set(user.id, {
        id: user.id,
        username: user.username,
        guest: user.role === 'GUEST',
        socketId: socket.id,
        connected: true,
        joinedAt: Date.now(),
        keys: [],
        pending: new Map(),
        nextSeq: 0,
        signals: {},
        batches: [],
      });
    if (!r.players.has(r.hostId))
      r.hostId = [...r.players.values()].find((p) => !p.guest)?.id || user.id;
    socket.data.room = r.code;
    await socket.join(r.code);
    this.state(r);
    if (r.status === 'RUNNING') {
      socket.emit('race:start', {
        raceId: r.raceId,
        text: r.text.body,
        textId: String(r.text._id),
        startAt: r.startAt,
        durationMs: durationMs(r),
        restoredKeys: old?.keys || [],
        nextSeq: old?.nextSeq || 0,
        ghost: r.ghost,
      });
      if (old?.final) socket.emit('race:result', old.final);
    }
    if (r.status === 'FINISHED')
      socket.emit('race:results', { raceId: r.raceId, results: r.results, resetAt: r.resetAt });
    if (r.status === 'WAITING' && r.type === 'PUBLIC') {
      if (!r.timer)
        r.timer = setTimeout(() => {
          r.timer = null;
          this.start(r).catch((e) => this.roomError(r, e));
        }, 10000);
      if (r.players.size === r.maxPlayers) this.start(r).catch((e) => this.roomError(r, e));
    }
    return this.snapshot(r);
  }
  roomError(r, e) {
    console.error(e);
    this.io.to(r.code).emit('arena:error', { message: 'The race could not start. Please rejoin.' });
  }
  async start(r, { textId, ghost = 'none' } = {}) {
    if (r.status !== 'WAITING' || !r.players.size) return;
    r.status = 'PREPARING';
    clearTimeout(r.timer);
    r.timer = null;
    try {
      if (r.enduranceMinutes) {
        const { _id, ...entry } = enduranceText(r.enduranceMinutes);
        r.text = await Text.findOneAndUpdate(
          { _id },
          { $setOnInsert: entry },
          {
            upsert: true,
            returnDocument: 'after',
          },
        ).lean();
        if (r.text.status !== 'ACTIVE')
          throw new ApiError(400, 'NO_TEXTS', 'This endurance passage is currently unavailable.');
      } else {
        const choices = await Text.find({
          status: 'ACTIVE',
          mode: r.mode,
          enduranceMinutes: { $exists: false },
          ...(textId ? { _id: textId } : {}),
        }).lean();
        if (!choices.length)
          throw new ApiError(400, 'NO_TEXTS', 'No approved texts available in this mode.');
        if (r.durationMinutes) {
          const { _id, ...entry } = timedRoomText(r.durationMinutes, r.mode, choices);
          r.text = await Text.findOneAndUpdate(
            { _id },
            { $setOnInsert: entry },
            { upsert: true, returnDocument: 'after' },
          ).lean();
        } else {
          r.text = choices[Math.floor(Math.random() * choices.length)];
        }
      }
      r.ghost = null;
      if (ghost !== 'none' || (r.type === 'PUBLIC' && r.players.size === 1)) {
        const filter = {
          textId: r.text._id,
          ...(ghost === 'personal' ? { userId: r.hostId } : {}),
        };
        const best = await PersonalBest.findOne(filter).sort({ netWpm: -1 });
        if (best) {
          const replay = await Keystroke.findOne({ raceId: best.raceId, userId: best.userId });
          if (replay)
            r.ghost = {
              wpm: best.netWpm,
              username: 'Ghost / ' + Math.round(best.netWpm) + ' WPM',
              keys: replay.keys.map(({ k, t }) => ({ k, t })),
            };
        }
      }
      r.raceId = String(new mongoose.Types.ObjectId());
      r.startAt = Date.now() + 5000;
      r.status = 'COUNTDOWN';
      r.firstFinish = null;
      r.results = null;
      for (const p of r.players.values()) {
        p.keys = [];
        p.pending = new Map();
        p.nextSeq = 0;
        p.signals = {};
        p.result = null;
        p.final = null;
        p.blurred = false;
        p.lastT = 0;
        p.batches = [];
      }
      await Race.create({
        _id: r.raceId,
        roomId: r.code,
        textId: r.text._id,
        mode: r.mode,
        startAt: new Date(r.startAt),
        practice: r.type === 'PRACTICE',
        durationMinutes: r.durationMinutes,
        participants: [],
      });
      this.state(r);
      r.timer = setTimeout(
        () => {
          r.status = 'RUNNING';
          this.io.to(r.code).emit('race:start', {
            raceId: r.raceId,
            text: r.text.body,
            textId: String(r.text._id),
            startAt: r.startAt,
            durationMs: durationMs(r),
            ghost: r.ghost,
          });
          this.state(r);
          const maxMs = durationMs(r) || 300000;
          r.safety = setTimeout(
            () => this.finish(r, !!r.durationMinutes).catch((e) => this.roomError(r, e)),
            Math.max(0, r.startAt + maxMs - Date.now()),
          );
        },
        Math.max(0, r.startAt - Date.now()),
      );
    } catch (e) {
      r.status = 'WAITING';
      throw e;
    }
  }
  async keys(socket, payload) {
    const data = batch.parse(payload);
    const r = this.rooms.get(socket.data.room);
    const p = r?.players.get(socket.data.user.id);
    if (!r || r.status !== 'RUNNING' || r.raceId !== data.raceId || !p || p.final)
      throw new ApiError(409, 'RACE_NOT_RUNNING', 'This race is no longer accepting keys.');
    const now = Date.now();
    p.batches = p.batches.filter((t) => now - t < 1000);
    if (p.batches.length >= 10) throw new ApiError(429, 'RATE_LIMIT', 'Too many key batches.');
    p.batches.push(now);
    if (data.seq < p.nextSeq || p.pending.has(data.seq)) return { duplicate: true };
    if (data.seq > p.nextSeq + 30)
      throw new ApiError(400, 'SEQUENCE_RANGE', 'Batch sequence is outside the recovery window.');
    p.pending.set(data.seq, data.keys);
    if (data.seq > p.nextSeq && !p.gapTimer)
      p.gapTimer = setTimeout(() => {
        p.gapTimer = null;
        if (p.pending.size) {
          p.signals.seqGap = true;
          p.nextSeq = Math.min(...p.pending.keys());
          this.consume(r, p);
        }
      }, 2000);
    this.consume(r, p);
    return { accepted: true, nextSeq: p.nextSeq };
  }
  consume(r, p) {
    while (p.pending.has(p.nextSeq)) {
      const keys = p.pending.get(p.nextSeq);
      p.pending.delete(p.nextSeq++);
      for (const key of keys) {
        if (p.keys.length >= 20000) {
          p.signals.clock = true;
          break;
        }
        if (key.t < p.lastT || key.t > Date.now() - r.startAt + 250) p.signals.clock = true;
        p.lastT = Math.max(p.lastT, key.t);
        p.keys.push(key);
      }
      if (p.blurred && keys.some((k) => k.k.length === 1)) p.signals.blurProgress = true;
    }
    p.result = reconstruct(r.text.body, p.keys, Math.max(p.lastT, Date.now() - r.startAt - 250));
    if (p.result.finishT !== null && !p.pending.size) this.finishPlayer(r, p);
  }
  finishPlayer(r, p, dnf = false, elapsedMs) {
    if (p.final) return;
    clearTimeout(p.gapTimer);
    p.gapTimer = null;
    const result = reconstruct(
      r.text.body,
      p.keys,
      elapsedMs ?? Math.max(p.result?.finishT || 0, Date.now() - r.startAt - 250),
    );
    const trust = analyse(p.keys, result, p.signals, config.ceiling);
    const place = dnf
      ? null
      : [...r.players.values()].filter((x) => x.final && !x.final.dnf).length + 1;
    p.result = result;
    p.final = {
      userId: p.id,
      username: p.username,
      guest: p.guest,
      place,
      netWpm: result.netWpm,
      grossWpm: result.grossWpm,
      acc: result.acc,
      timeMs: result.timeMs,
      dnf,
      flagged: trust.flagged,
      reasons: trust.reasons,
      keyStats: result.keyStats,
      wpmSeries: result.wpmSeries,
    };
    p.trust = trust;
    this.io.to(p.socketId).emit('race:result', p.final);
    if (r.status === 'RUNNING' && !r.durationMinutes && !r.firstFinish && !dnf) {
      r.firstFinish = Date.now();
      r.deadline = setTimeout(() => this.finish(r).catch((e) => this.roomError(r, e)), 120000);
    }
    if (r.status === 'RUNNING' && [...r.players.values()].every((x) => x.final))
      this.finish(r).catch((e) => this.roomError(r, e));
  }
  async finish(r, timeExpired = false) {
    if (r.status !== 'RUNNING') return;
    // Switch state first to prevent re-entrant finalization while assigning DNF results.
    r.status = 'SAVING';
    clearTimeout(r.deadline);
    clearTimeout(r.safety);
    if (timeExpired) {
      const limit = durationMs(r);
      const netChars = ({ result }) =>
        Math.max(0, result.typedChars - 5 * result.uncorrectedErrors);
      const active = [...r.players.values()]
        .filter((p) => !p.final && p.connected && p.result?.pos > 0)
        .sort((a, b) => netChars(b) - netChars(a) || b.result.pos - a.result.pos);
      for (const p of active) this.finishPlayer(r, p, false, limit);
    }
    for (const p of r.players.values()) if (!p.final) this.finishPlayer(r, p, true);
    r.results = [...r.players.values()]
      .map((p) => p.final)
      .sort((a, b) => (a.place || 999) - (b.place || 999));
    await Race.findByIdAndUpdate(r.raceId, { endedAt: new Date(), participants: r.results });
    for (const p of r.players.values()) {
      if (p.guest) continue;
      const checksum = createHash('sha256').update(JSON.stringify(p.keys)).digest('hex');
      await Keystroke.create({
        raceId: r.raceId,
        userId: p.id,
        keys: p.keys,
        checksum,
        expiresAt: new Date(Date.now() + 30 * 86400000),
      });
      if (p.final.flagged)
        await Flag.create({
          raceId: r.raceId,
          userId: p.id,
          username: p.username,
          reasons: p.final.reasons,
          score: p.trust.score,
        });
      if (!p.final.flagged && !p.final.dnf) {
        const best = await PersonalBest.findOne({ userId: p.id, textId: r.text._id });
        if (!best || best.netWpm < p.final.netWpm) {
          await PersonalBest.findOneAndUpdate(
            { userId: p.id, textId: r.text._id },
            { netWpm: p.final.netWpm, raceId: r.raceId },
            { upsert: true },
          );
          await Keystroke.updateOne(
            { raceId: r.raceId, userId: p.id },
            { $unset: { expiresAt: 1 } },
          );
        }
      }
    }
    r.status = 'FINISHED';
    if (r.tournament) this.tournaments.complete(r);
    r.resetAt = r.tournament || r.type === 'PRIVATE' ? null : Date.now() + 8000;
    this.io
      .to(r.code)
      .emit('race:results', { raceId: r.raceId, results: r.results, resetAt: r.resetAt });
    this.state(r);
    if (r.tournament) return;
    if (r.type === 'PRIVATE') {
      for (const p of r.players.values()) {
        clearTimeout(p.disconnectTimer);
        const socket = this.io.sockets.sockets.get(p.socketId);
        if (socket?.data.room !== r.code) continue;
        socket.leave(r.code);
        socket.data.room = null;
      }
      r.players.clear();
      r.status = 'WAITING';
      r.startAt = null;
      r.raceId = null;
      r.results = null;
      return;
    }
    r.timer = setTimeout(() => {
      r.status = 'WAITING';
      r.startAt = null;
      r.resetAt = null;
      for (const [id, p] of r.players) {
        if (!p.connected) r.players.delete(id);
        else {
          p.final = null;
          p.result = null;
          p.keys = [];
        }
      }
      this.state(r);
      if (r.type === 'PUBLIC' && r.players.size)
        r.timer = setTimeout(() => {
          r.timer = null;
          this.start(r).catch((e) => this.roomError(r, e));
        }, 10000);
    }, 8000);
  }
  leave(socket, disconnect = false) {
    const r = this.rooms.get(socket.data.room);
    if (!r) return;
    const p = r.players.get(socket.data.user.id);
    if (!p || p.socketId !== socket.id) return;
    socket.leave(r.code);
    socket.data.room = null;
    p.connected = false;
    if (['RUNNING', 'COUNTDOWN', 'SAVING'].includes(r.status)) {
      p.disconnectTimer = setTimeout(
        () => {
          if (!p.connected && !p.final && r.status === 'RUNNING') this.finishPlayer(r, p, true);
          this.state(r);
        },
        disconnect ? 15000 : 0,
      );
    } else r.players.delete(p.id);
    if (r.hostId === p.id)
      r.hostId =
        [...r.players.values()].find((x) => x.connected && !x.guest)?.id ||
        [...r.players.values()].find((x) => x.connected)?.id;
    this.state(r);
  }
  broadcast() {
    for (const [code, r] of this.rooms) {
      if (!r.players.size && Date.now() - r.createdAt > 600000) {
        clearTimeout(r.timer);
        this.rooms.delete(code);
        continue;
      }
      if (r.status !== 'RUNNING') continue;
      const now = Date.now();
      this.io.to(code).emit('race:progress', {
        serverNow: now,
        players: [...r.players.values()].map((p) => ({
          userId: p.id,
          pos: p.result?.pos || 0,
          wpm: liveWpm(r, p, now),
          done: !!p.final,
          connected: p.connected,
          place: p.final?.place,
          dnf: p.final?.dnf,
        })),
      });
    }
  }
  metrics() {
    const samples = this.latencies
      .filter(({ at }) => Date.now() - at < 300000)
      .map(({ rtt }) => rtt)
      .sort((a, b) => a - b);
    const percentile = (p) => (samples.length ? samples[Math.ceil(samples.length * p) - 1] : null);
    return {
      racersOnline: this.io.engine.clientsCount,
      rooms: [...this.rooms.values()].map((r) => this.snapshot(r)),
      uptime: process.uptime(),
      latency: { samples: samples.length, p50Ms: percentile(0.5), p95Ms: percentile(0.95) },
    };
  }
  connect() {
    this.io.use(async (socket, next) => {
      try {
        socket.data.user = await verifyToken(socket.handshake.auth.token);
        next();
      } catch (e) {
        next(new Error(e.message));
      }
    });
    this.io.on('connection', (socket) => {
      const expiry = setTimeout(
        () => socket.disconnect(true),
        Math.max(0, socket.data.user.exp * 1000 - Date.now()),
      );
      let requests = [];
      const on = (event, schema, fn) =>
        socket.on(event, async (...args) => {
          const ack = typeof args.at(-1) === 'function' ? args.pop() : () => {};
          try {
            const now = Date.now();
            requests = requests.filter((t) => now - t < 1000);
            if (requests.length >= 40)
              throw new ApiError(429, 'RATE_LIMIT', 'Too many arena events.');
            requests.push(now);
            if (args.length > 1)
              throw new ApiError(400, 'VALIDATION_ERROR', 'Expected one event payload.');
            const data = await fn(schema.parse(args.length ? args[0] : {}));
            ack({ success: true, data });
          } catch (e) {
            const validation = e instanceof z.ZodError;
            if (!validation && !(e instanceof ApiError)) console.error(e);
            ack({
              success: false,
              error: {
                code: validation
                  ? 'VALIDATION_ERROR'
                  : e instanceof ApiError
                    ? e.code
                    : 'SERVER_ERROR',
                message: validation
                  ? e.issues[0].message
                  : e instanceof ApiError
                    ? e.message
                    : 'The arena could not complete this action.',
              },
            });
          }
        });
      on(
        'time:ping',
        z.strictObject({ t0: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER) }),
        ({ t0 }) => {
          const result = { t0, serverNow: Date.now() };
          const sent = performance.now();
          socket.timeout(5000).emit('time:pong', result, (error) => {
            if (error) return;
            this.latencies.push({ at: Date.now(), rtt: Math.round(performance.now() - sent) });
            if (this.latencies.length > 1000) this.latencies.shift();
          });
          return result;
        },
      );
      on('room:quick', z.strictObject({ mode: modes.default('quotes') }), async ({ mode }) => {
        let r = [...this.rooms.values()].find(
          (x) =>
            x.type === 'PUBLIC' && x.mode === mode && x.status === 'WAITING' && x.players.size < 8,
        );
        r ??= await this.create(socket.data.user, { mode, type: 'PUBLIC' });
        return this.join(socket, r);
      });
      on(
        'room:join',
        z.strictObject({
          code: z.string().regex(/^[A-Z0-9]{6}$/i, 'Enter a six-character room code.'),
        }),
        async ({ code }) => {
          const r = await this.get(code);
          if (!r) throw new ApiError(404, 'NOT_FOUND', 'Room not found. Check the invite code.');
          return this.join(socket, r);
        },
      );
      on(
        'practice:start',
        z.strictObject({
          mode: modes,
          textId: objectId.optional(),
          enduranceMinutes: z.union([z.literal(3), z.literal(5)]).optional(),
          ghost: z.enum(['none', 'personal', 'top']).default('none'),
        }),
        async (input) => {
          if (socket.data.user.role === 'GUEST')
            throw new ApiError(403, 'FORBIDDEN', 'Sign in to practice and save your progress.');
          const r = await this.create(socket.data.user, {
            mode: input.enduranceMinutes ? 'quotes' : input.mode,
            type: 'PRACTICE',
            maxPlayers: 1,
          });
          r.enduranceMinutes = input.enduranceMinutes;
          await this.join(socket, r);
          await this.start(r, input);
          return this.snapshot(r);
        },
      );
      on('room:start', empty, async () => {
        const r = this.rooms.get(socket.data.room);
        if (!r || r.hostId !== socket.data.user.id || socket.data.user.role === 'GUEST')
          throw new ApiError(403, 'FORBIDDEN', 'Only the registered room host can start.');
        if (r.savingSettings)
          throw new ApiError(
            409,
            'SETTINGS_PENDING',
            'Wait for the room settings to finish saving.',
          );
        if (
          r.tournament &&
          [...r.players.values()].filter(({ connected }) => connected).length !== 2
        )
          throw new ApiError(409, 'MATCH_NOT_READY', 'Wait for both tournament racers to join.');
        await this.start(r);
        return this.snapshot(r);
      });
      on(
        'room:settings',
        z
          .strictObject({
            mode: modes.optional(),
            durationMinutes: privateDuration.optional(),
          })
          .refine((data) => Object.keys(data).length > 0, 'Choose a race setting.'),
        async (data) => {
          const r = this.rooms.get(socket.data.room);
          if (
            !r ||
            r.tournament ||
            r.hostId !== socket.data.user.id ||
            r.status !== 'WAITING' ||
            socket.data.user.role === 'GUEST'
          )
            throw new ApiError(403, 'FORBIDDEN', 'Only the host can change a waiting room.');
          if (data.durationMinutes !== undefined && r.type !== 'PRIVATE')
            throw new ApiError(
              400,
              'VALIDATION_ERROR',
              'Only private rooms support a custom timer.',
            );
          if (r.savingSettings)
            throw new ApiError(
              409,
              'SETTINGS_PENDING',
              'Wait for the room settings to finish saving.',
            );
          r.savingSettings = true;
          try {
            if (r.type === 'PRIVATE') await PrivateRoom.updateOne({ code: r.code }, { $set: data });
            Object.assign(r, data);
            this.state(r);
          } finally {
            r.savingSettings = false;
          }
          return this.snapshot(r);
        },
      );
      on(
        'room:kick',
        z.strictObject({
          userId: z.string().regex(/^(?:[a-f0-9]{24}|guest-[a-f0-9-]{36})$/i, 'Invalid racer ID.'),
        }),
        async ({ userId }) => {
          const r = this.rooms.get(socket.data.room);
          if (
            !r ||
            r.tournament ||
            r.hostId !== socket.data.user.id ||
            r.status !== 'WAITING' ||
            socket.data.user.role === 'GUEST' ||
            userId === r.hostId
          )
            throw new ApiError(403, 'FORBIDDEN', 'Cannot remove this racer.');
          const target = r.players.get(userId);
          if (target) {
            const peer = this.io.sockets.sockets.get(target.socketId);
            peer?.emit('room:kicked');
            if (peer) this.leave(peer);
            else r.players.delete(userId);
          }
          this.state(r);
        },
      );
      on('room:leave', empty, () => this.leave(socket));
      // Direct calls to keys() use the same validation as socket requests.
      on('race:keys', z.unknown(), (data) => this.keys(socket, data));
      on(
        'race:signal',
        z.strictObject({ type: z.enum(['paste', 'blur', 'focus']) }),
        ({ type }) => {
          const r = this.rooms.get(socket.data.room);
          const p = r?.players.get(socket.data.user.id);
          if (p && r.status === 'RUNNING') {
            if (type === 'paste') p.signals.paste = true;
            if (type === 'blur') p.blurred = true;
            if (type === 'focus') p.blurred = false;
          }
        },
      );
      socket.on('disconnect', () => {
        clearTimeout(expiry);
        this.leave(socket, true);
      });
    });
  }
}
