
import assert from 'node:assert/strict';
import { harness, event, send, pause, typeRun } from './test-harness.mjs';

const h = await harness();
let checks = 0;

function pass(label) {
  checks++;
  console.log('PASS ' + label);
}

try {
  // 1. Backend health check
  await h.api('/health');
  pass('real backend and MongoDB start');

  // 2. Registration validation
  const invalid = await h.api('/auth/register', {
    method: 'POST',
    body: {
      username: 'a',
      email: 'bad',
      password: 'x',
    },
    status: 400,
  });

  assert.equal(invalid.error.code, 'VALIDATION_ERROR');
  pass('server rejects invalid registration');

  // 3. Authentication and account validation
  const registration = await h.api('/auth/register', {
    method: 'POST',
    body: {
      username: 'new_racer',
      email: 'racer@test.local',
      password: 'StrongPass@123',
    },
    status: 201,
  });

  const registered = registration.data;

  await h.api('/auth/login', {
    method: 'POST',
    body: {
      email: 'racer@test.local',
      password: 'WrongPass@123',
    },
    status: 401,
  });

  await h.api('/auth/register', {
    method: 'POST',
    body: {
      username: 'new_racer',
      email: 'racer2@test.local',
      password: 'StrongPass@123',
    },
    status: 409,
  });

  await h.api('/auth/login', {
    method: 'POST',
    body: {
      email: 'racer@test.local',
      password: 'StrongPass@123',
    },
  });

  pass('registration, hashed login, duplicate and wrong-password errors');

  // Verify password hashing
  const raw = await h.db.collection('users').findOne({
    username: 'new_racer',
  });

  assert.ok(raw.passwordHash.startsWith('$2'));
  assert.equal(raw.password, undefined);

  // 4. Role-based access and session protection
  await h.api('/admin/metrics', {
    token: registered.token,
    status: 403,
  });

  await h.api('/rooms', {
    method: 'POST',
    body: { mode: 'quotes' },
    status: 401,
  });

  pass('role and session checks protect REST');

  // 5. Guest permissions
  const guest = (
    await h.api('/auth/guest', {
      method: 'POST',
      body: { username: 'guest_racer' },
    })
  ).data;

  await h.api('/texts', {
    method: 'POST',
    token: guest.token,
    body: {},
    status: 403,
  });

  await h.api('/users/me/sessions', { token: guest.token, status: 403 });
  await h.api('/rooms', {
    method: 'POST',
    token: guest.token,
    body: { mode: 'quotes' },
    status: 403,
  });

  pass('guest permissions enforced');

  const guestSocket = await h.connect(guest.token);
  const signedOut = event(guestSocket, 'disconnect');
  await h.api('/auth/logout', { method: 'POST', token: guest.token });
  await signedOut;
  await h.api('/auth/me', { token: guest.token, status: 401 });
  assert.match((await h.connect(guest.token, 'connect_error')).message, /session/i);
  await h.api('/auth/google/challenge', { method: 'POST', body: {}, status: 503 });
  pass('guest logout revokes REST access and disconnects active sockets');

  // 6. User, admin, and opponent setup
  const admin = await h.user('test_admin', 'ADMIN');
  const opponent = await h.user('second_racer');
  const probe = await h.connect(admin.token);
  probe.on('time:pong', (_sample, ack) => ack());
  await assert.rejects(send(probe, 'time:ping', { t0: 'invalid' }), /number/);
  await assert.rejects(send(probe, 'room:quick', { mode: 'quotes', extra: true }), /Unrecognized/);
  await assert.rejects(send(probe, 'race:signal', { type: 'invalid' }), /Invalid/);
  const pong = await send(probe, 'time:ping', { t0: Date.now() });
  assert.ok(Number.isInteger(pong.serverNow));
  await pause(100);
  const latency = (await h.api('/admin/metrics', { token: admin.token })).data.latency;
  assert.equal(latency.samples, 1);
  assert.ok(Number.isInteger(latency.p95Ms));
  pass('socket payloads are validated and latency comes from an acknowledged round trip');
  const text = await h.text();

  // 7. Text submission and administrative review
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

  const reviewed = await h.api(
    '/admin/texts/' + submission.data._id,
    {
      method: 'PATCH',
      token: admin.token,
      body: { status: 'DISABLED' },
    }
  );

  assert.equal(reviewed.data.difficulty, 'hard');
  assert.equal(reviewed.data.source, 'An original test source');

  pass('text submissions enter review; admin controls status');

  // 8. Private room creation
  const room = (
    await h.api('/rooms', {
      method: 'POST',
      token: registered.token,
      body: {
        mode: 'quotes',
        maxPlayers: 2,
      },
      status: 201,
    })
  ).data;

  const s1 = await h.connect(registered.token);
  const s2 = await h.connect(opponent.token);

  const waiting = await send(s1, 'room:join', {
    code: room.code,
  });

  await send(s2, 'room:join', {
    code: room.code,
  });

  assert.equal(waiting.text, undefined);

  await assert.rejects(
    send(s2, 'room:start'),
    /host/
  );

  pass('private rooms, capacities, and host authorization');

  // 9. Synchronized race countdown
  const start1 = event(s1, 'race:start');
  const start2 = event(s2, 'race:start');

  const countdown = await send(s1, 'room:start');

  assert.equal(countdown.status, 'COUNTDOWN');
  assert.equal(countdown.text, undefined);
  assert.ok(countdown.startAt > Date.now());

  await h.api('/races/' + countdown.raceId, {
    status: 404,
  });

  await assert.rejects(
    send(s1, 'race:keys', {
      raceId: countdown.raceId,
      seq: 0,
      keys: [{ k: 'x', t: 0 }],
    }),
    /no longer accepting/
  );

  const [r1, r2] = await Promise.all([
    start1,
    start2,
  ]);

  assert.equal(r1.startAt, r2.startAt);
  assert.equal(r1.text, r2.text);

  pass('synchronized countdown; text hidden until start; early input rejected');

  // 10. Race execution and anti-cheat validation
  const results = event(s1, 'race:results', 30000);

  const [honest, bot] = await Promise.all([
    typeRun(s1, r1),
    typeRun(s2, r2, { bot: true }),
  ]);

  assert.equal(honest.flagged, false);
  assert.equal(honest.acc, 100);

  assert.equal(bot.flagged, true);
  assert.ok(bot.reasons.includes('SPEED_CEILING'));

  pass('live key batches produce server scores; 400 WPM bot flagged');

  // 11. Race result persistence
  const final = await results;

  assert.equal(final.results.length, 2);

  const saved = (
    await h.api('/races/' + r1.raceId)
  ).data;

  assert.equal(saved.participants.length, 2);

  pass('race results persisted to MongoDB');

  // 12. Administrative flags and replay verification
  const flags = (
    await h.api('/admin/flags', {
      token: admin.token,
    })
  ).data;

  assert.equal(flags.total, 1);

  const replay = (
    await h.api(
      `/races/${r1.raceId}/replay/${opponent.id}`,
      { token: admin.token }
    )
  ).data;

  assert.equal(replay.keys.length, r1.text.length);
  assert.ok(replay.checksum);

  pass('admin flags and real keystroke replay');

  // 13. Leaderboard eligibility
  const leaderboard = (
    await h.api('/leaderboard?period=all-time')
  ).data;

  assert.ok(
    !leaderboard.items.some(
      (p) => p.userId === opponent.id
    )
  );

  pass('flagged run excluded from leaderboard');

  // 14. Dismiss administrative flag
  await h.api('/admin/flags/' + flags.items[0]._id, {
    method: 'PATCH',
    token: admin.token,
    body: { status: 'DISMISSED' },
  });

  const dismissed = (
    await h.api('/races/' + r1.raceId)
  ).data;

  assert.equal(
    dismissed.participants.find(
      (p) => p.userId === opponent.id
    ).flagged,
    false
  );

  pass('admin dismissal updates result eligibility');

  // 15. User statistics and weak-key analysis
  const stats = (
    await h.api('/users/new_racer/stats')
  ).data;

  assert.equal(stats.stats.races, 1);
  assert.equal(stats.history.items.length, 1);

  const weak = (
    await h.api('/users/me/weak-keys', {
      token: registered.token,
    })
  ).data;

  assert.ok(Object.keys(weak).length > 0);

  pass('profiles, trends, and per-key statistics');

  // 16. Session authentication and archive
  await h.api('/users/me/sessions', {
    status: 401,
  });

  const archive = (
    await h.api('/users/me/sessions', {
      token: registered.token,
    })
  ).data;

  assert.equal(archive.history.total, 1);
  assert.equal(archive.history.items[0].raceId, r1.raceId);
  assert.equal(archive.summary.avgWpm, honest.netWpm);

  // 17. Individual session comparison
  const detail = (
    await h.api(
      '/users/me/sessions/compare?ids=' + r1.raceId.toUpperCase(),
      { token: registered.token }
    )
  ).data.items[0];

  assert.equal(detail.acc, 100);
  assert.equal(detail.text, r1.text);
  assert.ok(detail.wpmSeries.length > 0);

  // 18. Historical race record
  const oldDate = new Date(
    Date.now() - 45 * 86400000
  );

  const old = await h.db.collection('races').insertOne({
    textId: saved.textId,
    mode: 'code',
    practice: true,
    startAt: oldDate,
    endedAt: oldDate,
    participants: [
      {
        ...honest,
        netWpm: 50,
        acc: 95,
        timeMs: 60000,
      },
    ],
  });

  // 19. Session pagination
  const all = (
    await h.api('/users/me/sessions?limit=1&page=2', {
      token: registered.token,
    })
  ).data;

  assert.equal(all.history.total, 2);
  assert.equal(
    all.history.items[0].raceId,
    String(old.insertedId)
  );

  // 20. Session filtering
  const filtered = (
    await h.api(
      '/users/me/sessions?period=7d&type=multiplayer&mode=quotes',
      { token: registered.token }
    )
  ).data;

  assert.equal(filtered.history.total, 1);

  const practiceSessions = (
    await h.api('/users/me/sessions?type=practice&mode=code', {
      token: registered.token,
    })
  ).data;

  assert.equal(practiceSessions.history.total, 1);

  // 21. Multiple session comparison
  const compared = (
    await h.api(
      '/users/me/sessions/compare?ids=' +
        r1.raceId +
        ',' +
        old.insertedId,
      { token: registered.token }
    )
  ).data;

  assert.equal(compared.items.length, 2);
  assert.equal(compared.items[1].netWpm, 50);

  // 22. Private session access and invalid filters
  const stranger = await h.user('private_session_owner');

  await h.api(
    '/users/me/sessions/compare?ids=' + r1.raceId,
    {
      token: stranger.token,
      status: 404,
    }
  );

  await h.api('/users/me/sessions?period=invalid', {
    token: registered.token,
    status: 400,
  });

  pass('saved sessions, filters, paging, charts, comparisons, and private access');

  assert.equal(final.resetAt, null);
  const rejoined = await send(s1, 'room:join', { code: room.code });
  assert.equal(rejoined.status, 'WAITING');
  assert.deepEqual(rejoined.players.map(({ userId }) => userId), [registered.user.id]);
  await send(s2, 'room:join', { code: room.code });
  await assert.rejects(send(s2, 'room:settings', { durationMinutes: 5 }), /Only the host/);
  await assert.rejects(send(s1, 'room:settings', { durationMinutes: 3 }), /Invalid/);
  for (const durationMinutes of [5, 7, 2]) {
    await send(s1, 'room:settings', { durationMinutes });
    const saved = await h.db.collection('rooms').findOne({ code: room.code });
    assert.equal(saved.durationMinutes, durationMinutes);
  }
  const rematchStart = event(s1, 'race:start');
  const rematchGuestStart = event(s2, 'race:start');
  await send(s1, 'room:start');
  const [rematchRun, opponentRematch] = await Promise.all([rematchStart, rematchGuestStart]);
  assert.equal(rematchRun.durationMs, 120000);
  assert.notEqual(rematchRun.raceId, r1.raceId);
  assert.ok(rematchRun.text.length >= 900);
  assert.equal(rematchRun.text, opponentRematch.text);
  pass('private racers opt into the same room and start a new race with a shared timer');

  // 23. Logout and session invalidation
  await h.api('/auth/logout', {
    method: 'POST',
    token: registered.token,
  });

  await h.api('/auth/me', {
    token: registered.token,
    status: 401,
  });

  pass('logout invalidates server-side session');

  // 24. User suspension and access invalidation
  await h.api('/admin/users/' + opponent.id, {
    method: 'PATCH',
    token: admin.token,
    body: { isBanned: true },
  });

  await h.api('/auth/me', {
    token: opponent.token,
    status: 401,
  });

  pass('suspension invalidates access');

  const entrants = await Promise.all([1, 2, 3, 4].map((n) => h.user('bracket_racer_' + n)));
  const bracket = (
    await h.api('/tournaments', {
      token: entrants[0].token,
      method: 'POST',
      body: { mode: 'quotes' },
      status: 201,
    })
  ).data;
  const tournament = '/tournaments/' + bracket.code;
  for (const entry of entrants.slice(1))
    await h.api(tournament + '/join', { token: entry.token, method: 'POST' });
  await h.api(tournament + '/join', { token: stranger.token, method: 'POST', status: 409 });
  await h.api(tournament + '/matches/semi-1', {
    token: entrants[2].token,
    method: 'POST',
    status: 403,
  });
  const racers = await Promise.all(
    entrants.map(async (entry) => ({
      ...entry,
      socket: await h.connect(entry.token),
    })),
  );
  async function tournamentMatch(match, first, second) {
    async function matchRoom(racer) {
      return (
        await h.api(tournament + '/matches/' + match, {
          token: racer.token,
          method: 'POST',
        })
      ).data.code;
    }
    const code = await matchRoom(first);
    assert.equal(await matchRoom(second), code);
    await h.api('/rooms/' + code, { token: stranger.token, status: 404 });
    await send(first.socket, 'room:join', { code });
    await assert.rejects(send(first.socket, 'room:start'), /both tournament racers/);
    await send(second.socket, 'room:join', { code });
    const firstRun = event(first.socket, 'race:start');
    const secondRun = event(second.socket, 'race:start');
    await send(first.socket, 'room:start');
    const rounds = await Promise.all([firstRun, secondRun]);
    const finished = event(first.socket, 'race:results', 30000);
    await Promise.all([
      typeRun(first.socket, rounds[0]),
      typeRun(second.socket, rounds[1], { step: 122 }),
      finished,
    ]);
    const updated = (await h.api(tournament, { token: first.token })).data;
    assert.equal(updated.matches.find(({ id }) => id === match).winnerId, first.id);
    return updated;
  }
  await Promise.all([
    tournamentMatch('semi-1', racers[0], racers[1]),
    tournamentMatch('semi-2', racers[2], racers[3]),
  ]);
  const finalBracket = await tournamentMatch('final', racers[0], racers[2]);
  assert.equal(finalBracket.championId, racers[0].id);
  pass('four-racer tournament completes both semifinals and advances winners to the final');

  let limited;
  for (let attempt = 0; attempt < 41; attempt++) {
    const response = await fetch(h.base + '/api/v1/auth/login', { method: 'POST' });
    if (response.status === 429) {
      limited = response;
      break;
    }
    await response.text();
  }
  assert.ok(limited);
  assert.match(limited.headers.get('content-type'), /application\/json/i);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  assert.equal((await limited.json()).error.code, 'RATE_LIMIT');
  pass('HTTP rate limiting returns JSON with a Retry-After header');

  // Final integration test summary
  console.log(`\n${checks} integration checks passed.`);

} finally {
  await h.close();
}
