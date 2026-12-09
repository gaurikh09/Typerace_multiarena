import React, { useState, useEffect } from 'react';
import { Shield, Play, Pause, Check, X, ArrowRight, RefreshCw } from 'lucide-react';
import { useApp, useData, api, shortMode } from '../lib.jsx';
import { PageHeading, Loading, ErrorState, Empty, AccountGate, Dialog } from '../components.jsx';
import { Pagination } from './Stats.jsx';
function Replay({ flag, close }) {
  const { session } = useApp();
  const replay = useData(`/races/${flag.raceId}/replay/${flag.userId}`, { token: session.token });
  const [position, setPosition] = useState(0),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = useState(1);
  const duration = replay.data?.keys.at(-1)?.t || 1;
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () =>
        setPosition((t) => {
          if (t + 50 * speed >= duration) {
            setPlaying(false);
            return duration;
          }
          return t + 50 * speed;
        }),
      50,
    );
    return () => clearInterval(timer);
  }, [playing, duration, speed]);
  let typed = '';
  for (const key of replay.data?.keys || []) {
    if (key.t > position) break;
    if (key.k === 'Backspace') typed = typed.slice(0, -1);
    else if (!typed || typed.at(-1) === replay.data.text[typed.length - 1]) typed += key.k;
  }
  return (
    <Dialog title="Keystroke replay" close={close}>
      <div className="eyebrow">KEYSTROKE REPLAY / {flag.username}</div>
      <h2>Review the rhythm.</h2>
      <p className="muted">{flag.reasons.join(' · ')}</p>
      {replay.loading ? (
        <Loading />
      ) : replay.error ? (
        <ErrorState message={replay.error} />
      ) : (
        <>
          <div className="replay-text">
            {[...replay.data.text].map((c, i) => (
              <span
                className={i < typed.length ? (typed[i] === c ? 'correct' : 'wrong') : 'pending'}
                key={i}
              >
                {c}
              </span>
            ))}
          </div>
          <div className="replay-controls">
            <button
              className="icon-button"
              onClick={() => {
                if (position >= duration) setPosition(0);
                setPlaying(!playing);
              }}
              aria-label={playing ? 'Pause replay' : 'Play replay'}
            >
              {playing ? <Pause size={20} /> : <Play size={20} />}
            </button>
            <input
              type="range"
              min="0"
              max={duration}
              value={position}
              onChange={(e) => {
                setPlaying(false);
                setPosition(Number(e.target.value));
              }}
              aria-label="Replay position"
            />
            <span>{(position / 1000).toFixed(1)}s</span>
            <select
              aria-label="Replay speed"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
            >
              {[0.25, 0.5, 1, 2, 4].map((s) => (
                <option key={s} value={s}>
                  {s}×
                </option>
              ))}
            </select>
          </div>
          <p className="small-text muted">
            {replay.data.keys.length} keystrokes · original timing preserved
          </p>
        </>
      )}
    </Dialog>
  );
}
export default function Admin() {
  const { session, toast } = useApp();
  const [tab, setTab] = useState('flags'),
    [page, setPage] = useState(1),
    [replaying, setReplaying] = useState(null),
    [busy, setBusy] = useState(''),
    [edit, setEdit] = useState(null);
  const allowed = session?.user.role === 'ADMIN';
  const metrics = useData(allowed ? '/admin/metrics' : null, { token: session?.token });
  const list = useData(allowed && tab !== 'rooms' ? `/admin/${tab}?page=${page}&limit=20` : null, {
    token: session?.token,
  });
  async function action(path, body) {
    setBusy(path);
    try {
      await api(path, { token: session.token, method: 'PATCH', body });
      list.reload();
      metrics.reload();
      toast('Updated.');
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy('');
    }
  }
  if (!allowed)
    return (
      <div className="page narrow">
        <PageHeading eyebrow="ARENA CONTROL" title="Admin access required." />
        <AccountGate
          title="The control room is restricted."
          description="Sign in with an administrator account to manage the arena."
        />
      </div>
    );
  return (
    <div className="page">
      <PageHeading
        eyebrow="RACE CONTROL COMMAND CENTER"
        title="Keep the track fair."
        description="Monitor live rooms, moderate passages, inspect anti-cheat flags with real keystroke replay, and manage driver accounts."
      >
        <button
          className="button outline small"
          onClick={() => {
            metrics.reload();
            list.reload();
          }}
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </PageHeading>
      {metrics.error ? (
        <ErrorState message={metrics.error} retry={metrics.reload} />
      ) : (
        <div className="stat-grid">
          {[
            ['Racers online', metrics.data?.racersOnline],
            ['Live rooms', metrics.data?.rooms.length],
            [
              'Socket RTT p95',
              metrics.data?.latency?.p95Ms != null ? metrics.data.latency.p95Ms + ' ms' : null,
            ],
            ['Open flags', metrics.data?.flags],
            ['Texts waiting', metrics.data?.pendingTexts],
          ].map(([title, value]) => (
            <div className="panel stat-card" key={title}>
              <span>{title}</span>
              <strong>{value ?? '—'}</strong>
              <small>Current arena state</small>
            </div>
          ))}
        </div>
      )}
      <section className="panel">
        <div className="board-controls">
          <div className="tabs">
            {[
              ['flags', 'Flag review'],
              ['texts', 'Text library'],
              ['users', 'Racers'],
              ['rooms', 'Live rooms'],
            ].map(([id, label]) => (
              <button
                key={id}
                className={tab === id ? 'active' : ''}
                onClick={() => {
                  setTab(id);
                  setPage(1);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === 'texts' && (
            <button
              className="button outline small"
              onClick={() =>
                setEdit({
                  body: '',
                  mode: 'quotes',
                  difficulty: 'medium',
                  source: 'Original writing',
                  status: 'ACTIVE',
                })
              }
            >
              Add a text
            </button>
          )}
        </div>
        {tab === 'rooms' ? (
          metrics.loading ? (
            <Loading />
          ) : !metrics.data?.rooms.length ? (
            <Empty title="The track is quiet." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Room</th>
                    <th>Type</th>
                    <th>Mode</th>
                    <th>Racers</th>
                    <th>State</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.data.rooms.map((r) => (
                    <tr key={r.code}>
                      <td className="numeric">{r.code}</td>
                      <td>{r.type}</td>
                      <td>{shortMode[r.mode]}</td>
                      <td>
                        {r.players.length}/{r.maxPlayers}
                      </td>
                      <td>
                        <span className="badge">{r.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : list.loading ? (
          <Loading />
        ) : list.error ? (
          <ErrorState message={list.error} retry={list.reload} />
        ) : !list.data?.items.length ? (
          <Empty title="All clear." description="Nothing needs your attention here." />
        ) : (
          <>
            {tab === 'flags' && (
              <div className="admin-list">
                {list.data.items.map((f) => (
                  <article className="admin-item" key={f._id}>
                    <div className="admin-item-main">
                      <span className={f.status === 'OPEN' ? 'badge danger' : 'badge'}>
                        {f.status}
                      </span>
                      <h3>{f.username}</h3>
                      <p>{f.reasons.join(' · ')}</p>
                      <small className="muted">{new Date(f.createdAt).toLocaleString()}</small>
                    </div>
                    <div className="admin-actions">
                      <button className="button outline small" onClick={() => setReplaying(f)}>
                        <Play size={13} />
                        Replay
                      </button>
                      <button
                        disabled={!!busy}
                        className="button outline small"
                        onClick={() => action('/admin/flags/' + f._id, { status: 'DISMISSED' })}
                      >
                        <Check size={13} />
                        Dismiss
                      </button>
                      <button
                        disabled={!!busy}
                        className="button danger-button small"
                        onClick={() => action('/admin/flags/' + f._id, { status: 'CONFIRMED' })}
                      >
                        Confirm flag
                      </button>
                      <button
                        disabled={!!busy}
                        className="text-button danger-text"
                        onClick={() => action('/admin/users/' + f.userId, { isBanned: true })}
                      >
                        Suspend account
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {tab === 'texts' && (
              <div className="admin-list">
                {list.data.items.map((t) => (
                  <article className="admin-item" key={t._id}>
                    <div className="admin-item-main">
                      <div className="text-meta">
                        <span
                          className={
                            t.status === 'ACTIVE'
                              ? 'badge verified'
                              : t.status === 'DISABLED'
                                ? 'badge danger'
                                : 'badge'
                          }
                        >
                          {t.status}
                        </span>
                        <span className="muted small-text">
                          {shortMode[t.mode]} · {t.difficulty} · {t.body.length} chars
                        </span>
                      </div>
                      <p className="admin-text">{t.body}</p>
                    </div>
                    <div className="admin-actions">
                      <button className="button outline small" onClick={() => setEdit(t)}>
                        Edit
                      </button>
                      <button
                        disabled={!!busy}
                        className="button outline small"
                        onClick={() =>
                          action('/admin/texts/' + t._id, {
                            status: t.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE',
                          })
                        }
                      >
                        {t.status === 'ACTIVE' ? 'Disable' : 'Approve'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {tab === 'users' && (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Racer</th>
                      <th>Role</th>
                      <th>Account</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.data.items.map((u) => (
                      <tr key={u._id}>
                        <td>{u.username}</td>
                        <td>{u.role}</td>
                        <td>
                          <span className={u.isBanned ? 'badge danger' : 'badge verified'}>
                            {u.isBanned ? 'Suspended' : 'Active'}
                          </span>
                        </td>
                        <td>
                          <button
                            disabled={!!busy || u._id === session.user.id}
                            className="text-button"
                            onClick={() =>
                              action('/admin/users/' + u._id, { isBanned: !u.isBanned })
                            }
                          >
                            {u.isBanned ? 'Restore' : 'Suspend'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination page={page} total={list.data?.totalPages || 0} onChange={setPage} />
          </>
        )}
      </section>
      {replaying && <Replay flag={replaying} close={() => setReplaying(null)} />}
      {edit && (
        <TextEditor
          text={edit}
          close={() => setEdit(null)}
          saved={() => {
            setEdit(null);
            list.reload();
          }}
        />
      )}
    </div>
  );
}
function TextEditor({ text, close, saved }) {
  const { session } = useApp();
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const body = Object.fromEntries(new FormData(e.currentTarget));
      if (!text._id) delete body.status;
      await api('/admin/texts' + (text._id ? '/' + text._id : ''), {
        token: session.token,
        method: text._id ? 'PATCH' : 'POST',
        body,
      });
      saved();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title="Edit text" close={close}>
      <h2>{text._id ? 'Edit text.' : 'A fresh set of words.'}</h2>
      <form onSubmit={submit}>
        <label>
          Body
          <textarea
            name="body"
            defaultValue={text.body}
            minLength={80}
            maxLength={400}
            required
            rows={5}
          />
        </label>
        <div className="two-cols">
          <label>
            Mode
            <select name="mode" defaultValue={text.mode}>
              {Object.entries(shortMode).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Difficulty
            <select name="difficulty" defaultValue={text.difficulty}>
              {['easy', 'medium', 'hard'].map((id) => (
                <option key={id}>{id}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Source
          <input name="source" defaultValue={text.source} maxLength={100} required />
        </label>
        {text._id && (
          <label>
            Status
            <select name="status" defaultValue={text.status}>
              {['ACTIVE', 'PENDING', 'DISABLED'].map((id) => (
                <option key={id}>{id}</option>
              ))}
            </select>
          </label>
        )}
        {error && <p className="form-error">{error}</p>}
        <button className="button primary full" disabled={busy}>
          {busy ? 'Saving…' : 'Save text'}
          <ArrowRight size={15} />
        </button>
      </form>
    </Dialog>
  );
}
