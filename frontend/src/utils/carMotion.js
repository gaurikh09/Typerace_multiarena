export const COAST_MS = 2500;

export function recordCarStep(motion, position, now) {
  while (motion.steps.length && now - motion.steps[0].time >= COAST_MS) {
    motion.steps.shift();
  }
  const distance = position - motion.position;
  if (distance) motion.steps.push({ time: now, distance });
  motion.position = position;
}

export function carPosition(motion, now) {
  let position = motion.position;
  for (const { time, distance } of motion.steps) {
    const elapsed = Math.max(0, now - time);
    const launch = Math.max(0, 1 - elapsed / 180);
    const coast = Math.max(0, 1 - elapsed / COAST_MS);
    position -= distance * (0.28 * launch ** 2 + 0.72 * coast ** 2);
  }
  return position;
}
