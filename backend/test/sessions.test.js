import test from 'node:test';
import assert from 'node:assert/strict';
import { sessionAnalytics } from '../src/services/sessions.js';
const run = (netWpm, extra = {}) => ({
  raceId: String(netWpm),
  date: new Date(),
  mode: 'quotes',
  netWpm,
  acc: 98,
  timeMs: 60000,
  flagged: false,
  dnf: false,
  ...extra,
});
test('session insights exclude suspicious and unfinished runs without hiding them from history counts', () => {
  const result = sessionAnalytics([
    run(72),
    run(60),
    run(400, { flagged: true }),
    run(0, { dnf: true }),
  ]);
  assert.equal(result.summary.sessions, 4);
  assert.equal(result.summary.verified, 2);
  assert.equal(result.summary.excluded, 2);
  assert.equal(result.summary.avgWpm, 66);
  assert.equal(result.summary.bestWpm, 72);
  assert.equal(result.summary.minutes, 2);
  assert.equal(result.trend.length, 2);
  assert.equal(result.improvement.wpmDelta, 12);
  assert.equal(result.summary.consistency, 90.9);
});
test('recent improvement uses equal, non-overlapping windows of at most five runs', () => {
  const result = sessionAnalytics(Array.from({ length: 12 }, (_, i) => run(100 - i * 2)));
  assert.equal(result.improvement.window, 5);
  assert.equal(result.improvement.recentWpm, 96);
  assert.equal(result.improvement.previousWpm, 86);
  assert.equal(result.improvement.wpmDelta, 10);
});
test('empty and single-run archives have honest insufficient-data states', () => {
  assert.equal(sessionAnalytics([]).improvement, null);
  assert.equal(sessionAnalytics([]).summary.avgWpm, 0);
  assert.equal(sessionAnalytics([run(60)]).summary.consistency, null);
  assert.equal(sessionAnalytics([run(60)]).improvement, null);
});
test('mode averages use matching valid runs and trends are chronological and capped', () => {
  const result = sessionAnalytics([run(80, { mode: 'code' }), run(60), run(40)]);
  assert.equal(result.modes.find((m) => m.mode === 'quotes').wpm, 50);
  assert.equal(result.modes.find((m) => m.mode === 'code').sessions, 1);
  assert.equal(result.trend[0].wpm, 40);
  assert.equal(sessionAnalytics(Array.from({ length: 120 }, () => run(60))).trend.length, 100);
});
