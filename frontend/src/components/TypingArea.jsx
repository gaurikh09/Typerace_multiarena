import React, { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { MousePointer2, ShieldCheck } from 'lucide-react';

const Letter = memo(function Letter({ char, state, caret }) {
  return (
    <span data-caret={caret || undefined} className={'letter ' + state + (caret ? ' caret' : '')}>
      {char === '\n' ? '↵\n' : char}
    </span>
  );
});

const passageGroupSize = 64;

const PassageGroup = memo(function PassageGroup({ chars, typed, caret }) {
  return chars.map((char, index) => (
    <Letter
      key={index}
      char={char}
      state={index < typed.length ? (typed[index] === char ? 'correct' : 'wrong') : 'pending'}
      caret={index === caret}
    />
  ));
});

export default function TypingArea({
  text,
  typed,
  enabled,
  settings,
  onKeyDown,
  onPaste,
  onBeforeInput,
}) {
  const input = useRef();
  const view = useRef();
  const scrollTarget = useRef(0);
  const [focused, setFocused] = useState(false);
  const groups = useMemo(() => {
    const chars = [...text];
    const result = [];
    for (let start = 0; start < chars.length; start += passageGroupSize) {
      result.push({ start, chars: chars.slice(start, start + passageGroupSize) });
    }
    return result;
  }, [text]);

  useEffect(() => {
    if (enabled) input.current?.focus({ preventScroll: true });
  }, [enabled]);

  function followCaret(animate) {
    const viewport = view.current;
    const caret = viewport?.querySelector('[data-caret]');
    if (!caret) return;
    const lineHeight = parseFloat(getComputedStyle(viewport).lineHeight);
    // The viewport owns the overflow. Measure from its content origin even while it scrolls.
    const top =
      caret.getBoundingClientRect().top - viewport.getBoundingClientRect().top + viewport.scrollTop;
    const row = Math.max(0, Math.floor((top + 0.5) / lineHeight));
    const target = Math.min(row * lineHeight, viewport.scrollHeight - viewport.clientHeight);
    if (target === scrollTarget.current && animate) return;
    scrollTarget.current = target;
    const reducedMotion =
      settings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const near = Math.abs(viewport.scrollTop - target) <= lineHeight + 1;
    viewport.scrollTo({
      top: target,
      behavior: animate && near && !reducedMotion ? 'smooth' : 'instant',
    });
  }

  useLayoutEffect(() => {
    scrollTarget.current = 0;
    view.current.scrollTop = 0;
  }, [text]);

  useLayoutEffect(() => {
    followCaret(true);
  }, [text, typed.length, settings.fontSize, settings.reducedMotion]);

  useEffect(() => {
    const observer = new ResizeObserver(() => followCaret(false));
    observer.observe(view.current);
    return () => observer.disconnect();
  }, [settings.reducedMotion]);

  const hasError = typed.length > 0 && typed.at(-1) !== text[typed.length - 1];

  return (
    <div
      className={
        'typing-shell' + (!focused && enabled ? ' unfocused' : '') + (hasError ? ' has-error' : '')
      }
      onClick={() => input.current?.focus({ preventScroll: true })}
    >
      <div className="typing-topline">
        <span>
          <span className={hasError ? 'status-dot offline' : 'status-dot'} />
          {hasError
            ? 'FIX ERROR TO ADVANCE'
            : enabled
              ? 'ENGINE ENGAGED · TYPE PASSAGE'
              : 'RACE PASSAGE'}
        </span>
        <span className="numeric">
          {typed.length} / {text.length} chars
        </span>
      </div>
      <div
        className="typing-view"
        ref={view}
        style={{ fontSize: settings.fontSize }}
        aria-hidden="true"
      >
        {groups.map(({ start, chars }) => (
          <PassageGroup
            key={start}
            chars={chars}
            typed={typed.slice(start, start + chars.length)}
            caret={
              typed.length >= start && typed.length < start + chars.length
                ? typed.length - start
                : -1
            }
          />
        ))}
        {typed.length === text.length && (
          <span className="caret" data-caret="true">
            {'\u200b'}
          </span>
        )}
      </div>
      <textarea
        ref={input}
        className="typing-input"
        aria-label="Type the race text here"
        aria-describedby="race-instructions"
        value=""
        onChange={() => {}}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onDrop={onPaste}
        onBeforeInput={onBeforeInput}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        disabled={!enabled}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck="false"
      />
      {!focused && enabled && (
        <button
          type="button"
          className="focus-prompt"
          onClick={() => input.current?.focus({ preventScroll: true })}
        >
          <MousePointer2 size={16} />
          Click here to engage typing
        </button>
      )}
      <div className="typing-bottomline" id="race-instructions">
        <span>
          <kbd>backspace</kbd> to fix mistakes · error-stop active
        </span>
        <span>
          <ShieldCheck size={14} /> 200ms keystroke batching · server-verified
        </span>
      </div>
    </div>
  );
}
