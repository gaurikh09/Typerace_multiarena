import React, { useState } from 'react';
import { ArrowRight, Check, FileText } from 'lucide-react';
import { useApp, api, modeLabels } from '../lib.jsx';
import { PageHeading, AccountGate } from '../components.jsx';
export default function SubmitText() {
  const { session } = useApp();
  const [body, setBody] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (!/^[\x20-\x7e\n]+$/.test(body)) {
      setError('Use standard keyboard characters only.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api('/texts', {
        token: session.token,
        method: 'POST',
        body: Object.fromEntries(new FormData(e.currentTarget)),
      });
      setSent(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page narrow">
      <PageHeading
        eyebrow="GOOD WORDS DESERVE A GOOD RACE"
        title="Add to the word pool."
        description="An original thought, a code snippet, a little Hinglish. Give the arena something fresh."
      />
      {!session || session.user.role === 'GUEST' ? (
        <AccountGate />
      ) : sent ? (
        <section className="panel empty">
          <Check size={30} className="accent" />
          <h2>Words received.</h2>
          <p>
            Your text is in the review queue. An admin will check it before it reaches the track.
          </p>
          <button
            className="button outline"
            onClick={() => {
              setSent(false);
              setBody('');
            }}
          >
            Submit another
          </button>
        </section>
      ) : (
        <form className="panel setup-panel" onSubmit={submit}>
          <div className="two-cols">
            <label>
              Text mode
              <select name="mode">
                {Object.entries(modeLabels).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Difficulty
              <select name="difficulty">
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </label>
          </div>
          <label>
            Your text
            <textarea
              name="body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              minLength={80}
              maxLength={400}
              required
              rows={6}
              placeholder="Something worth slowing down to type…"
            />
            <small>
              {body.length} / 400 characters · minimum 80 · standard keyboard characters
            </small>
          </label>
          <label>
            Source
            <input name="source" required maxLength={100} defaultValue="Original writing" />
          </label>
          <div className="text-preview">
            <span className="eyebrow">ON THE TRACK</span>
            <p>{body || 'Your words will appear here.'}</p>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="button primary full" disabled={busy}>
            {busy ? 'Sending…' : 'Send for review'}
            <ArrowRight size={18} />
          </button>
        </form>
      )}
    </div>
  );
}
