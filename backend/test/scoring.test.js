import test from 'node:test';
import assert from 'node:assert/strict';
import { reconstruct, analyse } from '../src/services/scoring.js';
test('matches the 230-character, 40.6-second example in the brief', () => {
  const text = 'a'.repeat(230);
  const keys = [];
  for (let i = 0; i < 230; i++) {
    if (i < 9) {
      keys.push({ k: 'x', t: 200 + i * 100 }, { k: 'Backspace', t: 230 + i * 100 });
    }
    keys.push({ k: 'a', t: 250 + i * 170 });
  }
  const r = reconstruct(text, keys, 40600);
  assert.equal(r.netWpm, 68);
  assert.equal(r.acc, 96.2);
  assert.equal(r.totalKeystrokes, 239);
  assert.equal(r.uncorrectedErrors, 0);
});
test('error stop requires backspace and keeps corrected errors in accuracy', () => {
  const keys = [
    { k: 'x', t: 200 },
    { k: 'a', t: 350 },
    { k: 'Backspace', t: 500 },
    { k: 'a', t: 650 },
    { k: 'b', t: 800 },
  ];
  const r = reconstruct('ab', keys);
  assert.equal(r.typed, 'ab');
  assert.equal(r.totalKeystrokes, 4);
  assert.equal(r.acc, 50);
  assert.equal(r.finishT, 800);
  assert.equal(r.keyStats.a.errors, 2);
});
test('unfinished errors reduce net WPM; backspace at start is harmless', () => {
  const r = reconstruct(
    'abc',
    [
      { k: 'Backspace', t: 100 },
      { k: 'a', t: 200 },
      { k: 'x', t: 1000 },
    ],
    60000,
  );
  assert.equal(r.typed, 'ax');
  assert.equal(r.pos, 1);
  assert.equal(r.netWpm, 0);
  assert.equal(r.acc, 50);
});
test('an empty run is finite and cannot invent progress', () => {
  const r = reconstruct('abc', [], 120000);
  assert.equal(r.pos, 0);
  assert.equal(r.netWpm, 0);
  assert.ok(Number.isFinite(r.acc));
});
test('400 WPM bot is hard flagged', () => {
  const keys = Array.from({ length: 100 }, (_, i) => ({ k: 'a', t: 50 + i * 30 }));
  const r = reconstruct('a'.repeat(100), keys);
  const a = analyse(keys, r);
  assert.ok(a.flagged);
  assert.ok(a.reasons.includes('SPEED_CEILING'));
  assert.ok(a.reasons.includes('LOW_VARIANCE'));
});
test('low variance alone is a weak signal, not an automatic ban', () => {
  const keys = Array.from({ length: 80 }, (_, i) => ({ k: 'a', t: 350 + i * 150 }));
  const a = analyse(keys, reconstruct('a'.repeat(80), keys));
  assert.equal(a.flagged, false);
  assert.equal(a.score, 0.6);
  assert.ok(analyse(keys, reconstruct('a'.repeat(80), keys), { blurProgress: true }).flagged);
});
test('paste and timestamp tampering hard flag; focus loss alone does not', () => {
  const keys = [{ k: 'a', t: 500 }];
  const r = reconstruct('a', keys, 1000);
  assert.ok(analyse(keys, r, { paste: true }).flagged);
  assert.ok(analyse(keys, r, { clock: true }).flagged);
  assert.equal(analyse(keys, r, { blurProgress: true }).flagged, false);
});
test('human rhythm is not flagged', () => {
  let t = 300;
  const keys = Array.from({ length: 120 }, (_, i) => {
    t += 95 + ((i * 37) % 140);
    return { k: 'a', t };
  });
  assert.equal(analyse(keys, reconstruct('a'.repeat(120), keys)).flagged, false);
});
