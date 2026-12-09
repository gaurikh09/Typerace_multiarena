import React from 'react';
import { ShieldCheck, Wifi } from 'lucide-react';

export default function RaceHUD({
  wpm = 0,
  accuracy = 100,
  elapsedSec = 0,
  remainingSec = null,
  progress = 0,
  position = 1,
  totalRacers = 1,
  rtt = null,
  connected = true,
  finishedMessage = '',
}) {
  const sector = progress >= 100 ? 'FIN' : 'S' + Math.min(3, 1 + Math.floor((progress * 3) / 100));
  const displaySec = remainingSec ?? elapsedSec;
  const mins = String(Math.floor(displaySec / 60)).padStart(2, '0');
  const secs = String(displaySec % 60).padStart(2, '0');

  return (
    <div className="live-stats race-hud">
      <div className="hud-metric hud-speed">
        <strong className="numeric">{Math.round(wpm)}</strong>
        <span>WPM</span>
      </div>

      <div className="hud-metric">
        <strong className="numeric">
          {accuracy}
          <small>%</small>
        </strong>
        <span>ACCURACY</span>
      </div>

      <div className="hud-metric">
        <strong className="numeric">
          P{position}
          <small>/{totalRacers}</small>
        </strong>
        <span>POSITION</span>
      </div>

      <div className="hud-metric">
        <strong className="numeric">
          {mins}:{secs}
        </strong>
        <span>{remainingSec === null ? 'RACE TIME' : 'TIME LEFT'}</span>
      </div>

      <div className="hud-metric">
        <strong className="numeric">
          {progress}
          <small>%</small>
        </strong>
        <span>{sector === 'FIN' ? 'FINISHED' : 'PROGRESS'}</span>
      </div>

      <div className="hud-status-group">
        <span className="hud-pill">
          <Wifi size={13} className={connected ? 'text-success' : 'danger-text'} />
          {connected ? `${rtt ?? '…'} ms` : 'Offline'}
        </span>
        <span className="hud-pill verified">
          <ShieldCheck size={13} />
          {finishedMessage || 'Server-verified'}
        </span>
      </div>
    </div>
  );
}
