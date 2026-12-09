import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Flag, ArrowRight, Trophy, Medal, RotateCcw } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useApp, number } from '../lib.jsx';
import { Car } from '../components.jsx';
import { OPPONENT_COLORS } from '../utils/ranks.js';
import { playFinishChime } from '../utils/sound.js';

const CONFETTI_COLORS = ['#FACC15', '#00D9FF', '#22C55E', '#8B5CF6', '#F43F5E'];

function useCountUp(target, duration = 650, disabled = false) {
  const [val, setVal] = useState(disabled ? target : 0);
  useEffect(() => {
    if (disabled) {
      setVal(target);
      return;
    }
    let frame;
    const start = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(target * eased);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, disabled]);
  return val;
}

export function WpmChart({ data }) {
  if (!data?.length) return null;
  return (
    <div className="chart" role="img" aria-label="Words per minute over time">
      <ResponsiveContainer width="100%" height={190}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="resultsWpmFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.34} />
              <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="t"
            tickFormatter={(t) => Math.round(t / 1000) + 's'}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            width={34}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={{
              background: 'var(--surface2)',
              border: '1px solid var(--border-strong)',
              borderRadius: 10,
              fontSize: 12,
            }}
            labelFormatter={(t) => Math.round(t / 1000) + ' seconds'}
          />
          <Area
            dataKey="wpm"
            name="WPM"
            type="monotone"
            stroke="var(--accent)"
            strokeWidth={2.5}
            fill="url(#resultsWpmFill)"
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function Results({
  results,
  self,
  resetSeconds,
  practice,
  onAgain,
  raceId,
  tournamentCode,
  onRejoin,
  rejoining,
}) {
  const { session, setAuthMode, settings } = useApp();
  const mine = results.find((p) => p.userId === self);
  const celebrate = mine && !mine.dnf && !mine.flagged && mine.place === 1;

  const animWpm = useCountUp(mine?.netWpm || 0, 260, settings.reducedMotion);
  const animAcc = useCountUp(mine?.acc || 0, 260, settings.reducedMotion);
  const animTime = useCountUp((mine?.timeMs || 0) / 1000, 260, settings.reducedMotion);

  useEffect(() => {
    if (mine && !mine.flagged) {
      playFinishChime(settings.sound, mine.place === 1);
    }
  }, [mine, settings.sound]);

  const podium = results.filter((p) => !p.dnf).slice(0, 3);
  const podiumOrder =
    podium.length >= 3
      ? [podium[1], podium[0], podium[2]]
      : podium.length === 2
        ? [podium[1], podium[0]]
        : podium;

  return (
    <section className="panel results victory-panel">
      {celebrate && !settings.reducedMotion && (
        <div className="confetti-layer" aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <span
              key={i}
              className="confetti-piece"
              style={{
                left: `${(i * 4.2 + 2) % 98}%`,
                background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                animationDelay: `${(i % 6) * 0.12}s`,
              }}
            />
          ))}
        </div>
      )}

      <div className="panel-heading">
        <div>
          <div className="eyebrow">CHEQUERED FLAG · OFFICIAL CLASSIFICATION</div>
          <h2>
            {mine?.flagged
              ? 'Run held for verification'
              : mine?.place === 1 && !mine.dnf
                ? 'Victory — P1 across the line!'
                : mine?.dnf
                  ? 'Session complete (DNF)'
                  : `Finished P${mine?.place || '—'}`}
          </h2>
        </div>
        <Trophy className="accent" size={28} />
      </div>

      {/* Top 3 Victory Podium Showcase */}
      {podiumOrder.length > 0 && (
        <div className="victory-podium" aria-label="Race podium">
          {podiumOrder.map((r) => {
            const isYou = r.userId === self;
            const color = isYou
              ? settings.carColor || '#FACC15'
              : OPPONENT_COLORS[(r.place || 1) % OPPONENT_COLORS.length];
            return (
              <div
                key={r.userId}
                className={`podium-step place-${r.place}${isYou ? ' is-you' : ''}`}
              >
                <div className="podium-car">
                  <Car color={color} />
                </div>
                <span className="podium-place-tag">P{r.place}</span>
                <strong className="podium-driver">
                  {r.username}
                  {isYou && <span className="you-badge">YOU</span>}
                </strong>
                <span className="podium-score numeric">{number(r.netWpm)} WPM</span>
              </div>
            );
          })}
        </div>
      )}

      {mine && (
        <>
          {!mine.dnf && !mine.flagged && (
            <div className="race-medal">
              <Medal size={18} />
              <strong>
                {mine.acc >= 99
                  ? 'Precision Gold'
                  : mine.acc >= 95
                    ? 'Precision Silver'
                    : 'Finisher Bronze'}
              </strong>
              <span>{number(mine.acc)}% accuracy</span>
            </div>
          )}

          <div className="result-kpis">
            <div>
              <strong>{number(animWpm)}</strong>
              <span>NET WPM</span>
            </div>
            <div>
              <strong>
                {number(animAcc)}
                <small>%</small>
              </strong>
              <span>ACCURACY</span>
            </div>
            <div>
              <strong>
                {animTime.toFixed(1)}
                <small>s</small>
              </strong>
              <span>TIME</span>
            </div>
            <div>
              <strong>{mine.dnf ? 'DNF' : 'P' + mine.place}</strong>
              <span>POSITION</span>
            </div>
          </div>

          {mine.flagged ? (
            <div className="flag-notice">
              <Flag size={16} />
              <div>
                Flagged for review · excluded from verified leaderboards.
                <small>{mine.reasons.join(' · ')}</small>
              </div>
            </div>
          ) : (
            <div className="verified-note">
              <ShieldCheck size={16} />
              Scored and verified by the server
            </div>
          )}

          <WpmChart data={mine.wpmSeries} />
        </>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Place</th>
              <th>Racer</th>
              <th>WPM</th>
              <th>Accuracy</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {results.map((p) => (
              <tr key={p.userId} className={p.userId === self ? 'self-row' : ''}>
                <td className="numeric">
                  {p.dnf ? (
                    '—'
                  ) : (
                    <span className={p.place === 1 ? 'accent' : ''}>
                      {p.place <= 3 ? ['1st', '2nd', '3rd'][p.place - 1] : `#${p.place}`}
                    </span>
                  )}
                </td>
                <td>
                  {p.username}
                  {p.userId === self && <span className="you-badge">YOU</span>}
                </td>
                <td className="numeric">{number(p.netWpm)}</td>
                <td className="numeric">{number(p.acc)}%</td>
                <td>
                  <span className={p.flagged ? 'badge danger' : p.dnf ? 'badge' : 'badge verified'}>
                    {p.dnf ? 'DNF' : p.flagged ? 'In review' : 'Verified'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {session?.user.role === 'GUEST' && (
        <div className="guest-cta">
          <p>
            Good rhythm deserves a record. Create an account to save future races and unlock
            liveries.
          </p>
          <button className="button primary small" onClick={() => setAuthMode('register')}>
            Create account <ArrowRight size={15} />
          </button>
        </div>
      )}

      <div className="results-footer">
        {session && session.user.role !== 'GUEST' && (
          <Link
            to={'/sessions' + (raceId ? '?race=' + raceId : '')}
            className="button outline small"
          >
            View saved session <ArrowRight size={15} />
          </Link>
        )}
        <Link to="/" className="button outline small">
          Return to Garage
        </Link>
        {practice ? (
          <button className="button primary small" onClick={onAgain}>
            <RotateCcw size={15} />
            Another run
          </button>
        ) : onRejoin ? (
          <button className="button primary small" onClick={onRejoin} disabled={rejoining}>
            <RotateCcw size={15} />
            {rejoining ? 'Rejoining…' : 'Rejoin room'}
          </button>
        ) : tournamentCode ? (
          <Link className="button primary small" to={'/tournaments/' + tournamentCode}>
            Back to tournament bracket
          </Link>
        ) : (
          <span className="muted numeric">
            {resetSeconds > 0 ? `Next race in ${resetSeconds}s` : 'Grid ready'}
          </span>
        )}
      </div>
    </section>
  );
}
