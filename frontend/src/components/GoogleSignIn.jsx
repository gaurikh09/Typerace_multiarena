import React, { useEffect, useRef, useState } from 'react';
import { api, useApp } from '../lib.jsx';

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
let googleScript;

function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  googleScript ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => {
      const identity = window.google?.accounts?.id;
      if (identity) resolve(identity);
      else reject(new Error('Google sign-in is unavailable.'));
    };
    script.onerror = () => reject(new Error('Google sign-in could not load.'));
    document.head.appendChild(script);
  }).catch((error) => {
    googleScript = null;
    throw error;
  });
  return googleScript;
}

export default function GoogleSignIn({ disabled }) {
  const { saveSession, setAuthMode, toast } = useApp();
  const button = useRef(null);
  const onSignIn = useRef(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  onSignIn.current = (session) => {
    saveSession(session);
    setAuthMode(null);
    toast('Welcome to the grid, ' + session.user.username + '.');
  };

  useEffect(() => {
    if (!clientId || disabled) return;
    const target = button.current;
    let active = true;
    let submitted = false;
    Promise.all([loadGoogle(), api('/auth/google/challenge', { method: 'POST', body: {} })])
      .then(([google, { nonce }]) => {
        if (!active) return;
        google.initialize({
          client_id: clientId,
          nonce,
          callback: async ({ credential }) => {
            if (!active || submitted) return;
            submitted = true;
            try {
              const session = await api('/auth/google', { method: 'POST', body: { credential } });
              if (active) onSignIn.current(session);
            } catch (problem) {
              if (active) setError(problem.message);
            }
          },
        });
        google.renderButton(target, { theme: 'outline', size: 'large', text: 'continue_with' });
      })
      .catch((problem) => {
        if (active) setError(problem.message);
      });
    return () => {
      active = false;
      target.replaceChildren();
    };
  }, [attempt, disabled]);

  if (!clientId) return null;
  return (
    <div className="guest-entry-btn">
      <div ref={button} hidden={!!error || disabled} />
      {error && (
        <>
          <p className="form-error" role="alert">
            {error}
          </p>
          <button
            type="button"
            className="button outline full"
            onClick={() => {
              setError('');
              setAttempt((current) => current + 1);
            }}
          >
            Retry Google sign-in
          </button>
        </>
      )}
    </div>
  );
}
