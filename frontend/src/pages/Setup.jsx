import React, { useState, useEffect, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Users, Ghost, ShieldCheck, Gauge, Zap } from 'lucide-react';
import { useApp, api, emit, useData } from '../lib.jsx';
import { PageHeading, AccountGate, ModeSelect, Loading, ErrorState } from '../components.jsx';

const GarageScene = lazy(() => import('../components/three/GarageScene.jsx'));

export function CreateRoom() {
  const { session, toast, settings } = useApp(),
    navigate = useNavigate();
  const [mode, setMode] = useState('quotes'),
    [durationMinutes, setDurationMinutes] = useState(null),
    [maxPlayers, setMaxPlayers] = useState(8),
    [busy, setBusy] = useState(false);

  async function create(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const room = await api('/rooms', {
        token: session.token,
        method: 'POST',
        body: { mode, maxPlayers, durationMinutes },
      });
      navigate('/race/' + room.code);
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHeading
        eyebrow="MULTIPLAYER"
        title="Create a private room"
        description="Choose a passage mode and invite up to seven friends with a room code."
      />
      {!session || session.user.role === 'GUEST' ? (
        <AccountGate title="Your own corner of the arena." />
      ) : (
        <div className="garage-split-layout">
          <div className="panel garage-preview-panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">PADDOCK BAY · {maxPlayers} SLOTS</div>
                <h2>Grid preview</h2>
              </div>
              <span className="small-label">PRIVATE</span>
            </div>
            <Suspense fallback={<div className="garage-stage garage-loading" />}>
              <GarageScene
                carColor={settings.carColor || '#FACC15'}
                carModel={settings.carModel}
                quality={settings.graphicsQuality}
                reducedMotion={settings.reducedMotion}
                label={`PRIVATE GRID // ${maxPlayers} LANES`}
              />
            </Suspense>
            <div className="garage-slot-preview">
              {Array.from({ length: maxPlayers }, (_, i) => (
                <span key={i} className={i === 0 ? 'mini-slot active' : 'mini-slot'}>
                  P{i + 1}
                </span>
              ))}
            </div>
          </div>

          <form className="panel setup-panel" onSubmit={create}>
            <div className="setup-number">PASSAGE MODE</div>
            <h2>What’s on the track?</h2>
            <ModeSelect value={mode} onChange={setMode} />
            <PrivateRaceLength value={durationMinutes} onChange={setDurationMinutes} />

            <div className="setup-number">ROOM SIZE</div>
            <label className="field-heading">
              Max racers on the starting grid
              <select value={maxPlayers} onChange={(e) => setMaxPlayers(Number(e.target.value))}>
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} racers
                  </option>
                ))}
              </select>
            </label>

            <div className="setup-note">
              <Users size={20} />
              <p>
                Host race control enabled
                <small>
                  Switch text modes in the paddock, remove racers if needed, and drop the green flag
                  when ready.
                </small>
              </p>
            </div>

            <button className="button primary full" disabled={busy}>
              {busy ? 'Opening paddock…' : 'Create room'}
              <ArrowRight size={18} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export function PrivateRaceLength({ value, onChange, disabled }) {
  return (
    <label className="field-heading">
      Race length
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
        disabled={disabled}
      >
        <option value="">Sprint</option>
        {[2, 5, 7].map((minutes) => (
          <option key={minutes} value={minutes}>
            {minutes} minutes
          </option>
        ))}
      </select>
    </label>
  );
}

export function Practice() {
  const { session, socket, toast, settings } = useApp(),
    navigate = useNavigate();
  const [mode, setMode] = useState('quotes'),
    [textId, setTextId] = useState(''),
    [ghost, setGhost] = useState('none'),
    [enduranceMinutes, setEnduranceMinutes] = useState(0),
    [busy, setBusy] = useState(false);

  const allowed = session && session.user.role !== 'GUEST';
  const texts = useData(
    allowed && !enduranceMinutes ? '/texts?mode=' + mode + '&limit=100' : null,
    {
      token: session?.token,
    },
  );

  useEffect(() => setTextId(''), [mode]);

  async function start() {
    setBusy(true);
    try {
      const room = await emit(socket, 'practice:start', {
        mode,
        ghost,
        ...(enduranceMinutes ? { enduranceMinutes } : textId ? { textId } : {}),
      });
      navigate('/race/' + room.code);
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page">
      <PageHeading
        eyebrow="TIME TRIAL"
        title="Solo practice"
        description="Choose a passage and optionally race a recorded run."
      />
      {!allowed ? (
        <AccountGate />
      ) : (
        <div className="garage-split-layout">
          <div className="panel garage-preview-panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">TRAINING GARAGE</div>
                <h2>{ghost === 'none' ? 'Solo track session' : 'Ghost duel enabled'}</h2>
              </div>
              <span className="small-label">
                {ghost === 'none' ? 'SOLO' : ghost === 'personal' ? 'PB GHOST' : 'TOP GHOST'}
              </span>
            </div>
            <Suspense fallback={<div className="garage-stage garage-loading" />}>
              <GarageScene
                carColor={settings.carColor || '#FACC15'}
                carModel={settings.carModel}
                showGhost={ghost !== 'none'}
                quality={settings.graphicsQuality}
                reducedMotion={settings.reducedMotion}
                label={ghost === 'none' ? 'TIME TRIAL // SOLO' : 'GHOST DUEL // HOLOGRAM'}
              />
            </Suspense>
            <div className="training-callout">
              <div>
                <Gauge size={16} />
                <span>
                  Press <kbd>Tab</kbd> + <kbd>Enter</kbd> after any run for instant restart.
                </span>
              </div>
            </div>
          </div>

          <section className="panel setup-panel">
            <label>
              Race length
              <select
                value={enduranceMinutes}
                onChange={(e) => setEnduranceMinutes(Number(e.target.value))}
              >
                <option value={0}>Sprint</option>
                <option value={3}>Endurance · 3 minute limit</option>
                <option value={5}>Endurance · 5 minute limit</option>
              </select>
            </label>
            {enduranceMinutes ? (
              <p className="muted small-text">
                A longer English passage on the highway, river bridge and city route. Finish the
                passage before the timer runs out.
              </p>
            ) : (
              <>
                <div className="setup-number">PASSAGE</div>
                <h2>Choose discipline & passage</h2>
                <ModeSelect value={mode} onChange={setMode} />
                {texts.loading ? (
                  <Loading />
                ) : texts.error ? (
                  <ErrorState message={texts.error} retry={texts.reload} />
                ) : (
                  <label>
                    Select passage
                    <select value={textId} onChange={(e) => setTextId(e.target.value)}>
                      <option value="">Surprise me (random passage)</option>
                      {texts.data?.items.map((t, i) => (
                        <option key={t._id} value={t._id}>
                          Track {String(i + 1).padStart(2, '0')} · {t.difficulty} · {t.source}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}
            <div className="setup-number">GHOST</div>
            <h2>Choose a ghost</h2>
            <div className="ghost-options">
              {[
                ['none', 'Just me', 'Clear circuit. Focus purely on keystrokes.'],
                ['personal', 'My personal best', 'Translucent replay of your fastest run.'],
                ['top', 'The fastest run', 'Hologram of the track record holder.'],
              ].map(([value, title, description]) => (
                <button
                  type="button"
                  key={value}
                  className={ghost === value ? 'selected' : ''}
                  onClick={() => setGhost(value)}
                >
                  <Ghost size={20} />
                  <strong>{title}</strong>
                  <small>{description}</small>
                </button>
              ))}
            </div>

            <p className="muted small-text">
              <ShieldCheck size={13} /> Ghosts drive from real server-saved keystroke timings. If no
              run is saved yet for the chosen passage, you get a clean track.
            </p>

            <button
              className="button primary full"
              disabled={busy || texts.loading || !!texts.error}
              onClick={start}
            >
              <Zap size={17} fill="currentColor" />
              {busy ? 'Preparing track…' : 'Start practice'}
              <ArrowRight size={18} />
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
