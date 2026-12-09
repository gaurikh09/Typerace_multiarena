import { once } from 'node:events';
import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import { config } from '../src/config.js';
import { errorHandler, tokenFor } from '../src/middleware.js';
import { GoogleChallenge, User } from '../src/models.js';
import { googleAuth } from '../src/routes/googleAuth.js';

test('Google sign-in verifies the audience, issues a session and consumes the nonce once', async (t) => {
  const original = { ...config };
  config.googleClientId = 'test-web-client.apps.googleusercontent.com';
  config.secret = 'google-auth-regression-test-secret-not-for-production';
  t.after(() => Object.assign(config, original));

  const challenges = new Map();
  t.mock.method(GoogleChallenge, 'create', async ({ _id, expiresAt }) => {
    challenges.set(_id, expiresAt);
  });
  t.mock.method(GoogleChallenge, 'findOneAndDelete', async ({ _id, expiresAt: { $gt } }) => {
    if (challenges.get(_id) > $gt) return challenges.delete(_id);
    return null;
  });
  let user;
  const oldAccount = new User({
    username: 'old_racer',
    email: 'password-racer@example.com',
    passwordHash: 'fixture-password-hash',
    tokenVersion: 2,
  });
  t.mock.method(
    User,
    'findOne',
    async ({ googleSub }) =>
      [user, oldAccount].find((candidate) => candidate?.googleSub === googleSub) ?? null,
  );
  t.mock.method(User, 'exists', async ({ email }) => email === oldAccount.email);
  t.mock.method(User, 'findById', async (id) =>
    id === String(oldAccount._id) ? oldAccount : null,
  );
  t.mock.method(User, 'findOneAndUpdate', async (filter, changes) => {
    assert.equal(String(filter._id), String(oldAccount._id));
    assert.equal(filter.tokenVersion, oldAccount.tokenVersion);
    if (filter.email !== oldAccount.email) return null;
    if (oldAccount.googleSub && oldAccount.googleSub !== changes.$set.googleSub) return null;
    oldAccount.googleSub = changes.$set.googleSub;
    return oldAccount;
  });
  t.mock.method(User, 'create', async (data) => {
    user = new User(data);
    await user.validate();
    return user;
  });

  let profile;
  t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({ idToken, audience }) => {
    assert.equal(audience, config.googleClientId);
    if (idToken !== 'verified-by-provider') throw new Error('Signature failed');
    return { getPayload: () => profile };
  });
  const app = express();
  app.use(express.json());
  googleAuth(app, (_req, _res, next) => next());
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  async function post(path, body = {}, token) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/auth/google${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  }
  const credential = { credential: 'verified-by-provider' };
  assert.equal((await post('', { credential: 'invalid' })).status, 401);
  let challenge = (await post('/challenge')).data.data;
  profile = {
    sub: 'google-racer-1',
    email: 'Racer@example.com',
    email_verified: true,
    nonce: challenge.nonce,
  };

  const signedIn = await post('', credential);
  assert.equal(signedIn.status, 200);
  assert.equal(jwt.verify(signedIn.data.data.token, config.secret).id, String(user._id));
  assert.equal(user.email, 'racer@example.com');
  assert.equal((await post('', credential)).data.error.code, 'GOOGLE_CHALLENGE_EXPIRED');

  challenge = (await post('/challenge')).data.data;
  profile = { ...profile, nonce: challenge.nonce };
  assert.equal((await post('', credential)).data.data.user.id, String(user._id));

  challenge = (await post('/challenge')).data.data;
  profile = {
    ...profile,
    sub: 'other-id',
    email: 'password-racer@example.com',
    nonce: challenge.nonce,
  };
  assert.equal((await post('', credential)).data.error.code, 'GOOGLE_LINK_REQUIRED');
  const oldSession = tokenFor(oldAccount);
  assert.equal((await post('/link', credential)).status, 401);
  assert.equal(
    (await post('/link', credential, oldSession)).data.error.code,
    'GOOGLE_CHALLENGE_EXPIRED',
  );
  challenge = (await post('/challenge')).data.data;
  profile = { ...profile, nonce: challenge.nonce, email: 'different@example.com' };
  assert.equal(
    (await post('/link', credential, oldSession)).data.error.code,
    'GOOGLE_ACCOUNT_CONFLICT',
  );
  assert.equal(oldAccount.googleSub, undefined);
  challenge = (await post('/challenge')).data.data;
  profile = { ...profile, nonce: challenge.nonce, email: oldAccount.email };
  const linked = await post('/link', credential, oldSession);
  assert.equal(linked.status, 200);
  assert.equal(linked.data.data.id, String(oldAccount._id));
  assert.equal(linked.data.data.googleLinked, true);
  assert.equal(linked.data.data.username, oldAccount.username);
  assert.equal(
    (await post('/link', credential, oldSession)).data.error.code,
    'GOOGLE_CHALLENGE_EXPIRED',
  );
  challenge = (await post('/challenge')).data.data;
  profile = { ...profile, nonce: challenge.nonce };
  const returning = await post('', credential);
  const returningSession = jwt.verify(returning.data.data.token, config.secret);
  assert.equal(returningSession.id, String(oldAccount._id));
  assert.equal(returningSession.v, 2);
  challenge = (await post('/challenge')).data.data;
  profile = { ...profile, nonce: challenge.nonce, sub: 'some-other-google-id' };
  assert.equal(
    (await post('/link', credential, oldSession)).data.error.code,
    'GOOGLE_ACCOUNT_CONFLICT',
  );
});
