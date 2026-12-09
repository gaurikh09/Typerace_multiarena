import React, { useEffect, useRef } from 'react';
import { Flag, WifiOff, Ghost } from 'lucide-react';
import { Car } from '../components.jsx';
import { OPPONENT_COLORS } from '../utils/ranks.js';
import { carPosition } from '../utils/carMotion.js';

function MovingCar({ ratio, motion, length, color, ghost }) {
  const car = useRef();
  useEffect(() => {
    if (!motion) return;
    let request;
    const element = car.current;
    function move(now) {
      const progress = Math.max(
        0,
        Math.min(1 - 0.12 / length, carPosition(motion.current, now) / length),
      );
      element.style.setProperty('--live-progress', progress);
      request = requestAnimationFrame(move);
    }
    request = requestAnimationFrame(move);
    return () => {
      cancelAnimationFrame(request);
      element.style.removeProperty('--live-progress');
    };
  }, [motion, length]);

  return (
    <div
      className="moving-car"
      style={{ '--track-progress': ratio, transition: motion ? 'none' : undefined }}
      ref={car}
    >
      <Car color={color} ghost={ghost} />
    </div>
  );
}

export default function RaceTrackFallback({
  lanes = [],
  self,
  length = 1,
  carColor = '#FACC15',
  localMotion,
  reducedMotion,
}) {
  return (
    <div className="track-fallback-circuit" role="region" aria-label="2.5D race circuit">
      <div className="track-curb top" aria-hidden="true" />
      <div className="track-fallback-lanes">
        <div className="finish-line-strip" aria-hidden="true" />
        {lanes.map((p, i) => {
          const isYou = p.userId === self;
          const rawRatio = Math.max(0, Math.min(1, (p.pos || 0) / Math.max(1, length)));
          const motion = isYou && !p.done && localMotion;
          const ratio =
            p.done && !p.dnf
              ? 1
              : motion && reducedMotion
                ? motion.current.position / length
                : Math.min(0.985, rawRatio);
          const color = p.ghost
            ? '#00D9FF'
            : isYou
              ? carColor
              : OPPONENT_COLORS[i % OPPONENT_COLORS.length];

          return (
            <div
              className={
                'track-lane fallback-lane' +
                (isYou ? ' you' : '') +
                (p.ghost ? ' ghost-lane' : '') +
                (p.dnf ? ' dnf-lane' : '')
              }
              key={p.userId}
            >
              <div className="lane-name">
                <span className="lane-index">P{i + 1}</span>
                <div>
                  <strong>
                    {p.ghost ? 'Ghost' : p.username}
                    {isYou && <small>YOU</small>}
                  </strong>
                  <span>
                    {p.ghost ? (
                      <>
                        <Ghost size={11} /> {Math.round(p.wpm || 0)} WPM replay
                      </>
                    ) : p.dnf ? (
                      'DNF'
                    ) : p.connected === false ? (
                      <>
                        <WifiOff size={11} /> Reconnecting…
                      </>
                    ) : p.done ? (
                      `Finished #${p.place}`
                    ) : p.pos ? (
                      'Racing'
                    ) : (
                      'Grid ready'
                    )}
                  </span>
                </div>
              </div>

              <div className="lane-road" aria-label={p.username + ' track position'}>
                <div className="asphalt-dashes" aria-hidden="true" />
                <div className="moving-car-track" style={{ containerType: 'inline-size' }}>
                  <MovingCar
                    ratio={ratio}
                    motion={reducedMotion ? null : motion}
                    length={Math.max(1, length)}
                    color={color}
                    ghost={p.ghost}
                  />
                </div>
                <Flag className="finish-flag" size={15} />
              </div>

              <div className="lane-wpm">
                {Math.round(p.wpm || 0)}
                <small>{p.done ? 'FINAL' : 'WPM'}</small>
              </div>
            </div>
          );
        })}
      </div>
      <div className="track-curb bottom" aria-hidden="true" />
    </div>
  );
}
