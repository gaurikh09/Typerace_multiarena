import React, { useEffect, useRef } from 'react';
import { ShieldCheck } from 'lucide-react';
import { playCountdownBeep } from '../utils/sound.js';

export default function StartingLights({
  count = 5,
  sound = false,
  reducedMotion = false,
  cinematic = false,
}) {
  const prevCount = useRef(null);

  // 5-pod F1 starting sequence: 5s..1s light up red pods 1..5; 0 triggers green GO!
  const litPods = count > 0 ? Math.min(5, Math.max(1, 6 - count)) : 5;
  const isGo = count <= 0;

  useEffect(() => {
    if (prevCount.current !== count) {
      prevCount.current = count;
      if (count <= 3) {
        playCountdownBeep(sound, count <= 0);
      }
    }
  }, [count, sound]);

  return (
    <div className={'countdown-panel panel' + (isGo ? ' go' : '')} role="status" aria-live="polite">
      {cinematic && (
        <picture
          className="starting-film"
          data-still={reducedMotion || undefined}
          aria-hidden="true"
        >
          <img
            src={
              reducedMotion ? '/cinematics/alpine-poster.webp' : '/cinematics/alpine-launch.webp'
            }
            alt=""
          />
        </picture>
      )}
      <div className="starting-gantry" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => {
          const active = i < litPods;
          return (
            <div key={i} className="gantry-pod">
              <span className={'pod-light' + (isGo ? ' green' : active ? ' red' : '')} />
            </div>
          );
        })}
      </div>

      <span className="eyebrow">SYNCHRONIZED STARTING SEQUENCE</span>
      <strong className="numeric">{count > 0 ? count : 'GO'}</strong>
      <p>{count > 0 ? 'Hold position — hands on home row.' : 'Lights out! Type to launch!'}</p>
      <span className="muted small-text">
        <ShieldCheck size={14} /> Server-clock synchronized start
      </span>
    </div>
  );
}
