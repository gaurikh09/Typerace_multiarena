import React, { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  ArrowRight,
  Flag,
  Keyboard,
  Settings2,
  LogOut,
  X,
  Check,
  Loader2,
  Volume2,
  Sun,
  Moon,
  Palette,
  ShieldCheck,
  Menu,
} from 'lucide-react';
import { useApp, api, modeLabels } from './lib.jsx';
import { CAR_LIVERIES } from './utils/ranks.js';
import GoogleSignIn, { googleSignInAvailable } from './components/GoogleSignIn.jsx';
export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="TypeRace home">
      <span className="brand-icon">
        <Flag size={21} strokeWidth={2.5} />
      </span>
      type<span className="brand-race">race</span>
      <span className="brand-dot">®</span>
    </Link>
  );
}
export function Shell({ children }) {
  const { session, setAuthMode, logout, notice, connected } = useApp();
  const [settingsOpen, setSettingsOpen] = useState(false),
    [menu, setMenu] = useState(false);
  return (
    <>
      <header className="header">
        <div className="header-inner">
          <Brand />
          <nav className={menu ? 'nav open' : 'nav'} onClick={() => setMenu(false)}>
            <NavLink to="/" end>
              Arena
            </NavLink>
            <NavLink to="/practice">Practice</NavLink>
            <NavLink to="/leaderboard">Leaderboard</NavLink>
            <NavLink to="/sessions">Sessions</NavLink>
            {session && session.user.role !== 'GUEST' && (
              <NavLink to={'/u/' + session.user.username}>My stats</NavLink>
            )}
            {session?.user.role === 'ADMIN' && <NavLink to="/admin">Admin</NavLink>}
          </nav>
          <div className="header-actions">
            <button
              className="icon-button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Settings"
            >
              <Settings2 size={18} />
            </button>
            {session && session.user.role !== 'GUEST' ? (
              <>
                <Link to={'/u/' + session.user.username} className="user-pill">
                  <span className="avatar small">{session.user.username[0]}</span>
                  <span>{session.user.username}</span>
                </Link>
                <button className="icon-button logout" onClick={logout} aria-label="Sign out">
                  <LogOut size={17} />
                </button>
              </>
            ) : (
              <button className="button small outline" onClick={() => setAuthMode('login')}>
                Sign in <ArrowUpRight size={15} />
              </button>
            )}
            <button
              className="icon-button mobile-menu"
              aria-label="Toggle menu"
              onClick={() => setMenu(!menu)}
            >
              <Menu size={20} />
            </button>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="footer">
        <div>
          <Brand />
          <span>A little faster. A little better. Every day.</span>
        </div>
        <div>
          <span className="status-dot" />{' '}
          {connected ? 'Connected to the arena' : 'Built for the love of typing'}
          <button onClick={() => setSettingsOpen(true)}>
            Preferences <Settings2 size={13} />
          </button>
          <Link to="/texts/submit">
            Contribute a text <ArrowUpRight size={13} />
          </Link>
          <Link to="/privacy">Privacy</Link>
        </div>
      </footer>
      {notice && (
        <div className="toast" role="status">
          <span>{notice.message}</span>
          <Check size={17} />
        </div>
      )}
      <AuthModal />
      {settingsOpen && <SettingsModal close={() => setSettingsOpen(false)} />}
    </>
  );
}
export function PageHeading({ eyebrow, title, description, children }) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  );
}
export function ModeSelect({ value, onChange, compact = false }) {
  return (
    <div
      className={compact ? 'mode-select compact' : 'mode-select'}
      role="group"
      aria-label="Text mode"
    >
      {Object.entries(modeLabels).map(([id, label], i) => (
        <button
          type="button"
          key={id}
          className={value === id ? 'selected' : ''}
          onClick={() => onChange(id)}
        >
          <span className="mode-symbol">{['Aa', '</>', 'अa', '#%'][i]}</span>
          <span>{compact ? label.split(' ')[0] : label}</span>
          {value === id && <span className="selected-dot" />}
        </button>
      ))}
    </div>
  );
}
export function Loading({ label = 'Loading the good stuff…' }) {
  return (
    <div className="empty" role="status">
      <Loader2 className="spin" size={24} />
      <p>{label}</p>
    </div>
  );
}
export function Empty({ title = 'Nothing here yet.', description, children }) {
  return (
    <div className="empty">
      <Keyboard size={30} strokeWidth={1.3} />
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {children}
    </div>
  );
}
export function ErrorState({ message, retry }) {
  return (
    <div className="empty error" role="alert">
      <p>{message}</p>
      {retry && (
        <button className="button outline small" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  );
}
export function AccountGate({
  title = 'Make this one count.',
  description = 'Sign in to save your runs, race your ghost, and see how far you have come.',
}) {
  const { setAuthMode } = useApp();
  return (
    <div className="panel">
      <Empty title={title} description={description}>
        <button className="button primary" onClick={() => setAuthMode('register')}>
          Create an account <ArrowRight size={17} />
        </button>
        <button className="text-button" onClick={() => setAuthMode('login')}>
          Already racing? Sign in
        </button>
      </Empty>
    </div>
  );
}
export function Dialog({ title, close, children }) {
  useEffect(() => {
    const fn = (e) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', fn);
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', fn);
      document.body.style.overflow = old;
    };
  }, [close]);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <button className="icon-button modal-close" aria-label="Close dialog" onClick={close}>
          <X size={21} />
        </button>
        {children}
      </section>
    </div>
  );
}
function AuthModal() {
  const { authMode, setAuthMode, saveSession, ensureGuest, toast } = useApp();
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  useEffect(() => setError(''), [authMode]);
  if (!authMode) return null;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const form = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const data = await api('/auth/' + (authMode === 'register' ? 'register' : 'login'), {
        method: 'POST',
        body: form,
      });
      saveSession(data);
      setAuthMode(null);
      toast('Welcome to the grid, ' + data.user.username + '.');
      if (data.user.role === 'ADMIN') navigate('/admin');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function guestEntry() {
    setBusy(true);
    setError('');
    try {
      const data = await ensureGuest();
      setAuthMode(null);
      toast('Entered paddock as ' + data.user.username + '.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={authMode === 'login' ? 'Sign in' : 'Create an account'}
      close={() => setAuthMode(null)}
    >
      <div className="eyebrow">DRIVER LICENSE · PADDOCK ACCESS</div>
      <h2>{authMode === 'login' ? 'Back on the grid.' : 'Claim your racing seat.'}</h2>
      <p className="muted">
        {authMode === 'login'
          ? 'Sign in to access your garage, ghosts, and career telemetry.'
          : 'Save verified WPM, challenge ghosts, and climb the Hall of Speed.'}
      </p>
      <form onSubmit={submit}>
        {authMode === 'register' && (
          <label>
            Racer name
            <input
              autoFocus
              name="username"
              required
              minLength={3}
              maxLength={20}
              pattern="[a-zA-Z0-9_]+"
              placeholder="your_racer_name"
              autoComplete="username"
            />
            <small>3–20 letters, numbers, or underscores.</small>
          </label>
        )}
        <label>
          Email address
          <input
            autoFocus={authMode === 'login'}
            type="email"
            name="email"
            required
            placeholder="you@example.com"
            autoComplete="email"
            maxLength={254}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            required
            minLength={8}
            maxLength={72}
            placeholder="At least 8 characters"
            autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button disabled={busy} className="button primary full">
          {busy ? (
            <Loader2 className="spin" size={18} />
          ) : (
            <>
              {authMode === 'login' ? 'Sign in' : 'Create account'}
              <ArrowRight size={17} />
            </>
          )}
        </button>
      </form>
      <button
        type="button"
        disabled={busy}
        className="button outline full guest-entry-btn"
        onClick={guestEntry}
      >
        Quick Race as Guest (no account needed)
      </button>
      <GoogleSignIn disabled={busy} />
      <Link
        className="text-button google-privacy-link"
        to="/privacy"
        onClick={() => setAuthMode(null)}
      >
        How TypeRace handles sign-in data
      </Link>
      <p className="auth-switch">
        {authMode === 'login' ? 'New to the paddock?' : 'Already have an account?'}{' '}
        <button
          type="button"
          onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
        >
          {authMode === 'login' ? 'Create an account' : 'Sign in'}
        </button>
      </p>
      <div className="modal-note">
        <ShieldCheck size={16} />
        Your results. Verified on the server.
      </div>
    </Dialog>
  );
}
function SettingsModal({ close }) {
  const { settings, updateSettings, session, logout } = useApp();
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  return (
    <Dialog title="Preferences" close={close}>
      <div className="eyebrow">COCKPIT & GRAPHICS TUNING</div>
      <h2>Race configuration.</h2>
      {googleSignInAvailable && session && session.user.role !== 'GUEST' && (
        <section className="google-account-setting" aria-label="Google sign-in">
          {session.user.googleLinked ? (
            <p role="status">Google account linked</p>
          ) : connectingGoogle ? (
            <>
              <p>Choose the Google account with the same email as your TypeRace account.</p>
              <GoogleSignIn linkToken={session.token} />
            </>
          ) : (
            <button
              type="button"
              className="button outline full"
              onClick={() => setConnectingGoogle(true)}
            >
              Link Google account
            </button>
          )}
        </section>
      )}
      <label>Theme</label>
      <div className="theme-options">
        {[
          ['carbon', 'Carbon', Moon],
          ['paper', 'Paper', Sun],
          ['midnight', 'Midnight', Palette],
        ].map(([id, name, Icon]) => (
          <button
            type="button"
            key={id}
            className={settings.theme === id ? 'selected' : ''}
            onClick={() => updateSettings({ ...settings, theme: id })}
          >
            <Icon size={20} />
            {name}
            {settings.theme === id && <Check size={14} />}
          </button>
        ))}
      </div>

      <label>Chassis livery color</label>
      <div className="livery-options">
        {CAR_LIVERIES.map((l) => (
          <button
            type="button"
            key={l.id}
            className={settings.carColor === l.hex ? 'livery-swatch selected' : 'livery-swatch'}
            onClick={() => updateSettings({ ...settings, carColor: l.hex })}
            title={l.name}
            aria-label={l.name}
          >
            <span className="swatch-dot" style={{ background: l.hex }} />
          </button>
        ))}
      </div>

      <label>Graphics quality (3D arena)</label>
      <div className="quality-options">
        {[
          ['low', 'Low (2.5D)'],
          ['medium', 'Medium'],
          ['high', 'High'],
        ].map(([q, label]) => (
          <button
            type="button"
            key={q}
            className={settings.graphicsQuality === q ? 'selected' : ''}
            onClick={() => updateSettings({ ...settings, graphicsQuality: q })}
          >
            {label}
          </button>
        ))}
      </div>

      <label>
        Typing passage size <span className="muted">{settings.fontSize}px</span>
        <input
          type="range"
          min="18"
          max="32"
          value={settings.fontSize}
          onChange={(e) => updateSettings({ ...settings, fontSize: Number(e.target.value) })}
        />
      </label>
      <button
        type="button"
        className="setting-toggle"
        onClick={() => updateSettings({ ...settings, sound: !settings.sound })}
      >
        <span>
          <Volume2 size={18} />
          Keystroke & race audio
        </span>
        <span className={settings.sound ? 'switch on' : 'switch'} />
      </button>
      <button
        type="button"
        className="setting-toggle"
        onClick={() => updateSettings({ ...settings, reducedMotion: !settings.reducedMotion })}
      >
        <span>Reduced motion</span>
        <span className={settings.reducedMotion ? 'switch on' : 'switch'} />
      </button>
      <button
        type="button"
        className="setting-toggle"
        aria-pressed={!!settings.animateCinematics}
        disabled={settings.reducedMotion}
        onClick={() =>
          updateSettings({ ...settings, animateCinematics: !settings.animateCinematics })
        }
      >
        <span>Always animate race cinematics</span>
        <span className={settings.animateCinematics ? 'switch on' : 'switch'} />
      </button>
      <p className="muted small-text">
        Theme, font size, and sound sync to your account. Graphics & livery save locally.
      </p>
      {session && (
        <button
          type="button"
          className="text-button"
          onClick={() => {
            logout();
            close();
          }}
        >
          <LogOut size={14} />
          Sign out of {session.user.username}
        </button>
      )}
    </Dialog>
  );
}
export function Car({ color = 'var(--accent)', ghost = false }) {
  return (
    <svg
      className={ghost ? 'car ghost' : 'car'}
      width="48"
      height="24"
      viewBox="0 0 48 24"
      aria-hidden="true"
    >
      <ellipse cx="24" cy="21.5" rx="19" ry="2.2" fill="rgba(0,0,0,0.35)" />
      <path
        d="M3 15.5c0-1.5 1-2.5 2.5-2.8l4.5-.7 5.5-5.2c1.2-1.1 2.7-1.8 4.4-1.8h9.2c2.1 0 4.1 1 5.4 2.7l3.2 3.8 5.2.9c1.5.3 2.6 1.5 2.6 3v1.6c0 .8-.7 1.5-1.5 1.5H4.5c-.8 0-1.5-.7-1.5-1.5v-1.5z"
        fill={color}
      />
      <path
        d="M15.5 11.5l3.6-3.8c.7-.7 1.6-1.1 2.6-1.1h6.3c1.2 0 2.3.6 3 1.5l2.6 3.4H15.5z"
        fill="#0f1115"
        opacity="0.82"
      />
      <rect x="42.5" y="13" width="3.5" height="2" rx="1" fill="#ffffff" opacity="0.85" />
      <rect x="2.5" y="13.5" width="2.5" height="2" rx="0.8" fill="#f43f5e" />
      <circle cx="12.5" cy="18" r="4" fill="#181b22" stroke="#4b5563" strokeWidth="1.5" />
      <circle cx="12.5" cy="18" r="1.4" fill="#9ca3af" />
      <circle cx="35.5" cy="18" r="4" fill="#181b22" stroke="#4b5563" strokeWidth="1.5" />
      <circle cx="35.5" cy="18" r="1.4" fill="#9ca3af" />
    </svg>
  );
}
