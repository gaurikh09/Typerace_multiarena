const round = (value) => Math.round(value * 10) / 10;
const average = (runs, field) =>
  runs.length ? round(runs.reduce((sum, run) => sum + run[field], 0) / runs.length) : 0;

// Canonical race records are also the session archive: no duplicate result writes.
export function sessionAnalytics(runs) {
  const valid = runs.filter((run) => !run.flagged && !run.dnf);
  const avgWpm = average(valid, 'netWpm');
  const deviation = valid.length
    ? Math.sqrt(valid.reduce((sum, run) => sum + (run.netWpm - avgWpm) ** 2, 0) / valid.length)
    : 0;
  const window = Math.min(5, Math.floor(valid.length / 2));
  const recent = valid.slice(0, window),
    previous = valid.slice(window, window * 2);
  return {
    summary: {
      sessions: runs.length,
      verified: valid.length,
      excluded: runs.length - valid.length,
      avgWpm,
      bestWpm: Math.max(0, ...valid.map((run) => run.netWpm)),
      avgAcc: average(valid, 'acc'),
      minutes: round(valid.reduce((sum, run) => sum + run.timeMs, 0) / 60000),
      consistency:
        valid.length >= 2 && avgWpm > 0
          ? round(Math.max(0, 100 - (deviation / avgWpm) * 100))
          : null,
    },
    improvement: window
      ? {
          window,
          recentWpm: average(recent, 'netWpm'),
          previousWpm: average(previous, 'netWpm'),
          wpmDelta: round(average(recent, 'netWpm') - average(previous, 'netWpm')),
          accuracyDelta: round(average(recent, 'acc') - average(previous, 'acc')),
        }
      : null,
    trend: valid
      .slice(0, 100)
      .reverse()
      .map((run, index) => ({
        raceId: run.raceId,
        date: run.date,
        run: index + 1,
        wpm: run.netWpm,
        accuracy: run.acc,
        mode: run.mode,
      })),
    modes: ['quotes', 'code', 'hinglish', 'numbers']
      .map((mode) => {
        const group = valid.filter((run) => run.mode === mode);
        return {
          mode,
          sessions: group.length,
          wpm: average(group, 'netWpm'),
          accuracy: average(group, 'acc'),
        };
      })
      .filter((group) => group.sessions),
  };
}
