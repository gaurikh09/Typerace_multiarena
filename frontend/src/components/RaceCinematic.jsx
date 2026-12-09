import React, { useEffect, useState } from 'react';
import { alpineChapters } from '../utils/alpineChapters.js';

const scene = alpineChapters.find((chapter) => chapter.id === 'finish');

export default function RaceCinematic({ finished, enabled, reducedMotion }) {
  const [dismissedStill, setDismissedStill] = useState(false);
  useEffect(() => {
    if (!enabled || !finished || !reducedMotion) return;
    const timer = window.setTimeout(() => setDismissedStill(true), scene.duration);
    return () => window.clearTimeout(timer);
  }, [enabled, finished, reducedMotion]);

  if (!enabled) return null;
  const source = '/cinematics/' + (reducedMotion ? scene.still : scene.image);
  return (
    <>
      <link rel="prefetch" as="image" href={source} />
      {finished && (!reducedMotion || !dismissedStill) && (
        <div
          className="race-film race-film-finish"
          data-scene="finish"
          data-still={reducedMotion || undefined}
          style={{ '--shot-duration': scene.duration + 'ms' }}
          aria-hidden="true"
        >
          <img src={source} alt="" />
          <span>{scene.name}</span>
        </div>
      )}
    </>
  );
}
