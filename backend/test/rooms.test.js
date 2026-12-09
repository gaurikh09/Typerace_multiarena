import test from 'node:test';
import assert from 'node:assert/strict';
import { Arena } from '../src/realtime/rooms.js';
import { Race } from '../src/models.js';
function fixture() {
  const messages = [];
  const io = {
    to: (target) => ({ emit: (event, data) => messages.push({ target, event, data }) }),
    engine: { clientsCount: 1 },
  };
  const arena = new Arena(io);
  const player = {
    id: 'racer1',
    username: 'one',
    socketId: 'socket1',
    connected: true,
    guest: false,
    keys: [],
    pending: new Map(),
    nextSeq: 0,
    signals: {},
    batches: [],
    lastT: 0,
  };
  const room = {
    code: 'ABC123',
    type: 'PRIVATE',
    mode: 'quotes',
    maxPlayers: 8,
    hostId: 'racer1',
    status: 'RUNNING',
    raceId: '000000000000000000000001',
    startAt: Date.now() - 1000,
    text: { _id: 'text1', body: 'a'.repeat(100) },
    players: new Map([['racer1', player]]),
  };
  arena.rooms.set(room.code, room);
  const socket = {
    id: 'socket1',
    data: { user: { id: 'racer1', role: 'RACER' }, room: room.code },
    join: async () => {},
    leave: () => {},
    emit: (event, data) => messages.push({ event, data }),
  };
  return { arena, room, player, socket, messages };
}
test('out-of-order input is recovered without a sequence flag; duplicates do not advance', async () => {
  const f = fixture();
  try {
    await f.arena.keys(f.socket, {
      raceId: '000000000000000000000001',
      seq: 1,
      keys: [{ k: 'a', t: 400 }],
    });
    assert.equal(f.player.nextSeq, 0);
    assert.equal(f.player.keys.length, 0);
    await f.arena.keys(f.socket, {
      raceId: '000000000000000000000001',
      seq: 0,
      keys: [{ k: 'a', t: 200 }],
    });
    assert.equal(f.player.nextSeq, 2);
    assert.equal(f.player.result.pos, 2);
    assert.equal(f.player.signals.seqGap, undefined);
    const ack = await f.arena.keys(f.socket, {
      raceId: '000000000000000000000001',
      seq: 0,
      keys: [{ k: 'a', t: 200 }],
    });
    assert.equal(ack.duplicate, true);
    assert.equal(f.player.keys.length, 2);
  } finally {
    f.arena.close();
  }
});
test('missing batch waits two seconds before resuming with a signal', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture();
  try {
    await f.arena.keys(f.socket, {
      raceId: '000000000000000000000001',
      seq: 1,
      keys: [{ k: 'a', t: 400 }],
    });
    t.mock.timers.tick(1999);
    assert.equal(f.player.keys.length, 0);
    t.mock.timers.tick(1);
    assert.equal(f.player.signals.seqGap, true);
    assert.equal(f.player.result.pos, 1);
  } finally {
    f.arena.close();
  }
});
test('reconnect restores input, next sequence, and the same server start', async () => {
  const f = fixture();
  try {
    await f.arena.keys(f.socket, {
      raceId: '000000000000000000000001',
      seq: 0,
      keys: [{ k: 'a', t: 200 }],
    });
    f.player.connected = false;
    const reconnected = { ...f.socket, id: 'socket2' };
    await f.arena.join(reconnected, f.room);
    assert.equal(f.player.connected, true);
    assert.equal(f.player.socketId, 'socket2');
    const restored = f.messages.find((x) => x.event === 'race:start').data;
    assert.equal(restored.nextSeq, 1);
    assert.equal(restored.restoredKeys.length, 1);
    assert.equal(restored.startAt, f.room.startAt);
  } finally {
    f.arena.close();
  }
});
test('disconnect grants fifteen seconds then DNF and passes host', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture();
  try {
    const second = {
      ...f.player,
      id: 'racer2',
      username: 'two',
      socketId: 'socket2',
      keys: [],
      pending: new Map(),
      signals: {},
      batches: [],
    };
    f.room.players.set('racer2', second);
    f.arena.leave(f.socket, true);
    assert.equal(f.player.connected, false);
    assert.equal(f.room.hostId, 'racer2');
    t.mock.timers.tick(14999);
    assert.equal(f.player.final, undefined);
    t.mock.timers.tick(1);
    assert.equal(f.player.final.dnf, true);
  } finally {
    f.arena.close();
  }
});
test('key validation, sequence window, and batch limits are enforced', async () => {
  const f = fixture();
  try {
    await assert.rejects(
      f.arena.keys(f.socket, {
        raceId: '000000000000000000000001',
        seq: 0,
        keys: [{ k: 'PASTED_TEXT', t: 200 }],
      }),
    );
    await assert.rejects(
      f.arena.keys(f.socket, {
        raceId: '000000000000000000000001',
        seq: 31,
        keys: [{ k: 'a', t: 200 }],
      }),
      /recovery window/,
    );
    for (let i = 0; i < 9; i++)
      await f.arena.keys(f.socket, {
        raceId: '000000000000000000000001',
        seq: i,
        keys: [{ k: 'a', t: 200 + i * 10 }],
      });
    await assert.rejects(
      f.arena.keys(f.socket, {
        raceId: '000000000000000000000001',
        seq: 9,
        keys: [{ k: 'a', t: 400 }],
      }),
      /Too many key batches/,
    );
  } finally {
    f.arena.close();
  }
});
test('live WPM decays during a pause and finished WPM stays fixed', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const f = fixture();
  try {
    await f.arena.keys(f.socket, {
      raceId: f.room.raceId,
      seq: 0,
      keys: [{ k: 'a', t: 200 }],
    });
    const initial = f.arena.snapshot(f.room).players[0].wpm;
    assert.ok(initial > 0);
    t.mock.timers.tick(3000);
    assert.ok(f.arena.snapshot(f.room).players[0].wpm < initial);
    f.player.final = { netWpm: 12 };
    t.mock.timers.tick(3000);
    assert.equal(f.arena.snapshot(f.room).players[0].wpm, 12);
  } finally {
    f.arena.close();
  }
});

test('a private time limit ranks partial runs and releases seats for a rematch', async (t) => {
  t.mock.method(Race, 'findByIdAndUpdate', async () => {});
  const f = fixture();
  try {
    f.room.durationMinutes = 2;
    f.player.guest = true;
    f.arena.io.sockets = { sockets: new Map([[f.socket.id, f.socket]]) };
    await f.arena.keys(f.socket, {
      raceId: f.room.raceId,
      seq: 0,
      keys: [{ k: 'a', t: 200 }],
    });
    await f.arena.finish(f.room, true);
    const result = f.messages.find(({ event }) => event === 'race:results').data;
    assert.equal(result.resetAt, null);
    assert.equal(result.results[0].dnf, false);
    assert.equal(result.results[0].place, 1);
    assert.equal(result.results[0].timeMs, 120000);
    assert.equal(f.room.status, 'WAITING');
    assert.equal(f.room.players.size, 0);
    assert.equal(f.socket.data.room, null);
    await f.arena.join(f.socket, f.room);
    assert.equal(f.room.players.size, 1);
    assert.equal(f.room.durationMinutes, 2);
  } finally {
    f.arena.close();
  }
});
