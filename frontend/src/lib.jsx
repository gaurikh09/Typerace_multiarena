import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
const BASE = import.meta.env.VITE_API_URL || '';
const Context = createContext();
const SESSION_KEY = 'typerace-session';

function readSession(storage) {
  try {
    const data = JSON.parse(storage.getItem(SESSION_KEY));
    return typeof data?.token === 'string' && data.user?.id ? data : null;
  } catch {
    return null;
  }
}

function storedSession() {
  return readSession(localStorage) || readSession(sessionStorage);
}

export async function api(path, { token, method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(BASE + '/api/v1' + path, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error('Cannot reach the arena. Check your connection and try again.');
  }
  const result = await response
    .json()
    .catch(() => ({ error: { message: 'The server returned an unexpected response.' } }));
  if (!response.ok || !result.success) {
    const error = new Error(result.error?.message || 'Something went wrong.');
    error.status = response.status;
    throw error;
  }
  return result.data;
}
export function AppProvider({ children }) {
  const [session, setSession] = useState(storedSession);
  const [authMode, setAuthMode] = useState(null),
    [notice, setNotice] = useState(null),
    [connected, setConnected] = useState(false);
  const socketRef = useRef(null);
  const [socket, setSocket] = useState(null);
  const defaultSettings = {
    theme: 'carbon',
    fontSize: 24,
    sound: false,
    graphicsQuality: 'high',
    reducedMotion: false,
    carColor: '#FACC15',
  };
  const [settings, setSettings] = useState(() => {
    try {
      return {
        ...defaultSettings,
        ...(JSON.parse(localStorage.getItem('typerace-settings')) || {}),
      };
    } catch {
      return defaultSettings;
    }
  });
  const toast = useCallback((message) => setNotice({ message, id: Date.now() }), []);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.motion = settings.reducedMotion ? 'reduced' : 'normal';
    localStorage.setItem('typerace-settings', JSON.stringify(settings));
  }, [settings]);
  useEffect(() => {
    // Older tabs kept registered accounts in sessionStorage.
    const previous = readSession(sessionStorage);
    if (previous && previous.user.role !== 'GUEST') {
      if (!readSession(localStorage)) localStorage.setItem(SESSION_KEY, JSON.stringify(previous));
      sessionStorage.removeItem(SESSION_KEY);
    }
    function syncSession() {
      const shared = readSession(localStorage);
      if (shared) sessionStorage.removeItem(SESSION_KEY);
      const next = shared || readSession(sessionStorage);
      setSession((current) => (current?.token === next?.token ? current : next));
    }
    function onStorage(event) {
      if (event.storageArea === localStorage && (event.key === SESSION_KEY || event.key === null))
        syncSession();
    }
    window.addEventListener('storage', onStorage);
    syncSession();
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  function saveSession(data) {
    if (data.user.role === 'GUEST') {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
    } else {
      localStorage.setItem(SESSION_KEY, JSON.stringify(data));
      sessionStorage.removeItem(SESSION_KEY);
    }
    setSession(data);
    if (data.user.settings) setSettings((prev) => ({ ...prev, ...data.user.settings }));
  }

  function clearSession(token) {
    for (const storage of [localStorage, sessionStorage]) {
      if (readSession(storage)?.token === token) storage.removeItem(SESSION_KEY);
    }
    const next = storedSession();
    setSession((current) => (current?.token === token ? next : current));
  }
  useEffect(() => {
    if (!session?.token) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setSocket(null);
      setConnected(false);
      return;
    }
    const s = io(BASE || undefined, {
      auth: { token: session.token },
      transports: ['websocket', 'polling'],
      tryAllTransports: true,
      timeout: 6000,
      reconnectionAttempts: 8,
    });
    socketRef.current = s;
    setSocket(s);
    s.on('connect', () => setConnected(true));
    s.on('time:pong', (_sample, acknowledge) => acknowledge?.());
    s.on('disconnect', () => setConnected(false));
    s.on('connect_error', (error) => {
      setConnected(false);
      if (!s.active) {
        toast(error.message);
      } else if (s.io.engine?.transport?.name === 'websocket') {
        // A proxy can close the handshake without an error, bypassing Engine.IO's fallback.
        s.io.opts.transports = ['polling', 'websocket'];
      }
    });
    s.io.on('reconnect_failed', () => toast('The arena connection dropped. Refresh to reconnect.'));
    s.on('arena:error', (e) => toast(e.message));
    return () => {
      s.io.removeAllListeners('reconnect_failed');
      s.disconnect();
      setConnected(false);
    };
  }, [session?.token, toast]);
  useEffect(() => {
    const token = session?.token;
    if (!token) return;
    let current = true;
    api('/auth/me', { token })
      .then((user) => {
        if (current) setSession((s) => (s?.token === token ? { ...s, user } : s));
      })
      .catch((error) => {
        if (current && error.status === 401) clearSession(token);
      });
    return () => {
      current = false;
    };
  }, [session?.token]);
  async function ensureGuest() {
    const active = storedSession();
    if (active) return active;
    const data = await api('/auth/guest', { method: 'POST', body: {} });
    const signedIn = storedSession();
    if (signedIn) return signedIn;
    saveSession(data);
    return data;
  }
  async function logout() {
    const token = session?.token;
    if (!token) return;
    try {
      await api('/auth/logout', { token, method: 'POST' });
    } catch (e) {
      if (e.status !== 401) {
        toast(e.message);
        return;
      }
    }
    clearSession(token);
  }
  async function updateSettings(next) {
    setSettings(next);
    if (session && session.user.role !== 'GUEST')
      try {
        await api('/users/me/settings', {
          token: session.token,
          method: 'PATCH',
          body: {
            theme: next.theme,
            fontSize: next.fontSize,
            sound: next.sound,
          },
        });
      } catch (e) {
        toast(e.message);
      }
  }
  return (
    <Context.Provider
      value={{
        session,
        saveSession,
        ensureGuest,
        logout,
        authMode,
        setAuthMode,
        toast,
        notice,
        socket,
        connected,
        settings,
        updateSettings,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useApp = () => useContext(Context);
export async function emit(socket, event, payload = {}) {
  if (!socket) throw new Error('Connecting to the arena. Please try again in a moment.');
  if (!socket.connected) {
    await new Promise((resolve, reject) => {
      function stop(error) {
        clearTimeout(deadline);
        socket.off('connect', onConnect);
        socket.off('connect_error', onError);
        if (error) reject(error);
        else resolve();
      }
      function onConnect() {
        stop();
      }
      function onError(error) {
        if (!socket.active) stop(error);
      }
      const deadline = setTimeout(
        () => stop(new Error('Could not connect to the arena. Try again.')),
        20000,
      );
      socket.once('connect', onConnect);
      socket.on('connect_error', onError);
    });
  }
  return new Promise((resolve, reject) => {
    socket.timeout(5000).emit(event, payload, (err, result) => {
      if (err) return reject(new Error('Connection timed out. Please try again.'));
      if (!result?.success)
        return reject(
          new Error(result?.error?.message || 'The arena could not complete this action.'),
        );
      resolve(result.data);
    });
  });
}
export function useData(path, options = {}) {
  const [data, setData] = useState(null),
    [error, setError] = useState(null),
    [loading, setLoading] = useState(true),
    [version, setVersion] = useState(0);
  const token = options.token;
  useEffect(() => {
    let active = true;
    if (!path) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    api(path, { token })
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [path, token, version]);
  return { data, error, loading, reload: () => setVersion((v) => v + 1) };
}
export function useClock(socket) {
  const offset = useRef(0),
    [rtt, setRtt] = useState(null);
  useEffect(() => {
    if (!socket) return;
    let active = true;
    async function sync() {
      const samples = [];
      for (let i = 0; i < 5; i++) {
        const t0 = Date.now();
        try {
          const p = await emit(socket, 'time:ping', { t0 });
          const latency = Date.now() - t0;
          samples.push({ offset: p.serverNow - (t0 + latency / 2), rtt: latency });
        } catch {
          return;
        }
      }
      samples.sort((a, b) => a.offset - b.offset);
      if (active) {
        offset.current = samples[2].offset;
        setRtt(Math.round(samples.reduce((s, p) => s + p.rtt, 0) / 5));
      }
    }
    sync();
    const timer = setInterval(sync, 30000);
    socket.on('connect', sync);
    return () => {
      active = false;
      clearInterval(timer);
      socket.off('connect', sync);
    };
  }, [socket]);
  return { now: () => Date.now() + offset.current, rtt };
}
export const modeLabels = {
  quotes: 'English quotes',
  code: 'Code snippets',
  hinglish: 'Hinglish',
  numbers: 'Numbers & symbols',
};
export const shortMode = {
  quotes: 'Quotes',
  code: 'Code',
  hinglish: 'Hinglish',
  numbers: 'Numbers',
};
export const number = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 1 });
