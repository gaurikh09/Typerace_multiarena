import { once } from 'node:events';
import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import { config } from '../src/config.js';
import { errorHandler } from '../src/middleware.js';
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
  t.mock.method(User, 'findOne', async ({ googleSub }) =>
    user?.googleSub === googleSub ? user : null,
  );
  t.mock.method(User, 'exists', async ({ email }) => email === 'password-racer@example.com');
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
  async function post(path, body = {}) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/auth/google${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
  assert.equal((await post('', credential)).data.error.code, 'ACCOUNT_EXISTS');
});
