import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  Target,
  Timer,
  TrendingUp,
  ArrowUpRight,
  Check,
  X,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import { useApp, useData, number, shortMode } from '../lib.jsx';
import { PageHeading, AccountGate, Loading, ErrorState, Empty } from '../components.jsx';
import { Pagination } from './Stats.jsx';

const tooltip = {
  background: 'var(--surface2)',
  border: '1px solid var(--border-strong)',
  borderRadius: 10,
  fontSize: 12,
};
const tick = { fill: 'var(--muted)', fontSize: 11 };
const when = (date) =>
  new Date(date).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
const signed = (value, suffix = '') => (value > 0 ? '+' : '') + number(value) + suffix;
const valid = (run) => !run.flagged && !run.dnf;

export default function Sessions() {
  const { session, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const [period, setPeriod] = useState('all'),
    [mode, setMode] = useState('all'),
    [type, setType] = useState('all'),
    [page, setPage] = useState(1);
  const [selected, setSelected] = useState(() =>
    /^[a-f\d]{24}$/i.test(params.get('race') || '') ? [params.get('race')] : [],
  );
  const allowed = session && session.user.role !== 'GUEST';
  const archive = useData(
    allowed ? `/users/me/sessions?period=${period}&mode=${mode}&type=${type}&page=${page}` : null,
    { token: session?.token },
  );
  const comparison = useData(
    allowed && selected.length ? '/users/me/sessions/compare?ids=' + selected.join(',') : null,
    { token: session?.token },
  );
  function toggle(id) {
    if (selected.includes(id)) setSelected(selected.filter((value) => value !== id));
    else if (selected.length === 2) toast('Choose up to two runs. Remove one to compare another.');
    else setSelected([...selected, id]);
  }
  function clear() {
    setSelected([]);
    setParams({}, { replace: true });
  }
  function filter(setter, value) {
    setter(value);
    setPage(1);
  }
  const data = archive.data;
  return (
    <div className="page sessions-page">
      <PageHeading
        eyebrow="PERFORMANCE"
        title="Race sessions"
        description="Review completed races and compare speed, accuracy, and typing errors."
      >
        <button
          className="button outline small"
          onClick={() => {
            archive.reload();
            comparison.reload();
          }}
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </PageHeading>
      {!allowed ? (
        <AccountGate
          title="Keep a record of your rhythm."
          description="Sign in to save your race sessions and track speed, accuracy, and consistency over time."
        />
      ) : (
        <>
          <section className="panel session-filters">
            <label>
              Time range
              <select
                aria-label="Session time range"
                value={period}
                onChange={(e) => filter(setPeriod, e.target.value)}
              >
                <option value="all">All time</option>
                <option value="30d">Last 30 days</option>
                <option value="7d">Last 7 days</option>
              </select>
            </label>
            <label>
              Text mode
              <select
                aria-label="Session text mode"
                value={mode}
                onChange={(e) => filter(setMode, e.target.value)}
              >
                <option value="all">All modes</option>
                {Object.entries(shortMode).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Race type
              <select
                aria-label="Session race type"
                value={type}
                onChange={(e) => filter(setType, e.target.value)}
              >
                <option value="all">Practice & multiplayer</option>
                <option value="practice">Practice only</option>
                <option value="multiplayer">Multiplayer only</option>
              </select>
            </label>
            <span className="muted small-text">
              <Check size={14} />
              Runs save automatically after the race ends.
            </span>
          </section>
          {archive.loading ? (
            <Loading label="Finding your saved runs…" />
          ) : archive.error ? (
            <ErrorState message={archive.error} retry={archive.reload} />
          ) : (
            data && (
              <>
                <div className="stat-grid session-stats">
                  {[
                    [
                      Activity,
                      data.summary.avgWpm,
                      'Average WPM',
                      `${data.summary.verified} verified sessions`,
                    ],
                    [
                      Target,
                      data.summary.avgAcc + '%',
                      'Average accuracy',
                      'Corrected mistakes count, too',
                    ],
                    [
                      TrendingUp,
                      data.summary.bestWpm,
                      'Best WPM',
                      data.summary.consistency === null
                        ? 'Complete two verified runs'
                        : `${data.summary.consistency}% speed consistency`,
                    ],
                    [
                      Timer,
                      data.summary.minutes + 'm',
                      'Time on the track',
                      `${data.summary.sessions} saved sessions`,
                    ],
                  ].map(([Icon, value, label, caption]) => (
                    <section className="panel stat-card" key={label}>
                      <span>
                        <Icon size={17} />
                        {label}
                      </span>
                      <strong>{value}</strong>
                      <small>{caption}</small>
                    </section>
                  ))}
                </div>
                <div className="session-insight panel">
                  <TrendingUp size={21} />
                  {data.improvement ? (
                    <div>
                      <strong>
                        {signed(data.improvement.wpmDelta, ' WPM')}{' '}
                        <span>
                          and {signed(data.improvement.accuracyDelta, ' accuracy points')}
                        </span>
                      </strong>
                      <p>
                        Your latest {data.improvement.window} verified{' '}
                        {data.improvement.window === 1 ? 'run' : 'runs'} compared with the previous{' '}
                        {data.improvement.window}. Use the same mode for a clearer comparison.
                      </p>
                    </div>
                  ) : (
                    <div>
                      <strong>Your next run starts the comparison.</strong>
                      <p>
                        Complete at least two verified runs in this view to see your recent
                        improvement.
                      </p>
                    </div>
                  )}
                  {data.summary.excluded > 0 && (
                    <span className="badge">{data.summary.excluded} DNF / in review excluded</span>
                  )}
                </div>
                <div className="session-chart-grid">
                  <section className="panel">
                    <div className="panel-heading">
                      <div>
                        <div className="eyebrow">TRENDS</div>
                        <h2>Speed meets accuracy.</h2>
                      </div>
                    </div>
                    {data.trend.length ? (
                      <>
                        <div
                          className="session-chart"
                          role="img"
                          aria-label="Session speed and accuracy trend"
                        >
                          <ResponsiveContainer width="100%" height={250}>
                            <LineChart data={data.trend} margin={{ right: 8, left: 0 }}>
                              <CartesianGrid stroke="var(--border)" vertical={false} />
                              <XAxis
                                dataKey="run"
                                tick={tick}
                                tickLine={false}
                                axisLine={false}
                                minTickGap={30}
                              />
                              <YAxis
                                yAxisId="wpm"
                                tick={tick}
                                width={35}
                                tickLine={false}
                                axisLine={false}
                              />
                              <YAxis
                                yAxisId="accuracy"
                                orientation="right"
                                domain={[0, 100]}
                                tick={tick}
                                width={32}
                                tickLine={false}
                                axisLine={false}
                              />
                              <Tooltip
                                contentStyle={tooltip}
                                labelFormatter={(_, payload) =>
                                  payload?.[0] ? when(payload[0].payload.date) : ''
                                }
                              />
                              <Legend wrapperStyle={{ fontSize: 10, paddingTop: 12 }} />
                              <Line
                                isAnimationActive={false}
                                yAxisId="wpm"
                                dataKey="wpm"
                                name="WPM"
                                stroke="var(--accent)"
                                strokeWidth={2}
                                dot={data.trend.length === 1}
                              />
                              <Line
                                isAnimationActive={false}
                                yAxisId="accuracy"
                                dataKey="accuracy"
                                name="Accuracy (%)"
                                stroke="var(--chart-secondary)"
                                strokeWidth={2}
                                dot={data.trend.length === 1}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                        <p className="session-chart-note">
                          Last {data.trend.length} verified runs, oldest to newest. Left axis: WPM.
                          Right axis: accuracy.
                        </p>
                      </>
                    ) : (
                      <Empty title="Your first point is one race away." />
                    )}
                  </section>
                  <section className="panel">
                    <div className="panel-heading">
                      <div>
                        <div className="eyebrow">BY MODE</div>
                        <h2>By text mode.</h2>
                      </div>
                    </div>
                    {data.modes.length ? (
                      <>
                        <div
                          className="session-chart"
                          role="img"
                          aria-label="Average typing speed by text mode"
                        >
                          <ResponsiveContainer width="100%" height={250}>
                            <BarChart
                              data={data.modes.map((m) => ({ ...m, label: shortMode[m.mode] }))}
                            >
                              <CartesianGrid stroke="var(--border)" vertical={false} />
                              <XAxis
                                dataKey="label"
                                tick={tick}
                                axisLine={false}
                                tickLine={false}
                              />
                              <YAxis tick={tick} width={32} axisLine={false} tickLine={false} />
                              <Tooltip contentStyle={tooltip} />
                              <Bar
                                isAnimationActive={false}
                                name="Average WPM"
                                dataKey="wpm"
                                fill="var(--accent)"
                                radius={[4, 4, 0, 0]}
                                maxBarSize={40}
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                        <p className="session-chart-note">
                          Mode averages use verified runs matching your filters.
                        </p>
                      </>
                    ) : (
                      <Empty title="Try a new lane." />
                    )}
                  </section>
                </div>
                <section className="panel session-history">
                  <div className="panel-heading">
                    <div>
                      <div className="eyebrow">HISTORY</div>
                      <h2>Every run, remembered.</h2>
                    </div>
                    {selected.length ? (
                      <a className="button outline small" href="#run-comparison">
                        {selected.length === 2 ? 'Compare selected runs' : 'View selected run'}{' '}
                        <ArrowUpRight size={14} />
                      </a>
                    ) : (
                      <span className="muted small-text">Select up to two runs to compare</span>
                    )}
                  </div>
                  {data.history.items.length ? (
                    <>
                      <div className="table-wrap">
                        <table>
                          <thead>
                            <tr>
                              <th>Compare</th>
                              <th>Session</th>
                              <th>Mode</th>
                              <th>WPM</th>
                              <th>Accuracy</th>
                              <th>Duration</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.history.items.map((run) => (
                              <tr
                                key={run.raceId}
                                className={selected.includes(run.raceId) ? 'self-row' : ''}
                              >
                                <td>
                                  <input
                                    className="session-checkbox"
                                    type="checkbox"
                                    checked={selected.includes(run.raceId)}
                                    onChange={() => toggle(run.raceId)}
                                    aria-label={'Compare session ' + run.raceId}
                                  />
                                </td>
                                <td>
                                  <button
                                    className="text-button session-open"
                                    onClick={() => {
                                      setSelected([run.raceId]);
                                      setParams({ race: run.raceId }, { replace: true });
                                    }}
                                  >
                                    {when(run.date)}
                                    <ArrowUpRight size={12} />
                                  </button>
                                  <small className="session-id">
                                    {run.practice ? 'Practice' : 'Multiplayer'} ·{' '}
                                    {run.raceId.slice(-6).toUpperCase()}
                                  </small>
                                </td>
                                <td>{shortMode[run.mode]}</td>
                                <td className="numeric">{number(run.netWpm)}</td>
                                <td>{number(run.acc)}%</td>
                                <td>{(run.timeMs / 1000).toFixed(1)}s</td>
                                <td>
                                  <span
                                    className={
                                      run.flagged
                                        ? 'badge danger'
                                        : run.dnf
                                          ? 'badge'
                                          : 'badge verified'
                                    }
                                  >
                                    {run.dnf ? 'DNF' : run.flagged ? 'In review' : 'Verified'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <Pagination page={page} total={data.history.totalPages} onChange={setPage} />
                    </>
                  ) : (
                    <Empty
                      title="A fresh page in your story."
                      description="No saved sessions match these filters."
                    >
                      <Link to="/practice" className="button primary small">
                        Start a run <ArrowUpRight size={14} />
                      </Link>
                    </Empty>
                  )}
                </section>
              </>
            )
          )}
          {selected.length > 0 && (
            <section className="panel session-comparison" id="run-comparison">
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">RUN COMPARISON</div>
                  <h2>
                    {selected.length === 1
                      ? 'Inside this session.'
                      : 'Two runs. A new perspective.'}
                  </h2>
                </div>
                <button className="text-button" onClick={clear}>
                  <X size={14} />
                  Clear selection
                </button>
              </div>
              {comparison.loading ? (
                <Loading label="Opening your saved sessions…" />
              ) : comparison.error ? (
                <ErrorState message={comparison.error} retry={comparison.reload} />
              ) : (
                comparison.data && <RunComparison runs={comparison.data.items} />
              )}
            </section>
          )}
          <p className="session-footnote">
            Speed consistency measures how closely your WPM values cluster (100% means identical
            speeds). Trends and averages exclude DNF and flagged runs. Different texts and modes
            vary in difficulty.
          </p>
        </>
      )}
    </div>
  );
}

function RunComparison({ runs }) {
  const [a, b] = runs;
  const sameText = b && a.textId === b.textId;
  const timeline = new Map();
  runs.forEach((run, index) => {
    for (const point of run.wpmSeries) {
      const second = Math.round(point.t / 1000);
      timeline.set(second, { ...timeline.get(second), second, ['run' + index]: point.wpm });
    }
  });
  const chart = [...timeline.values()].sort((x, y) => x.second - y.second);
  return (
    <div className="comparison-body">
      <div className="session-run-cards">
        {runs.map((run, index) => (
          <article key={run.raceId} className={'session-run-card run-' + index}>
            <span className="eyebrow">
              RUN {index === 0 ? 'A' : 'B'} / {run.raceId.slice(-6)}
            </span>
            <h3>{when(run.date)}</h3>
            <p>
              {shortMode[run.mode]} · {run.practice ? 'Practice' : 'Multiplayer'} ·{' '}
              {run.dnf ? 'DNF' : run.flagged ? 'In review' : 'Verified'}
            </p>
            <dl>
              <div>
                <dt>Net WPM</dt>
                <dd>{number(run.netWpm)}</dd>
              </div>
              <div>
                <dt>Accuracy</dt>
                <dd>{number(run.acc)}%</dd>
              </div>
              <div>
                <dt>Duration</dt>
                <dd>{(run.timeMs / 1000).toFixed(1)}s</dd>
              </div>
              <div>
                <dt>Character mistakes</dt>
                <dd>{Object.values(run.keyStats).reduce((sum, k) => sum + k.errors, 0)}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
      {b && (
        <div className="comparison-delta">
          <strong>Run B vs Run A</strong>
          <span>{signed(b.netWpm - a.netWpm, ' WPM')}</span>
          <span>{signed(b.acc - a.acc, ' accuracy points')}</span>
          <small>
            {!valid(a) || !valid(b)
              ? 'One or both runs are DNF or under review; interpret these scores with care.'
              : sameText
                ? 'Same text: a direct comparison of your two runs.'
                : 'Different texts: use speed and accuracy as context, not a like-for-like time comparison.'}
          </small>
        </div>
      )}
      {chart.length > 0 && (
        <div
          className="session-chart"
          role="img"
          aria-label="Selected sessions typing speed over elapsed seconds"
        >
          <ResponsiveContainer width="100%" height={230}>
            <LineChart data={chart}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="second"
                type="number"
                domain={['dataMin', 'dataMax']}
                tickFormatter={(value) => value + 's'}
                tick={tick}
                axisLine={false}
                tickLine={false}
              />
              <YAxis tick={tick} width={35} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltip} labelFormatter={(value) => value + ' seconds'} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line
                isAnimationActive={false}
                name="Run A WPM"
                dataKey="run0"
                stroke="var(--accent)"
                dot={false}
                strokeWidth={2}
                connectNulls
              />
              {b && (
                <Line
                  isAnimationActive={false}
                  name="Run B WPM"
                  dataKey="run1"
                  stroke="var(--chart-secondary)"
                  dot={false}
                  strokeWidth={2}
                  connectNulls
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="session-key-insights">
        {runs.map((run, index) => {
          const weak = Object.entries(run.keyStats)
            .filter(([, stat]) => stat.errors > 0)
            .sort((x, y) => y[1].errors / y[1].presses - x[1].errors / x[1].presses)
            .slice(0, 5);
          return (
            <div key={run.raceId}>
              <span className="eyebrow">RUN {index === 0 ? 'A' : 'B'} / KEYS TO PRACTICE</span>
              {weak.length ? (
                <div className="weak-key-list">
                  {weak.map(([key, stat]) => (
                    <span key={key}>
                      <kbd>{key === ' ' ? 'space' : key === '\n' ? 'enter' : key}</kbd>
                      {stat.errors} / {stat.presses} mistakes
                    </span>
                  ))}
                </div>
              ) : (
                <p className="muted small-text">No character mistakes recorded in this run.</p>
              )}
            </div>
          );
        })}
      </div>
      <details className="session-text">
        <summary>View the saved text{b && !sameText ? 's' : ''}</summary>
        {runs
          .filter((run, index) => index === 0 || !sameText)
          .map((run, index) => (
            <div key={run.raceId}>
              <span className="eyebrow">RUN {index === 0 ? 'A' : 'B'}</span>
              <p>{run.text || 'This text is no longer available.'}</p>
            </div>
          ))}
      </details>
    </div>
  );
}
