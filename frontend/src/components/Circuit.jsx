import React from 'react';
import { Flag } from 'lucide-react';
import { Car } from '../components.jsx';

const showcase = [
  { userId: 'you', label: 'you', pos: 74, wpm: 94, color: 'var(--accent)', you: true },
  { userId: 'neha', label: 'neha', pos: 64, wpm: 88, color: '#38bdf8' },
  { userId: 'arjun', label: 'arjun', pos: 52, wpm: 79, color: '#a78bfa' },
  { userId: 'ghost', label: 'ghost', pos: 68, wpm: 90, color: '#34d399', ghost: true },
];

export default function Circuit() {
  return (
    <div
      className="arcade-preview"
      role="img"
      aria-label="Live arcade race track preview showing four racing lanes"
    >
      <div className="arcade-preview-head">
        <span>LIVE TRACK PREVIEW</span>
        <strong>SECTOR 2 / 3</strong>
      </div>
      <div className="arcade-preview-lanes">
        {showcase.map((lane) => (
          <div key={lane.userId} className={lane.you ? 'preview-lane you' : 'preview-lane'}>
            <span className="preview-racer">{lane.label}</span>
            <div className="preview-road">
              <div
                className="preview-car"
                style={{ transform: `translateX(${lane.pos}%)`, width: '100%' }}
              >
                <Car color={lane.color} ghost={lane.ghost} />
              </div>
              <Flag size={13} className="finish-flag" />
            </div>
            <span className="preview-wpm">{lane.wpm}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
