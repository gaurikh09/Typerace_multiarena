import React, { lazy, memo, Suspense, useState } from 'react';
import { Mountain, Video } from 'lucide-react';
import { useApp } from '../lib.jsx';
import RaceTrackFallback from './RaceTrackFallback.jsx';
import { hasWebGLSupport } from '../utils/webgl.js';

const RaceTrack3D = lazy(() => import('./three/RaceTrack3D.jsx'));

const Track = memo(function Track({
  players = [],
  self,
  length = 1,
  ghost,
  ghostPos = 0,
  phase,
  endurance = false,
  localMotion,
}) {
  const { settings } = useApp();
  const [cameraView, setCameraView] = useState('chase');
  const [alpine, setAlpine] = useState(true);
  const lanes = ghost
    ? [
        ...players,
        { userId: 'ghost', username: ghost.username, pos: ghostPos, wpm: ghost.wpm, ghost: true },
      ]
    : players;
  const mine = players.find((p) => p.userId === self);
  const progress = Math.min(100, Math.round(((mine?.pos || 0) / Math.max(1, length)) * 100));
  const use3D = hasWebGLSupport() && settings.graphicsQuality !== 'low';

  const fallback = (
    <RaceTrackFallback
      lanes={lanes}
      self={self}
      length={length}
      carColor={settings.carColor || '#FACC15'}
      localMotion={localMotion}
      reducedMotion={settings.reducedMotion}
    />
  );

  return (
    <div className="track-wrap">
      <div className="sector-hud">
        <strong>
          {endurance
            ? progress < 33
              ? 'HIGHWAY'
              : progress < 66
                ? 'RIVER BRIDGE'
                : 'DOWNTOWN'
            : alpine
              ? 'ALPINE PASS'
              : 'APEX CIRCUIT'}
        </strong>
        <span>
          {progress >= 100
            ? 'CHEQUERED FLAG'
            : 'SECTOR ' + Math.min(3, 1 + Math.floor((progress * 3) / 100)) + ' / 3'}
        </span>
        <b>{progress}%</b>
        {use3D && !endurance && phase !== 'COUNTDOWN' && phase !== 'FINISHED' && (
          <button
            className="camera-toggle scenery-toggle"
            type="button"
            aria-label="Change race scenery"
            onClick={() => setAlpine((current) => !current)}
          >
            <Mountain size={14} />
            {alpine ? 'Alpine' : 'City'}
          </button>
        )}
        {use3D && phase !== 'COUNTDOWN' && (
          <button
            className="camera-toggle"
            type="button"
            aria-pressed={cameraView === 'wide'}
            onClick={() => setCameraView((view) => (view === 'chase' ? 'wide' : 'chase'))}
          >
            <Video size={15} /> {cameraView === 'chase' ? 'Chase' : 'Trackside'}
          </button>
        )}
      </div>

      {use3D ? (
        <Suspense fallback={fallback}>
          <RaceTrack3D
            lanes={lanes}
            self={self}
            length={length}
            carColor={settings.carColor || '#FACC15'}
            carModel={settings.carModel}
            quality={settings.graphicsQuality}
            reducedMotion={settings.reducedMotion}
            fallback={fallback}
            phase={phase}
            alpine={alpine}
            endurance={endurance}
            localMotion={localMotion}
            cameraView={cameraView}
          />
        </Suspense>
      ) : (
        fallback
      )}

      {/* Compact live racer standings strip beneath 3D scene for instant clarity */}
      {use3D && lanes.length > 0 && (
        <div className="track-standings-strip">
          {[...lanes]
            .sort((a, b) => {
              if (a.done && b.done) return (a.place || 99) - (b.place || 99);
              if (a.done) return -1;
              if (b.done) return 1;
              return (b.pos || 0) - (a.pos || 0);
            })
            .map((p) => (
              <div
                key={p.userId}
                className={
                  'standing-chip' +
                  (p.userId === self ? ' you' : '') +
                  (p.ghost ? ' ghost' : '') +
                  (p.dnf ? ' dnf' : '')
                }
              >
                <span className="standing-pos">
                  {p.ghost ? 'REPLAY' : p.userId === self ? 'YOU' : 'LIVE'}
                </span>
                <span className="standing-name">{p.ghost ? 'Ghost' : p.username}</span>
                <span className="standing-wpm numeric">{Math.round(p.wpm || 0)} WPM</span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
});

export default Track;
