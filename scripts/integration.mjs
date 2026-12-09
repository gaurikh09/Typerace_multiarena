import assert from 'node:assert/strict';
import { harness, event, send, pause, typeRun } from './test-harness.mjs';
const h = await harness();
let checks = 0;
function pass(label) {
  checks++;
  console.log('PASS ' + label);
}
try {
  await h.api('/health');
  pass('real backend and MongoDB start');
  const invalid = await h.api('/auth/register', {
    method: 'POST',
    body: { username: 'a', email: 'bad', password: 'x' },
    status: 400,
  });
  assert.equal(invalid.error.code, 'VALIDATION_ERROR');
  pass('server rejects invalid registration');
  const registration = await h.api('/auth/register', {
    method: 'POST',
    body: { username: 'new_racer', email: 'racer@test.local', password: 'StrongPass@123' },
    status: 201,
  });
  const registered = registration.data;
  await h.api('/auth/login', {
    method: 'POST',
    body: { email: 'racer@test.local', password: 'WrongPass@123' },
    status: 401,
  });
  await h.api('/auth/register', {
    method: 'POST',
    body: { username: 'new_racer', email: 'racer2@test.local', password: 'StrongPass@123' },
    status: 409,
  });
  await h.api('/auth/login', {
    method: 'POST',
    body: { email: 'racer@test.local', password: 'StrongPass@123' },
  });
  pass('registration, hashed login, duplicate and wrong-password errors');
  const raw = await h.db.collection('users').findOne({ username: 'new_racer' });
  assert.ok(raw.passwordHash.startsWith('$2'));
  assert.equal(raw.password, undefined);
  await h.api('/admin/metrics', { token: registered.token, status: 403 });
  await h.api('/rooms', { method: 'POST', body: { mode: 'quotes' }, status: 401 });
  pass('role and session checks protect REST');
  const guest = (await h.api('/auth/guest', { method: 'POST', body: { username: 'guest_racer' } }))
    .data;
  await h.api('/texts', { method: 'POST', token: guest.token, body: {}, status: 403 });
  await h.api('/rooms', {
    method: 'POST',
    token: guest.token,
    body: { mode: 'quotes' },
    status: 403,
  });
  pass('guest permissions enforced');
  const admin = await h.user('test_admin', 'ADMIN');
  const opponent = await h.user('second_racer');
  const text = await h.text();
  const submission = await h.api('/texts', {
    method: 'POST',
    token: registered.token,
    body: {
      body: text.body + ' Another original sentence.',
      mode: 'quotes',
      difficulty: 'hard',
      source: 'An original test source',
    },
    status: 201,
  });
  assert.equal(submission.data.status, 'PENDING');
  const reviewed = await h.api('/admin/texts/' + submission.data._id, {
    method: 'PATCH',
    token: admin.token,
    body: { status: 'DISABLED' },
  });
  assert.equal(reviewed.data.difficulty, 'hard');
  assert.equal(reviewed.data.source, 'An original test source');
  pass('text submissions enter review; admin controls status');
  const room = (
    await h.api('/rooms', {
      method: 'POST',
      token: registered.token,
      body: { mode: 'quotes', maxPlayers: 2 },
      status: 201,
    })
  ).data;
  const s1 = await h.connect(registered.token),
    s2 = await h.connect(opponent.token);
  const waiting = await send(s1, 'room:join', { code: room.code });
  await send(s2, 'room:join', { code: room.code });
  assert.equal(waiting.text, undefined);
  await assert.rejects(send(s2, 'room:start'), /host/);
  pass('private rooms, capacities, and host authorization');
  const start1 = event(s1, 'race:start'),
    start2 = event(s2, 'race:start');
  const countdown = await send(s1, 'room:start');
  assert.equal(countdown.status, 'COUNTDOWN');
  assert.equal(countdown.text, undefined);
  assert.ok(countdown.startAt > Date.now());
  await h.api('/races/' + countdown.raceId, { status: 404 });
  await assert.rejects(
    send(s1, 'race:keys', { raceId: countdown.raceId, seq: 0, keys: [{ k: 'x', t: 0 }] }),
    /no longer accepting/,
  );
  const [r1, r2] = await Promise.all([start1, start2]);
  assert.equal(r1.startAt, r2.startAt);
  assert.equal(r1.text, r2.text);
  pass('synchronized countdown; text hidden until start; early input rejected');
  const results = event(s1, 'race:results', 30000);
  const [honest, bot] = await Promise.all([typeRun(s1, r1), typeRun(s2, r2, { bot: true })]);
  assert.equal(honest.flagged, false);
  assert.equal(honest.acc, 100);
  assert.equal(bot.flagged, true);
  assert.ok(bot.reasons.includes('SPEED_CEILING'));
  pass('live key batches produce server scores; 400 WPM bot flagged');
  const final = await results;
  assert.equal(final.results.length, 2);
  const saved = (await h.api('/races/' + r1.raceId)).data;
  assert.equal(saved.participants.length, 2);
  pass('race results persisted to MongoDB');
  const flags = (await h.api('/admin/flags', { token: admin.token })).data;
  assert.equal(flags.total, 1);
  const replay = (await h.api(`/races/${r1.raceId}/replay/${opponent.id}`, { token: admin.token }))
    .data;
  assert.equal(replay.keys.length, r1.text.length);
  assert.ok(replay.checksum);
  pass('admin flags and real keystroke replay');
  const leaderboard = (await h.api('/leaderboard?period=all-time')).data;
  assert.ok(!leaderboard.items.some((p) => p.userId === opponent.id));
  pass('flagged run excluded from leaderboard');
  await h.api('/admin/flags/' + flags.items[0]._id, {
    method: 'PATCH',
    token: admin.token,
    body: { status: 'DISMISSED' },
  });
  const dismissed = (await h.api('/races/' + r1.raceId)).data;
  assert.equal(dismissed.participants.find((p) => p.userId === opponent.id).flagged, false);
  pass('admin dismissal updates result eligibility');
  const stats = (await h.api('/users/new_racer/stats')).data;
  assert.equal(stats.stats.races, 1);
  assert.equal(stats.history.items.length, 1);
  const weak = (await h.api('/users/me/weak-keys', { token: registered.token })).data;
  assert.ok(Object.keys(weak).length > 0);
  pass('profiles, trends, and per-key statistics');
  await h.api('/users/me/sessions', { status: 401 });
  await h.api('/users/me/sessions', { token: guest.token, status: 403 });
  const archive = (await h.api('/users/me/sessions', { token: registered.token })).data;
  assert.equal(archive.history.total, 1);
  assert.equal(archive.history.items[0].raceId, r1.raceId);
  assert.equal(archive.summary.avgWpm, honest.netWpm);
  const detail = (
    await h.api('/users/me/sessions/compare?ids=' + r1.raceId.toUpperCase(), {
      token: registered.token,
    })
  ).data.items[0];
  assert.equal(detail.acc, 100);
  assert.equal(detail.text, r1.text);
  assert.ok(detail.wpmSeries.length > 0);
  const oldDate = new Date(Date.now() - 45 * 86400000);
  const old = await h.db.collection('races').insertOne({
    textId: saved.textId,
    mode: 'code',
    practice: true,
    startAt: oldDate,
    endedAt: oldDate,
    participants: [{ ...honest, netWpm: 50, acc: 95, timeMs: 60000 }],
  });
  const all = (await h.api('/users/me/sessions?limit=1&page=2', { token: registered.token })).data;
  assert.equal(all.history.total, 2);
  assert.equal(all.history.items[0].raceId, String(old.insertedId));
  const filtered = (
    await h.api('/users/me/sessions?period=7d&type=multiplayer&mode=quotes', {
      token: registered.token,
    })
  ).data;
  assert.equal(filtered.history.total, 1);
  assert.equal(
    (await h.api('/users/me/sessions?type=practice&mode=code', { token: registered.token })).data
      .history.total,
    1,
  );
  const compared = (
    await h.api('/users/me/sessions/compare?ids=' + r1.raceId + ',' + old.insertedId, {
      token: registered.token,
    })
  ).data;
  assert.equal(compared.items.length, 2);
  assert.equal(compared.items[1].netWpm, 50);
  const stranger = await h.user('private_session_owner');
  await h.api('/users/me/sessions/compare?ids=' + r1.raceId, {
    token: stranger.token,
    status: 404,
  });
  await h.api('/users/me/sessions?period=invalid', { token: registered.token, status: 400 });
  pass('saved sessions, filters, paging, charts, comparisons, and private access');
  await h.api('/auth/logout', { method: 'POST', token: registered.token });
  await h.api('/auth/me', { token: registered.token, status: 401 });
  pass('logout invalidates server-side session');
  await h.api('/admin/users/' + opponent.id, {
    method: 'PATCH',
    token: admin.token,
    body: { isBanned: true },
  });
  await h.api('/auth/me', { token: opponent.token, status: 401 });
  pass('suspension invalidates access');
  console.log(`\n${checks} integration checks passed.`);
} finally {
  await h.close();
}
