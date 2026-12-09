let ctx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) ctx = new AudioCtx();
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export function playKeySound(enabled, blocked = false) {
  if (!enabled) return;
  try {
    const a = getAudioContext();
    if (!a) return;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = blocked ? 'sawtooth' : 'triangle';
    o.connect(g);
    g.connect(a.destination);
    o.frequency.value = blocked ? 145 : 540;
    g.gain.setValueAtTime(0.024, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.028);
    o.start();
    o.stop(a.currentTime + 0.028);
  } catch {
    /* Sound is optional and respects browser autoplay policies. */
  }
}

export function playCountdownBeep(enabled, isGo = false) {
  if (!enabled) return;
  try {
    const a = getAudioContext();
    if (!a) return;
    const now = a.currentTime;
    const freqs = isGo ? [523.25, 659.25, 783.99] : [440];
    freqs.forEach((f) => {
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = isGo ? 'triangle' : 'sine';
      o.frequency.value = f;
      o.connect(g);
      g.connect(a.destination);
      g.gain.setValueAtTime(isGo ? 0.045 : 0.035, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.32 : 0.14));
      o.start(now);
      o.stop(now + (isGo ? 0.32 : 0.14));
    });
  } catch {
    /* Optional sound effect. */
  }
}

export function playFinishChime(enabled, isWinner = false) {
  if (!enabled) return;
  try {
    const a = getAudioContext();
    if (!a) return;
    const now = a.currentTime;
    const notes = isWinner ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    notes.forEach((f, idx) => {
      const o = a.createOscillator();
      const g = a.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(g);
      g.connect(a.destination);
      const t = now + idx * 0.07;
      g.gain.setValueAtTime(0.04, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.start(t);
      o.stop(t + 0.35);
    });
  } catch {
    /* Optional sound effect. */
  }
}
