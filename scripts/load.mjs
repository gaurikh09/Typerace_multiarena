import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { harness, event, send, typeRun, pause, root } from './test-harness.mjs';
const h = await harness();
const latencies = [];
const keyAcks = [];
let errors = 0,
  finished = 0;
const started = Date.now();
try {
  await h.text();
  const rooms = [];
  for (let roomIndex = 0; roomIndex < 7; roomIndex++) {
    const peers = [];
    const size = roomIndex === 0 ? 8 : 7;
    for (let i = 0; i < size; i++) {
      const u = await h.user(`load_${roomIndex}_${i}`);
      const s = await h.connect(u.token);
      peers.push({ u, s });
    }
    const r = (
      await h.api('/rooms', {
        method: 'POST',
        token: peers[0].u.token,
        body: { mode: 'quotes', maxPlayers: size },
        status: 201,
      })
    ).data;
    for (const peer of peers) await send(peer.s, 'room:join', { code: r.code });
    rooms.push({ peers, code: r.code });
  }
  const tasks = [];
  for (const room of rooms) {
    for (const { u, s } of room.peers) {
      const begun = event(s, 'race:start');
      tasks.push(
        (async () => {
          const run = await begun;
          const pending = [];
          s.on('race:progress', (data) => {
            const mine = data.players.find((p) => p.userId === u.id);
            if (!mine) return;
            for (let i = pending.length - 1; i >= 0; i--)
              if (mine.pos >= pending[i].pos) {
                latencies.push(Date.now() - pending[i].at);
                pending.splice(i, 1);
              }
          });
          let seq = 0,
            index = 0;
          const keys = [...run.text].map((k, i) => ({ k, t: 300 + i * 110 + (i % 3) * 17 }));
          const done = event(s, 'race:result', 45000);
          const timer = setInterval(() => {
            const packet = [];
            while (index < keys.length && keys[index].t <= Date.now() - run.startAt)
              packet.push(keys[index++]);
            if (packet.length) {
              const at = Date.now();
              pending.push({ pos: index, at });
              send(s, 'race:keys', { raceId: run.raceId, seq: seq++, keys: packet })
                .then(() => keyAcks.push(Date.now() - at))
                .catch((e) => {
                  errors++;
                  console.error(e.message);
                });
            }
            if (index >= keys.length) clearInterval(timer);
          }, 200);
          try {
            const result = await done;
            assert.equal(result.dnf, false);
            assert.equal(result.flagged, false);
            finished++;
          } finally {
            clearInterval(timer);
          }
        })(),
      );
    }
    await send(room.peers[0].s, 'room:start');
  }
  await Promise.all(tasks);
  await pause(500);
  const percentile = (values, p) =>
    [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * p))] ||
    0;
  const report = {
    date: new Date().toISOString(),
    racers: 50,
    rooms: 7,
    finished,
    errors,
    progressSamples: latencies.length,
    progressP50Ms: percentile(latencies, 0.5),
    progressP95Ms: percentile(latencies, 0.95),
    ackP95Ms: percentile(keyAcks, 0.95),
    elapsedSeconds: Math.round((Date.now() - started) / 1000),
  };
  mkdirSync(root + 'docs/validation', { recursive: true });
  writeFileSync(root + 'docs/validation/load-result.json', JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  assert.equal(finished, 50);
  assert.equal(errors, 0);
  assert.ok(latencies.length > 50);
  assert.ok(report.progressP95Ms < 150, `p95 ${report.progressP95Ms}ms exceeds 150ms`);
  console.log('PASS 50 concurrent racers across 7 rooms, progress p95 < 150ms.');
} finally {
  await h.close();
}
