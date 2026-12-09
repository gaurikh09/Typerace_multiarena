export const CAR_LIVERIES = [
  { id: 'racing-yellow', name: 'Apex Yellow', hex: '#FACC15', minRaces: 0 },
  { id: 'electric-cyan', name: 'Volt Cyan', hex: '#00D9FF', minRaces: 0 },
  { id: 'nitro-violet', name: 'Nitro Violet', hex: '#8B5CF6', minRaces: 0 },
  { id: 'emerald-gt', name: 'Track Emerald', hex: '#22C55E', minRaces: 5 },
  { id: 'crimson-gt', name: 'Redline Crimson', hex: '#F43F5E', minRaces: 15 },
  { id: 'titanium-white', name: 'Carbon Frost', hex: '#E8EAF0', minRaces: 25 },
];

export const OPPONENT_COLORS = [
  '#00D9FF',
  '#8B5CF6',
  '#22C55E',
  '#FB923C',
  '#EC4899',
  '#38BDF8',
  '#A3E635',
];

/**
 * Derives a real driver tier solely from verified server statistics.
 */
export function getDriverTier(stats = {}) {
  const bestWpm = Number(stats.bestWpm || 0);
  const races = Number(stats.races || 0);
  if (bestWpm >= 130 && races >= 25) return { title: 'Grandmaster', badge: 'TIER S', color: '#FACC15' };
  if (bestWpm >= 100 && races >= 15) return { title: 'Apex Pro', badge: 'TIER A', color: '#00D9FF' };
  if (bestWpm >= 75 && races >= 10) return { title: 'Track Specialist', badge: 'TIER B', color: '#8B5CF6' };
  if (bestWpm >= 50 && races >= 3) return { title: 'Street Racer', badge: 'TIER C', color: '#22C55E' };
  return { title: 'Grid Rookie', badge: 'ROOKIE', color: '#949BA8' };
}

/**
 * Computes real earned career milestones strictly from verified server data.
 */
export function getCareerMilestones(stats = {}) {
  const races = Number(stats.races || 0);
  const bestWpm = Number(stats.bestWpm || 0);
  const avgAcc = Number(stats.avgAcc || 0);
  const wins = Number(stats.wins || 0);

  return [
    { id: 'first-grid', label: 'First Checkered Flag', detail: 'Complete 1 verified run', unlocked: races >= 1 },
    { id: 'qualified', label: 'Hall of Speed Qualifier', detail: '10+ completed races', unlocked: races >= 10 },
    { id: 'podium-winner', label: 'Race Winner', detail: 'Win a multiplayer race', unlocked: wins >= 1 },
    { id: 'century-club', label: '100 WPM Club', detail: 'Reach 100+ verified WPM', unlocked: bestWpm >= 100 },
    { id: 'precision', label: 'Precision Driver', detail: '98%+ average accuracy', unlocked: races >= 3 && avgAcc >= 98 },
    { id: 'veteran', label: '25-Race Veteran', detail: 'Complete 25 runs', unlocked: races >= 25 },
  ];
}
