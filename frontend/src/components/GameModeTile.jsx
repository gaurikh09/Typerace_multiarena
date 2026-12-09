import React from 'react';
import { ArrowUpRight } from 'lucide-react';

export default function GameModeTile({
  badge,
  title,
  description,
  icon: Icon,
  accent = 'yellow',
  onClick,
  disabled = false,
}) {
  return (
    <button
      type="button"
      className={`game-mode-tile accent-${accent}`}
      onClick={onClick}
      disabled={disabled}
    >
      <div className="tile-top">
        <span className="tile-badge">{badge}</span>
        <span className="tile-icon">
          <Icon size={18} />
        </span>
      </div>
      <div className="tile-body">
        <strong>{title}</strong>
        <small>{description}</small>
      </div>
      <span className="tile-cta">
        ENTER <ArrowUpRight size={14} />
      </span>
    </button>
  );
}
