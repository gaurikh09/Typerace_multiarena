import React from 'react';
import { ShieldCheck, Award } from 'lucide-react';
import { Car } from '../components.jsx';
import { getDriverTier, getCareerMilestones } from '../utils/ranks.js';

export default function DriverCard({ username, stats = {}, carColor = '#FACC15', isSelf = false }) {
  const tier = getDriverTier(stats);
  const milestones = getCareerMilestones(stats);
  const unlockedCount = milestones.filter((m) => m.unlocked).length;

  return (
    <section className="panel driver-card">
      <div className="driver-card-main">
        <div className="driver-identity">
          <span className="driver-avatar" style={{ borderColor: tier.color, color: tier.color }}>
            {username[0]}
          </span>
          <div>
            <div className="driver-badges">
              <span
                className="tier-pill"
                style={{
                  borderColor: tier.color,
                  color: tier.color,
                  background: `color-mix(in srgb, ${tier.color} 14%, transparent)`,
                }}
              >
                {tier.badge} · {tier.title}
              </span>
              {isSelf && <span className="you-badge">YOUR LICENSE</span>}
            </div>
            <h2>{username}</h2>
            <p className="muted small-text">
              <ShieldCheck size={13} /> {stats.races || 0} completed runs · {stats.wins || 0}{' '}
              multiplayer wins
            </p>
          </div>
        </div>

        <div className="driver-car-preview">
          <div className="driver-car-pedestal">
            <Car color={carColor} />
          </div>
          <span className="muted small-text">CHASSIS LIVERY</span>
        </div>
      </div>

      <div className="driver-milestones">
        <div className="milestones-head">
          <span className="eyebrow">
            <Award size={14} /> CAREER MILESTONES ({unlockedCount}/{milestones.length})
          </span>
        </div>
        <div className="milestone-grid">
          {milestones.map((m) => (
            <div key={m.id} className={m.unlocked ? 'milestone unlocked' : 'milestone'}>
              <strong>{m.label}</strong>
              <small>{m.detail}</small>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
