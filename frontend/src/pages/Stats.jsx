import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowUpRight,
  Trophy,
  Activity,
  Target,
  Flag,
  ChevronLeft,
  ChevronRight,
  Medal,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useApp, useData, number, shortMode } from '../lib.jsx';
import { PageHeading, Loading, ErrorState, Empty, Car } from '../components.jsx';
import DriverCard from '../components/DriverCard.jsx';
import KeyboardHeatmap from '../components/KeyboardHeatmap.jsx';
import { OPPONENT_COLORS } from '../utils/ranks.js';

export function Leaderboard() {
  const { session, settings } = useApp();
  const [period, setPeriod] = useState('daily'),
    [mode, setMode] = useState('all'),
    [page, setPage] = useState(1);

  const board = useData(
    `/leaderboard?period=${period}${mode === 'all' ? '' : '&mode=' + mode}&page=${page}`,
  );
  const own = useData(
    session && session.user.role !== 'GUEST'
      ? `/leaderboard?period=${period}${mode === 'all' ? '' : '&mode=' + mode}&limit=100`
      : null,
  );
  const mine = own.data?.items.find((p) => p.userId === session?.user.id);

  const topThree = page === 1 && board.data?.items.length ? board.data.items.slice(0, 3) : [];
  const podiumOrder =
    topThree.length >= 3
      ? [topThree[1], topThree[0], topThree[2]]
      : topThree.length === 2
        ? [topThree[1], topThree[0]]
        : topThree;

  return (
    <div className="page">
      <PageHeading
        eyebrow="HALL OF SPEED · SERVER-VERIFIED RANKINGS"
        title="The pace setters."
        description="Every rank is earned exclusively in verified multiplayer races with at least 10 completed runs."
      >
        <div className="outline-stamp">
          <Trophy size={22} />
          <span>
            ANTI-CHEAT
            <br />
            PROTECTED
          </span>
        </div>
      </PageHeading>

      {/* Top 3 Esports Podium */}
      {podiumOrder.length > 0 && (
        <section className="hall-podium" aria-label="Top three drivers">
          {podiumOrder.map((p) => {
            const isYou = p.userId === session?.user.id;
            const color = isYou
              ? settings.carColor || '#FACC15'
              : p.rank === 1
                ? '#FACC15'
                : p.rank === 2
                  ? '#CBD5E1'
                  : '#FB923C';
            return (
              <Link
                to={'/u/' + p.username}
                key={p.userId}
                className={`hall-podium-card rank-${p.rank}${isYou ? ' is-you' : ''}`}
              >
                <div className="hall-rank-head">
                  <span className="hall-medal">
                    <Medal size={16} /> P{p.rank}
                  </span>
                  <span className="small-label">{shortMode[p.mode]}</span>
                </div>
                <div className="hall-car-stage">
                  <Car color={color} />
                </div>
                <strong className="hall-driver">
                  {p.username}
                  {isYou && <span className="you-badge">YOU</span>}
                </strong>
                <div className="hall-stats-row">
                  <span className="hall-wpm numeric">{number(p.netWpm)} WPM</span>
                  <span className="muted small-text">{number(p.acc)}% acc · {p.races} races</span>
                </div>
              </Link>
            );
          })}
        </section>
      )}

      <section className="panel">
        <div className="board-controls">
          <div className="tabs">
            {[
              ['daily', 'Today'],
              ['weekly', 'This week'],
              ['all-time', 'All time'],
            ].map(([id, label]) => (
              <button
                className={period === id ? 'active' : ''}
                onClick={() => {
                  setPeriod(id);
                  setPage(1);
                }}
                key={id}
              >
                {label}
              </button>
            ))}
          </div>
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              setPage(1);
            }}
            aria-label="Filter leaderboard mode"
          >
            <option value="all">All text modes</option>
            {Object.entries(shortMode).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {board.loading ? (
          <Loading />
        ) : board.error ? (
          <ErrorState message={board.error} retry={board.reload} />
        ) : !board.data.items.length ? (
          <Empty
            title="A fresh board. Make your mark."
            description="Complete 10 verified multiplayer races to qualify."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="leader-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Driver</th>
                    <th>Best WPM</th>
                    <th>Accuracy</th>
                    <th>Mode</th>
                    <th>Races</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {board.data.items.map((p, i) => (
                    <tr className={p.userId === session?.user.id ? 'self-row' : ''} key={p.userId}>
                      <td>
                        <span className={'rank ' + (p.rank === 1 ? 'first' : '')}>
                          P{p.rank}
                        </span>
                      </td>
                      <td>
                        <Link to={'/u/' + p.username} className="table-racer">
                          <span
                            className="avatar small"
                            style={{
                              borderColor: OPPONENT_COLORS[i % OPPONENT_COLORS.length],
                              color: OPPONENT_COLORS[i % OPPONENT_COLORS.length],
                            }}
                          >
                            {p.username[0]}
                          </span>
                          {p.username}
                          {p.userId === session?.user.id && <span className="you-badge">YOU</span>}
                        </Link>
                      </td>
                      <td className="numeric accent">{number(p.netWpm)}</td>
                      <td className="numeric">{number(p.acc)}%</td>
                      <td>{shortMode[p.mode]}</td>
                      <td className="numeric">{p.races}</td>
                      <td>
                        <Link to={'/u/' + p.username} aria-label={'View ' + p.username}>
                          <ArrowUpRight size={17} />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} total={board.data.totalPages} onChange={setPage} />
          </>
        )}
        {mine && (
          <div className="pinned-rank">
            <span>Your standing</span>
            <strong className="numeric">P{mine.rank}</strong>
            <span>{mine.username}</span>
            <span className="accent numeric">{number(mine.netWpm)} WPM</span>
          </div>
        )}
        <div className="panel-explainer">
          <span className="status-dot" />
          10 completed, unflagged multiplayer races required to qualify. Practice & guest runs are
          excluded. Daily resets at 00:00 UTC.
        </div>
      </section>
    </div>
  );
}

export function Pagination({ page, total, onChange }) {
  if (total <= 1) return null;
  return (
    <div className="pagination">
      <button
        className="icon-button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ChevronLeft size={17} />
      </button>
      <span>
        Page {page} of {total}
      </span>
      <button
        className="icon-button"
        onClick={() => onChange(page + 1)}
        disabled={page >= total}
        aria-label="Next page"
      >
        <ChevronRight size={17} />
      </button>
    </div>
  );
}

export function Profile() {
  const { username } = useParams();
  const { session, settings } = useApp();
  const [page, setPage] = useState(1);
  const profile = useData('/users/' + username + '/stats?page=' + page);
  const self = session?.user.username === username;
  const weak = useData(self ? '/users/me/weak-keys' : null, { token: session?.token });

  if (profile.loading && !profile.data)
    return (
      <div className="page">
        <Loading />
      </div>
    );
  if (profile.error)
    return (
      <div className="page">
        <ErrorState message={profile.error} retry={profile.reload} />
      </div>
    );
  if (!profile.data) return null;

  const { stats, trend, history } = profile.data;

  return (
    <div className="page">
      <PageHeading
        eyebrow="DRIVER CAREER · VERIFIED TELEMETRY"
        title={username + '’s telemetry.'}
        description={
          self
            ? 'Your official career license, speed progression, and key-by-key diagnostics.'
            : 'Verified performance metrics and race history.'
        }
      >
        <Link to="/practice" className="button primary small">
          Enter Training Garage <ArrowUpRight size={16} />
        </Link>
      </PageHeading>

      <DriverCard
        username={username}
        stats={stats}
        carColor={self ? settings.carColor || '#FACC15' : '#00D9FF'}
        isSelf={self}
      />

      <div className="stat-grid">
        {[
          [Activity, stats.avgWpm, 'Average WPM'],
          [Trophy, stats.bestWpm, 'Personal best'],
          [Target, stats.avgAcc + '%', 'Average accuracy'],
          [Flag, stats.races, 'Races completed'],
        ].map(([Icon, value, label]) => (
          <section className="panel stat-card" key={label}>
            <span>
              <Icon size={17} />
              {label}
            </span>
            <strong>{value}</strong>
            <small>
              {label === 'Races completed' ? 'Including practice' : 'Verified runs only'}
            </small>
          </section>
        ))}
      </div>

      <section className="panel trend-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">TELEMETRY PROGRESSION</div>
            <h2>Speed & accuracy trend</h2>
          </div>
          <div className="chart-legend">
            <span>● WPM</span>
            <span>● Accuracy</span>
          </div>
        </div>
        {trend.length ? (
          <div
            className="profile-chart"
            role="img"
            aria-label="Recent words per minute and accuracy trends"
          >
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={trend} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(d) =>
                    new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
                  }
                  tick={{ fill: 'var(--muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={50}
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
                  labelFormatter={(d) => new Date(d).toLocaleString()}
                />
                <Line
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="wpm"
                  name="WPM"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  dot={trend.length === 1}
                />
                <Line
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="accuracy"
                  name="Accuracy (%)"
                  stroke="var(--chart-secondary)"
                  strokeWidth={2}
                  dot={trend.length === 1}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <Empty
            title="Your first line starts with a run."
            description="Finish a race to start your telemetry trend."
          />
        )}
      </section>

      {self && (
        <section className="panel keyboard-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">KEYSTROKE DIAGNOSTIC TOOL</div>
              <h2>Weak-keys heatmap</h2>
            </div>
            <span className="muted small-text">Brighter red = higher error rate</span>
          </div>
          {weak.loading ? (
            <Loading />
          ) : weak.error ? (
            <ErrorState message={weak.error} retry={weak.reload} />
          ) : (
            <KeyboardHeatmap data={weak.data || {}} />
          )}
        </section>
      )}

      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">CHRONOLOGICAL LOG</div>
            <h2>Recent races</h2>
          </div>
          <span className="muted small-text">{history.total} runs</span>
        </div>
        {!history.items.length ? (
          <Empty title="Your track is still fresh." />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Mode</th>
                    <th>WPM</th>
                    <th>Accuracy</th>
                    <th>Time</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.items.map((r) => (
                    <tr key={r.raceId}>
                      <td>
                        {new Date(r.date).toLocaleDateString(undefined, {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </td>
                      <td>
                        {shortMode[r.mode]}
                        {r.practice && <span className="you-badge">SOLO</span>}
                      </td>
                      <td className="numeric">{number(r.netWpm)}</td>
                      <td className="numeric">{number(r.acc)}%</td>
                      <td className="numeric">{(r.timeMs / 1000).toFixed(1)}s</td>
                      <td>
                        <span
                          className={
                            r.flagged ? 'badge danger' : r.dnf ? 'badge' : 'badge verified'
                          }
                        >
                          {r.dnf ? 'DNF' : r.flagged ? 'In review' : 'Verified'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} total={history.totalPages} onChange={setPage} />
          </>
        )}
      </section>
    </div>
  );
}
