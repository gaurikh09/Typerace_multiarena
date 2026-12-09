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
