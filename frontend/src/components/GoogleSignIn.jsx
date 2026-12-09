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

export const googleSignInAvailable = Boolean(clientId);

export default function GoogleSignIn({ disabled, linkToken }) {
  const { session, saveSession, setAuthMode, toast } = useApp();
  const button = useRef(null);
  const onSignIn = useRef(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  onSignIn.current = (data) => {
    if (linkToken) {
      if (session?.token !== linkToken) return;
      saveSession({ ...session, user: data });
      toast('Google is linked to your TypeRace account.');
      return;
    }
    saveSession(data);
    setAuthMode(null);
    toast('Welcome to the grid, ' + data.user.username + '.');
  };

  useEffect(() => {
    if (!clientId || disabled) return;
    const target = button.current;
    let active = true;
    let submitted = false;
    let observer;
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
              const result = await api(linkToken ? '/auth/google/link' : '/auth/google', {
                method: 'POST',
                token: linkToken,
                body: { credential },
              });
              if (active) onSignIn.current(result);
            } catch (problem) {
              if (!active) return;
              setError(problem.message);
            }
          },
        });
        let renderedWidth = 0;
        const render = () => {
          const width = Math.min(400, Math.floor(target.clientWidth));
          if (!width || width === renderedWidth) return;
          renderedWidth = width;
          target.replaceChildren();
          google.renderButton(target, {
            type: 'standard',
            theme: 'outline',
            size: 'large',
            shape: 'rectangular',
            text: 'continue_with',
            logo_alignment: 'center',
            width,
          });
        };
        observer = new ResizeObserver(render);
        observer.observe(target);
        render();
      })
      .catch((problem) => {
        if (active) setError(problem.message);
      });
    return () => {
      active = false;
      observer?.disconnect();
      target.replaceChildren();
    };
  }, [attempt, disabled, linkToken]);

  function restart() {
    setError('');
    setAttempt((current) => current + 1);
  }

  if (!clientId) return null;
  return (
    <div className="google-sign-in">
      <div className="google-button-slot" ref={button} hidden={!!error || disabled} />
      {error && (
        <>
          <p className="form-error" role="alert">
            {error}
          </p>
          <button type="button" className="button outline full" onClick={restart}>
            Retry Google sign-in
          </button>
        </>
      )}
    </div>
  );
}
