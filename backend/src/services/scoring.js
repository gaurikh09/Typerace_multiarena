// Error-stop replay: a wrong character must be removed before new characters advance.
// Corrected mistakes remain in the accuracy denominator, but not in final buffer WPM.
export function reconstruct(text, keys, timeMs) {
  let typed = '',
    total = 0,
    correct = 0,
    finishT = null;
  const keyStats = {};
  const series = [];
  for (const { k, t } of keys) {
    if (k === 'Backspace') {
      typed = typed.slice(0, -1);
      continue;
    }
    if (k.length !== 1 || typed === text) continue;
    const blocked = typed.length > 0 && typed.at(-1) !== text[typed.length - 1];
    const expected = text[blocked ? typed.length - 1 : typed.length];
    total++;
    const good = !blocked && k === expected;
    if (good) correct++;
    if (expected) {
      keyStats[expected] ??= { presses: 0, errors: 0 };
      keyStats[expected].presses++;
      if (!good) keyStats[expected].errors++;
    }
    if (!blocked) typed += k;
    if (typed === text) finishT = t;
    if (!series.length || t - series.at(-1).t >= 1000)
      series.push({ t, wpm: Math.round(typed.length / 5 / (Math.max(t, 1) / 60000)) });
  }
  const duration = Math.max(timeMs ?? finishT ?? keys.at(-1)?.t ?? 0, 1);
  const minutes = duration / 60000;
  const errors = [...typed].filter((c, i) => c !== text[i]).length;
  const gross = typed.length / 5 / minutes;
  const pos = [...typed].findIndex((c, i) => c !== text[i]);
  return {
    typed,
    pos: pos < 0 ? typed.length : pos,
    typedChars: typed.length,
    correctKeystrokes: correct,
    totalKeystrokes: total,
    uncorrectedErrors: errors,
    finishT,
    grossWpm: Math.round(gross * 10) / 10,
    netWpm: Math.round(Math.max(0, gross - errors / minutes) * 10) / 10,
    acc: total ? Math.round((correct / total) * 1000) / 10 : 100,
    timeMs: duration,
    keyStats,
    wpmSeries: series,
  };
}
export function analyse(keys, result, signals = {}, ceiling = 220) {
  const chars = keys.filter((x) => x.k.length === 1);
  const gaps = chars.slice(1).map((x, i) => x.t - chars[i].t);
  const mean = gaps.reduce((a, b) => a + b, 0) / (gaps.length || 1);
  const sd = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / (gaps.length || 1));
  const reasons = [];
  let score = 0,
    hard = false;
  let left = 0,
    burst = false;
  for (let i = 0; i < chars.length; i++) {
    while (chars[i].t - chars[left].t > 2000) left++;
    if (i - left + 1 > 50) burst = true;
  }
  if (result.netWpm > ceiling || burst) {
    reasons.push('SPEED_CEILING');
    hard = true;
  }
  if (chars.length >= 50 && sd < 12) {
    reasons.push('LOW_VARIANCE');
    score += 0.6;
  }
  const stamps = new Map();
  for (const k of chars) stamps.set(k.t, (stamps.get(k.t) || 0) + 1);
  if (signals.paste || [...stamps.values()].some((x) => x > 20)) {
    reasons.push('PASTE');
    hard = true;
  }
  if (signals.blurProgress) {
    reasons.push('BLUR');
    score += 0.4;
  }
  if (chars.length && chars[0].t < 120) {
    reasons.push('IMPOSSIBLE_FIRST_KEY');
    score += 0.3;
  }
  if (signals.seqGap) {
    reasons.push('SEQ_GAP');
    score += 0.5;
  }
  if (signals.clock) {
    reasons.push('CLOCK_MISMATCH');
    hard = true;
  }
  return {
    flagged: hard || score >= 0.8,
    reasons,
    score: Math.round(score * 10) / 10,
    intervalSd: sd,
  };
}
