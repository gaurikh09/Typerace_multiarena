import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Copy,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Users,
  ShieldCheck,
  Flag,
  X,
  Wifi,
} from 'lucide-react';
import { useApp, emit, useClock, shortMode } from '../lib.jsx';
import { PageHeading, Loading, ErrorState, ModeSelect, Car } from '../components.jsx';
import { useTyping } from '../hooks/useTyping.js';
import Track from '../components/Track.jsx';
import TypingArea from '../components/TypingArea.jsx';
import Results from '../components/Results.jsx';
import RaceHUD from '../components/RaceHUD.jsx';
import StartingLights from '../components/StartingLights.jsx';
import RaceCinematic from '../components/RaceCinematic.jsx';
import { prefersStillCinematics } from '../utils/alpineChapters.js';
import { OPPONENT_COLORS } from '../utils/ranks.js';
import { PrivateRaceLength } from './Setup.jsx';

export default function Race() {
  const { code } = useParams(),
    navigate = useNavigate();
  const { socket, session, ensureGuest, connected, settings, toast } = useApp();
  const [room, setRoom] = useState(null),
    [run, setRun] = useState(null),
    [results, setResults] = useState(null),
    [own, setOwn] = useState(null),
    [error, setError] = useState(''),
    [tick, setTick] = useState(0),
    [busy, setBusy] = useState(false);
  const clock = useClock(socket);
  const roomRef = useRef(null);
  const applyRoomState = useCallback((next) => {
    roomRef.current = next;
    setRoom(next);
    if (next.status === 'COUNTDOWN' || next.status === 'WAITING') {
      setRun(null);
      setResults(null);
      setOwn(null);
    }
  }, []);

  useEffect(() => {
    if (!session) ensureGuest().catch((e) => setError(e.message));
  }, [session]);

  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 80);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!socket) return;
    setError('');
    const start = (data) => setRun(data);
    const progress = (data) =>
      setRoom((r) =>
        r
          ? {
              ...r,
              players: r.players.map((p) => ({
                ...p,
                ...data.players.find((x) => x.userId === p.userId),
              })),
            }
          : r,
      );
    const all = (data) => {
      setResults(data.results);
      setRoom((r) => (r ? { ...r, status: 'FINISHED', resetAt: data.resetAt } : r));
    };
    const kicked = () => {
      toast('The host removed you from this room.');
      navigate('/');
    };
    const join = () => {
      const current = roomRef.current;
      if (current?.code === code && current.type === 'PRIVATE' && current.status === 'FINISHED')
        return;
      emit(socket, 'room:join', { code })
        .then(applyRoomState)
        .catch((e) => setError(e.message));
    };

    socket.on('room:state', applyRoomState);
    socket.on('race:start', start);
    socket.on('race:progress', progress);
    socket.on('race:result', setOwn);
    socket.on('race:results', all);
    socket.on('room:kicked', kicked);
    socket.on('connect', join);
    if (socket.connected) join();

    return () => {
      socket.off('room:state', applyRoomState);
      socket.off('race:start', start);
      socket.off('race:progress', progress);
      socket.off('race:result', setOwn);
      socket.off('race:results', all);
      socket.off('room:kicked', kicked);
      socket.off('connect', join);
      socket.emit('room:leave', {});
    };
  }, [socket, code, navigate, toast, applyRoomState]);

  const isRunning = room?.status === 'RUNNING';
  const typing = useTyping({
    socket,
    run,
    now: clock.now,
    enabled: isRunning && connected && !own,
    sound: settings.sound,
  });

  const practice = room?.type === 'PRACTICE';
  useEffect(() => {
    if (!practice || !results) return;
    let tabAt = 0;
    const onKey = (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        tabAt = Date.now();
      } else if (e.key === 'Enter' && Date.now() - tabAt < 1500) {
        e.preventDefault();
        navigate('/practice');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [practice, results, navigate]);

  async function hostAction(event, data) {
    setBusy(true);
    try {
      return await emit(socket, event, data);
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function rejoin() {
    const next = await hostAction('room:join', { code });
    if (next) applyRoomState(next);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.origin + '/race/' + code);
      toast('Invite link copied. Bring your friends.');
    } catch {
      toast('Room code: ' + code);
    }
  }

  const count = Math.max(0, Math.ceil(((room?.startAt || 0) - clock.now()) / 1000));
  const reset = Math.max(0, Math.ceil(((room?.resetAt || 0) - clock.now()) / 1000));

  const ghostProgress = useMemo(() => {
    let accepted = '';
    return (
      run?.ghost?.keys.map((key) => {
        if (key.k === 'Backspace') accepted = accepted.slice(0, -1);
        else if (!accepted || accepted.at(-1) === run.text[accepted.length - 1]) accepted += key.k;
        return { time: key.t, position: accepted.length };
      }) ?? []
    );
  }, [run]);

  let low = 0;
  let high = ghostProgress.length;
  const elapsed = clock.now() - (run?.startAt || 0);
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (ghostProgress[middle].time <= elapsed) low = middle + 1;
    else high = middle;
  }
  const ghostPos = ghostProgress[low - 1]?.position || 0;

  if (error)
    return (
      <div className="page">
        <ErrorState message={error} retry={() => window.location.reload()} />
        <Link to="/" className="button outline">
          Return to Garage
        </Link>
      </div>
    );
  if (!room)
    return (
      <div className="page">
        <Loading label="Pulling up to the starting grid…" />
      </div>
    );

  const host = room.hostId === session?.user.id && session?.user.role !== 'GUEST';
  const mine = room.players.find((p) => p.userId === session?.user.id);
  const progressPct = run?.text
    ? Math.min(100, Math.round(((mine?.pos || 0) / run.text.length) * 100))
    : 0;
  const sortedByPos = [...room.players].sort((a, b) => {
    if (a.done && b.done) return (a.place || 99) - (b.place || 99);
    if (a.done) return -1;
    if (b.done) return 1;
    return (b.pos || 0) - (a.pos || 0);
  });
  const myPosition = Math.max(1, sortedByPos.findIndex((p) => p.userId === session?.user.id) + 1);

  return (
    <div
      className="page race-page"
      data-race-state={
        results ? 'finished' : run ? 'active' : room.status === 'COUNTDOWN' ? 'countdown' : 'lobby'
      }
    >
      <div className="breadcrumbs">
        <Link to="/">
          <ArrowLeft size={14} />
          Garage
        </Link>
        <span>/</span>
        <span>
          {practice
            ? 'Time Trial'
            : room.tournamentCode
              ? 'Tournament'
              : room.type === 'PRIVATE'
                ? 'Private Grid'
                : 'Quick Race'}
        </span>
      </div>

      <PageHeading
        eyebrow={`${shortMode[room.mode]?.toUpperCase()} · CODE ${room.code}`}
        title={
          practice
            ? room.enduranceMinutes
              ? 'River City endurance'
              : 'Solo time trial'
            : room.type === 'PRIVATE'
              ? 'Private Grand Prix'
              : room.tournamentCode
                ? 'Tournament Match'
                : 'Multiplayer Arena'
        }
      >
        <div className="room-meta">
          {room.durationMinutes && <span className="badge">{room.durationMinutes} min</span>}
          <span className="connection">
            <span className={connected ? 'status-dot' : 'status-dot offline'} />
            {connected ? `${clock.rtt ?? '…'} ms` : 'Reconnecting'}
          </span>
          {!practice && (
            <button className="button outline small" onClick={copy}>
              <Copy size={14} />
              Copy invite ({room.code})
            </button>
          )}
        </div>
      </PageHeading>

      <div className="game-controls">
        <Link to="/" className="game-exit">
          <ArrowLeft size={16} /> Arena
        </Link>
        {!connected && <span role="status">Reconnecting…</span>}
      </div>
      {!connected && (
        <div className="flag-notice">
          Connection lost. Rejoin within 15 seconds to continue racing.
        </div>
      )}

      {/* 3D / 2.5D Race Track Centerpiece */}
      <section className="panel track-panel">
        <div className="track-panel-top">
          <span className="eyebrow">
            <Flag size={13} /> {practice ? 'SOLO TIME TRIAL' : 'LIVE ARENA TRACK'}
          </span>
          <span className="muted small-text">
            <Users size={14} />
            {room.players.length} / {room.maxPlayers} racers
          </span>
        </div>

        <Track
          phase={results ? 'FINISHED' : room.status}
          players={room.players}
          self={session?.user.id}
          length={run?.text.length || 1}
          ghost={run?.ghost}
          ghostPos={ghostPos}
          endurance={!!room.enduranceMinutes || room.durationMinutes >= 5}
          localMotion={
            isRunning && run?.raceId === typing.motion.current.raceId ? typing.motion : null
          }
        />

        <RaceCinematic
          key={run?.raceId || room.raceId || code}
          finished={!!results?.some((result) => result.userId === session?.user.id && !result.dnf)}
          enabled={
            !room.enduranceMinutes && settings.graphicsQuality !== 'low' && !!(run || results)
          }
          reducedMotion={prefersStillCinematics(settings)}
        />

        {/* Synchronized F1 Starting Lights */}
        {room.status === 'COUNTDOWN' && (
          <StartingLights
            count={count}
            sound={settings.sound}
            cinematic={!room.enduranceMinutes && settings.graphicsQuality !== 'low'}
            reducedMotion={prefersStillCinematics(settings)}
          />
        )}

        {room.status === 'WAITING' && (
          <div className="waiting-footer">
            <span className="muted">
              <span className="status-dot" />
              {room.type === 'PUBLIC'
                ? 'Matchmaking grid open — race launches automatically within 10s.'
                : room.tournamentCode
                  ? 'The host can start once both racers are connected.'
                  : `Private paddock ready · share code ${code} with challengers.`}
            </span>
            {host && (
              <button
                className="button primary small"
                onClick={() => hostAction('room:start')}
                disabled={busy}
              >
                Start race now <ArrowRight size={16} />
              </button>
            )}
          </div>
        )}
      </section>

      {/* Starting Grid Bay (Pre-race Waiting View) */}
      {room.status === 'WAITING' && (
        <section className="panel starting-grid-bay">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">STARTING GRID · {room.maxPlayers} SLOTS</div>
              <h3>Garage lineup</h3>
            </div>
            <span className="small-label">ROOM {room.code}</span>
          </div>
          <div className="grid-slots">
            {Array.from({ length: room.maxPlayers }, (_, idx) => {
              const p = room.players[idx];
              const isYou = p?.userId === session?.user.id;
              const isHost = p?.userId === room.hostId;
              const carColor = isYou
                ? settings.carColor || '#FACC15'
                : OPPONENT_COLORS[idx % OPPONENT_COLORS.length];

              if (!p) {
                return (
                  <div key={idx} className="grid-slot empty-slot">
                    <span className="slot-num">P{idx + 1}</span>
                    <span className="slot-empty-label">AWAITING CHALLENGER</span>
                  </div>
                );
              }

              return (
                <div key={p.userId} className={'grid-slot occupied' + (isYou ? ' you' : '')}>
                  <div className="slot-top">
                    <span className="slot-num">P{idx + 1}</span>
                    {isHost && <span className="badge verified">HOST</span>}
                    {isYou && <span className="you-badge">YOU</span>}
                  </div>
                  <div className="slot-car">
                    <Car color={carColor} />
                  </div>
                  <div className="slot-driver">
                    <strong>{p.username}</strong>
                    <span className="muted small-text">
                      <Wifi size={11} /> {p.connected ? 'Connected' : 'Disconnected'}
                    </span>
                  </div>
                  {host && room.type === 'PRIVATE' && !isYou && (
                    <button
                      type="button"
                      onClick={() => hostAction('room:kick', { userId: p.userId })}
                      className="text-button danger-text slot-kick"
                    >
                      Remove <X size={13} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {room.status === 'WAITING' && host && room.type === 'PRIVATE' && (
        <section className="panel host-settings">
          <div>
            <div className="eyebrow">HOST RACE CONTROL</div>
            <h3>Passage mode</h3>
          </div>
          <ModeSelect
            compact
            value={room.mode}
            onChange={(mode) => hostAction('room:settings', { mode })}
          />
          <PrivateRaceLength
            value={room.durationMinutes}
            onChange={(durationMinutes) => hostAction('room:settings', { durationMinutes })}
            disabled={busy}
          />
        </section>
      )}

      {/* Motorsport HUD + Calm Typing Engine */}
      {run && !results && (
        <section className="race-workbench">
          <RaceHUD
            wpm={mine?.wpm || 0}
            accuracy={typing.accuracy}
            elapsedSec={Math.floor(Math.max(0, clock.now() - run.startAt) / 1000)}
            remainingSec={
              run.durationMs
                ? Math.max(0, Math.ceil((run.startAt + run.durationMs - clock.now()) / 1000))
                : null
            }
            progress={progressPct}
            position={myPosition}
            totalRacers={room.players.length}
            rtt={clock.rtt}
            connected={connected}
            finishedMessage={own ? 'Run locked · awaiting grid' : ''}
          />
          <TypingArea
            text={run.text}
            typed={typing.typed}
            enabled={isRunning && connected && !own}
            settings={settings}
            {...typing}
          />
          {typing.networkError && (
            <p className="form-error" role="alert">
              {typing.networkError}
            </p>
          )}
          {own && (
            <div className="provisional">
              <Loader2 size={15} className="spin" />
              Finished · {own.netWpm} WPM · {own.acc}% accuracy
              {own.flagged ? ' · Under review' : ''}. Awaiting remaining racers…
            </div>
          )}
        </section>
      )}

      {results && (
        <Results
          raceId={run?.raceId || room.raceId}
          results={results}
          self={session?.user.id}
          resetSeconds={reset}
          tournamentCode={room.tournamentCode}
          onRejoin={room.type === 'PRIVATE' ? rejoin : undefined}
          rejoining={busy}
          practice={practice}
          onAgain={() => navigate('/practice')}
        />
      )}

      {practice && results && (
        <div className="race-footnote">
          <span>
            Tip: Press <kbd>Tab</kbd> then <kbd>Enter</kbd> to launch another time trial.
          </span>
        </div>
      )}

      <div className="race-footnote">
        <ShieldCheck size={14} />
        <span>Scores verified by the server.</span>
        <span>{shortMode[room.mode]} · error-stop mode</span>
      </div>
    </div>
  );
}
