import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CornerDownLeft, Keyboard, Users, Zap } from 'lucide-react';
import { emit, shortMode, useApp, useData } from '../lib.jsx';
import { ErrorState, Loading, ModeSelect } from '../components.jsx';
import { CAR_LIVERIES } from '../utils/ranks.js';
import CinematicReel from '../components/CinematicReel.jsx';
import { prefersStillCinematics } from '../utils/alpineChapters.js';

const GarageScene = lazy(() => import('../components/three/GarageScene.jsx'));

export default function Home() {
  const { session, ensureGuest, socket, setAuthMode, toast, settings, updateSettings } = useApp();
  const [mode, setMode] = useState('quotes');
  const [pending, setPending] = useState(false);
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const navigate = useNavigate();
  const arena = useData('/arena');
  const leaders = useData('/leaderboard?period=daily&limit=5');

  async function quickRace() {
    setPending(true);
    try {
      await ensureGuest();
    } catch (error) {
      toast(error.message);
      setPending(false);
    }
  }

  useEffect(() => {
    if (!pending || !socket) return;
    let active = true;
    emit(socket, 'room:quick', { mode })
      .then((room) => {
        if (active) navigate('/race/' + room.code);
      })
      .catch((error) => {
        if (active) {
          toast(error.message);
          setPending(false);
        }
      });
    return () => {
      active = false;
    };
  }, [pending, socket, mode, navigate, toast]);

  async function joinRoom(event) {
    event.preventDefault();
    setJoining(true);
    try {
      await ensureGuest();
      navigate('/race/' + code);
    } catch (error) {
      toast(error.message);
    } finally {
      setJoining(false);
    }
  }

  function openPrivateRoom() {
    if (!session || session.user.role === 'GUEST') setAuthMode('register');
    else navigate('/room/new');
  }

  return (
    <div className="page home arena-home">
      <section className="arena-banner">
        <div className="title-garage">
          <Suspense fallback={null}>
            <GarageScene
              carColor={settings.carColor}
              carModel={settings.carModel}
              quality={settings.graphicsQuality}
              reducedMotion={settings.reducedMotion}
              label="TYPE RACE GT"
            />
          </Suspense>
        </div>
        <div className="showroom-models" role="group" aria-label="Race car">
          <button
            type="button"
            aria-pressed={settings.carModel !== 'open-wheel'}
            onClick={() => updateSettings({ ...settings, carModel: 'spectral' })}
          >
            Spectral GT
          </button>
          <button
            type="button"
            aria-pressed={settings.carModel === 'open-wheel'}
            onClick={() => updateSettings({ ...settings, carModel: 'open-wheel' })}
          >
            Open Wheel
          </button>
        </div>
        {settings.carModel !== 'open-wheel' && (
          <div className="showroom-livery" role="group" aria-label="Car paint">
            {CAR_LIVERIES.filter((livery) => livery.minRaces === 0).map((livery) => (
              <button
                type="button"
                key={livery.id}
                aria-label={livery.name}
                title={livery.name}
                aria-pressed={settings.carColor === livery.hex}
                style={{ '--paint': livery.hex }}
                onClick={() => updateSettings({ ...settings, carColor: livery.hex })}
              />
            ))}
          </div>
        )}
        <div className="arena-intro">
          <span className="eyebrow">MULTIPLAYER TYPING</span>
          <h1>Take the grid.</h1>
          <div className="title-actions">
            <a href="#race-entry" className="button primary">
              <Zap size={19} /> Play
            </a>
            <Link className="button outline" to="/practice">
              Time trial <ArrowRight size={16} />
            </Link>
          </div>
          <p>
            Race up to eight players on the same passage, or chase your personal best in practice.
          </p>
          <CinematicReel reducedMotion={prefersStillCinematics(settings)} />
          {arena.data && (
            <span className="arena-online">
              <span className="status-dot" />
              {arena.data.racersOnline} online
            </span>
          )}
        </div>
      </section>
      <div className="home-grid arena-grid">
        <section className="panel launch-panel" id="race-entry">
          <div className="panel-heading">
            <div>
              <h2>Find a race</h2>
              <p className="muted">Choose what you want to type.</p>
            </div>
          </div>
          <fieldset disabled={pending} className="play-modes">
            <legend className="sr-only">Passage mode</legend>
            <ModeSelect value={mode} onChange={setMode} />
          </fieldset>
          <button className="button primary quick-button" onClick={quickRace} disabled={pending}>
            <span>
              <Zap size={19} />
              {pending ? 'Finding a race…' : 'Quick race'}
            </span>
            <ArrowRight size={18} />
          </button>
          <div className="arena-options">
            <Link className="button outline" to="/tournaments">
              <Users size={17} />
              Tournament
            </Link>
            <Link className="button outline" to="/practice">
              <Keyboard size={17} />
              Solo practice
            </Link>
            <button className="button outline" onClick={openPrivateRoom}>
              <Users size={17} />
              Create private room
            </button>
          </div>
          <form className="join-form inline-join" onSubmit={joinRoom}>
            <label htmlFor="invite">Room code</label>
            <input
              id="invite"
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              maxLength={6}
              minLength={6}
              pattern="[A-Z0-9]{6}"
              placeholder="ABC123"
              required
            />
            <button className="button outline small" disabled={joining} type="submit">
              Join <CornerDownLeft size={14} />
            </button>
          </form>
        </section>
        <aside className="panel podium-panel">
          <div className="panel-heading">
            <h2>Daily leaderboard</h2>
            <span className="small-label">UTC</span>
          </div>
          {leaders.loading ? (
            <Loading />
          ) : leaders.error ? (
            <ErrorState message={leaders.error} retry={leaders.reload} />
          ) : leaders.data?.items.length ? (
            <div className="podium-list">
              {leaders.data.items.map((racer, index) => (
                <Link to={'/u/' + racer.username} className="podium-row" key={racer.userId}>
                  <span className={'rank ' + (index === 0 ? 'first' : '')}>{index + 1}</span>
                  <span className="avatar">{racer.username[0]}</span>
                  <span className="podium-name">
                    <strong>{racer.username}</strong>
                    <small>
                      {shortMode[racer.mode]} · {racer.acc}% accuracy
                    </small>
                  </span>
                  <span className="podium-wpm">
                    {Math.round(racer.netWpm)}
                    <small>WPM</small>
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty">No qualifying runs today.</div>
          )}
          <Link to="/leaderboard" className="panel-bottom-link">
            View leaderboard <ArrowRight size={16} />
          </Link>
        </aside>
      </div>
    </div>
  );
}
