import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppProvider } from './lib.jsx';
import { Shell, Empty, Loading } from './components.jsx';
import Home from './pages/Home.jsx';
const Race = lazy(() => import('./pages/Race.jsx'));
const CreateRoom = lazy(() => import('./pages/Setup.jsx').then((m) => ({ default: m.CreateRoom })));
const Practice = lazy(() => import('./pages/Setup.jsx').then((m) => ({ default: m.Practice })));
const Leaderboard = lazy(() =>
  import('./pages/Stats.jsx').then((m) => ({ default: m.Leaderboard })),
);
const Profile = lazy(() => import('./pages/Stats.jsx').then((m) => ({ default: m.Profile })));
const SubmitText = lazy(() => import('./pages/SubmitText.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));
const Sessions = lazy(() => import('./pages/Sessions.jsx'));
const Tournament = lazy(() => import('./pages/Tournament.jsx'));
import './styles.css';
import './arena.css';
import './game.css';
class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <div className="page">
          <Empty
            title="The arena needs a quick restart."
            description="Refresh the page to return to the track."
          >
            <button className="button primary" onClick={() => window.location.reload()}>
              Refresh
            </button>
          </Empty>
        </div>
      );
    return this.props.children;
  }
}
createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AppProvider>
          <Shell>
            <Suspense
              fallback={
                <div className="page">
                  <Loading />
                </div>
              }
            >
              <Routes>
                <Route path="/" element={<Home />} />
                <Route
                  path="/privacy"
                  element={
                    <div className="page">
                      <article className="panel setup-panel">
                        <h1>TypeRace privacy policy</h1>
                        <h2>Google sign-in</h2>
                        <p>
                          When you continue with Google, Google sends TypeRace an identity token
                          with basic account information. TypeRace verifies the token and stores
                          your Google account identifier and verified email to create your racer
                          account and recognize you when you return. Your email and Google
                          identifier are private account fields. TypeRace uses no Google API
                          access or refresh tokens for this sign-in.
                        </p>
                        <h2>Races and account data</h2>
                        <p>
                          TypeRace stores account settings, race results and typing data to run
                          races, calculate scores, show session history and provide replays.
                          Other racers can see your racer name and race results. Rankings and
                          racer profiles can also show race statistics. Replay access depends on
                          the run and the viewer’s account permissions.
                        </p>
                        <h2>Storage and retention</h2>
                        <p>
                          TypeRace stores a session token in your browser to keep you signed in
                          across tabs until it expires or you sign out. Vercel hosts the site,
                          Render runs the API, and MongoDB Atlas stores account and race data.
                          Ordinary keystroke replays expire after 30 days. Account data, results
                          and retained best-run replays support your history and racing features.
                        </p>
                        <p>
                          For privacy or account-data requests, use the TypeRace support address
                          shown in Google’s consent screen.
                        </p>
                      </article>
                    </div>
                  }
                />
                <Route path="/race/:code" element={<Race />} />
                <Route path="/room/new" element={<CreateRoom />} />
                <Route path="/practice" element={<Practice />} />
                <Route path="/tournaments/:code?" element={<Tournament />} />
                <Route path="/sessions" element={<Sessions />} />
                <Route path="/leaderboard" element={<Leaderboard />} />
                <Route path="/u/:username" element={<Profile />} />
                <Route path="/texts/submit" element={<SubmitText />} />
                <Route path="/admin" element={<Admin />} />
                <Route
                  path="*"
                  element={
                    <div className="page">
                      <Empty title="A wrong turn. An easy fix.">
                        <Link to="/" className="button primary">
                          Back to the arena
                        </Link>
                      </Empty>
                    </div>
                  }
                />
              </Routes>
            </Suspense>
          </Shell>
        </AppProvider>
      </BrowserRouter>
    </MotionConfig>
  </ErrorBoundary>,
);
