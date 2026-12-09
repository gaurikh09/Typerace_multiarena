import React from 'react';

export default function Speedometer({ wpm = 0, max = 180 }) {
  const clamped = Math.max(0, Math.min(max, Number(wpm || 0)));
  const ratio = clamped / max;
  const radius = 38;
  const circumference = Math.PI * radius; // semicircle arc
  const dashOffset = circumference * (1 - ratio);

  return (
    <div className="speedometer" aria-label={`Speed ${Math.round(wpm)} words per minute`}>
      <svg viewBox="0 0 96 58" className="speedometer-svg" aria-hidden="true">
        <path
          d="M 10 50 A 38 38 0 0 1 86 50"
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M 10 50 A 38 38 0 0 1 86 50"
          fill="none"
          stroke={ratio > 0.72 ? '#00D9FF' : 'var(--accent)'}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 0.16s ease-out, stroke 0.2s ease' }}
        />
      </svg>
      <div className="speedometer-readout">
        <strong className="numeric">{Math.round(wpm)}</strong>
        <span>WPM</span>
      </div>
    </div>
  );
}
