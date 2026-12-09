import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, modeLabels, useApp } from '../lib.jsx';
import { AccountGate, PageHeading } from '../components.jsx';

const labels = { 'semi-1': 'Semifinal 1', 'semi-2': 'Semifinal 2', final: 'Final' };

export default function Tournament() {
  const { code } = useParams();
  const { session } = useApp();
  const navigate = useNavigate();
  const [bracket, setBracket] = useState(null);
  const [mode, setMode] = useState('quotes');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const token = session?.user.role !== 'GUEST' ? session?.token : null;
  const path = '/tournaments' + (code ? '/' + code : '');

  useEffect(() => {
    if (!code || !token) return;
    let active = true;
    async function refresh() {
      try {
        const current = await api(path, { token });
        if (active) setBracket(current);
      } catch (problem) {
        if (active) setError(problem.message);
      }
    }
    refresh();
    const timer = setInterval(refresh, 3500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [code, token, path]);

  async function post(url, body = {}) {
    setBusy(true);
    setError('');
    try {
      return await api(url, { token, method: 'POST', body });
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  const name = (id) => bracket?.players.find((player) => player.id === id)?.username;
  return (
    <div className="page">
      <PageHeading title="Tournament" description="Four racers, two semifinals and one final." />
      {!token ? (
        <AccountGate />
      ) : (
        <div className="panel setup-panel">
          {!code && (
            <>
              <label>
                Passage mode
                <select value={mode} onChange={(event) => setMode(event.target.value)}>
                  {Object.entries(modeLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="button primary"
                disabled={busy}
                onClick={async () => {
                  const created = await post('/tournaments', { mode });
                  if (created) navigate('/tournaments/' + created.code);
                }}
              >
                Create bracket
              </button>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  setError('');
                  navigate('/tournaments/' + joinCode);
                }}
              >
                <label>
                  Invite code
                  <input
                    required
                    value={joinCode}
                    maxLength={6}
                    pattern="[0-9A-F]{6}"
                    onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                  />
                </label>
                <button className="button outline">Open bracket</button>
              </form>
            </>
          )}
          {code && bracket?.code === code.toUpperCase() && (
            <>
              <h2>Bracket {bracket.code}</h2>
              <p>
                {bracket.players.length} / 4 racers · {modeLabels[bracket.mode]}
              </p>
              <p>Share this page or the bracket code with the other racers.</p>
              {!name(session.user.id) && bracket.players.length < 4 && (
                <button
                  className="button primary"
                  disabled={busy}
                  onClick={async () => {
                    const joined = await post(path + '/join');
                    if (joined) setBracket(joined);
                  }}
                >
                  Join tournament
                </button>
              )}
              <ul>
                {bracket.matches.map((match) => (
                  <li key={match.id}>
                    <p>
                      <strong>{labels[match.id]}</strong> ·{' '}
                      {match.playerIds.map(name).join(' vs ') || 'Awaiting racers'}
                    </p>
                    {match.winnerId && <p>Winner: {name(match.winnerId)}</p>}
                    {match.canEnter && (
                      <button
                        className="button primary"
                        disabled={busy}
                        onClick={async () => {
                          const room = await post(path + '/matches/' + match.id);
                          if (room) navigate('/race/' + room.code);
                        }}
                      >
                        Enter match
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {bracket.championId && <h2>Champion · {name(bracket.championId)}</h2>}
              <Link className="button outline" to="/tournaments" onClick={() => setError('')}>
                Tournament home
              </Link>
            </>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
