export const alpineChapters = [
  {
    id: 'tunnel',
    name: 'Tunnel exit',
    image: 'alpine-motion-02.webp',
    still: 'alpine-shot-02.webp',
    duration: 2850,
  },
  {
    id: 'mountain',
    name: 'Mountain pass',
    image: 'alpine-motion-03.webp',
    still: 'alpine-shot-03.webp',
    duration: 2850,
  },
  {
    id: 'finish',
    name: 'Finish straight',
    image: 'alpine-motion-04.webp',
    still: 'alpine-shot-04.webp',
    duration: 3100,
  },
];

export function prefersStillCinematics(settings) {
  return (
    settings.reducedMotion ||
    (!settings.animateCinematics && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}
