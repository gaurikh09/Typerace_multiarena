import { useEffect, useRef, useState } from 'react';
import { playKeySound } from '../utils/sound.js';
import { recordCarStep } from '../utils/carMotion.js';
export function useTyping({ socket, run, now, enabled, sound }) {
  const [typed, setTyped] = useState(''),
    [submitted, setSubmitted] = useState(0),
    [networkError, setNetworkError] = useState('');
  const typedRef = useRef(''),
    queue = useRef([]),
    seq = useRef(0);
  const [mistakes, setMistakes] = useState(0);
  const total = useRef(0);
  const motion = useRef({ raceId: null, position: 0, steps: [] });
  useEffect(() => {
    if (!run) return;
    queue.current = [];
    seq.current = 0;
    typedRef.current = '';
    total.current = 0;
    setMistakes(0);
    setNetworkError('');
    setSubmitted(0);
    let value = '';
    for (const { k } of run.restoredKeys || []) {
      if (k === 'Backspace') value = value.slice(0, -1);
      else if (value.at(-1) === run.text[value.length - 1] || !value) value += k;
    }
    typedRef.current = value;
    const lastWrong = value.length > 0 && value.at(-1) !== run.text[value.length - 1];
    motion.current = { raceId: run.raceId, position: value.length - Number(lastWrong), steps: [] };
    setTyped(value);
    seq.current = run.nextSeq || 0;
  }, [run]);
  useEffect(() => {
    if (!socket || !run) return;
    let active = true;
    const retry = new Map();
    function send(payload, attempt = 0) {
      socket.timeout(3000).emit('race:keys', payload, (error, response) => {
        if (!active) return;
        if (error) {
          if (attempt < 3) {
            const timer = setTimeout(() => {
              retry.delete(payload.seq);
              send(payload, attempt + 1);
            }, 300);
            retry.set(payload.seq, timer);
          } else setNetworkError('Keystroke delivery interrupted. Reconnect within 15 seconds.');
        } else if (!response?.success) {
          if (response?.error?.code !== 'RACE_NOT_RUNNING')
            setNetworkError(response?.error?.message || 'Keys were not accepted.');
        } else {
          setSubmitted((s) => s + payload.keys.length);
          setNetworkError('');
        }
      });
    }
    const timer = setInterval(() => {
      if (!socket.connected || !queue.current.length) return;
      const keys = queue.current.splice(0, 60);
      send({ raceId: run.raceId, seq: seq.current++, keys });
    }, 200);
    const signal = (type) => socket.emit('race:signal', { type });
    const blur = () => signal('blur'),
      focus = () => signal('focus');
    const visibility = () => signal(document.hidden ? 'blur' : 'focus');
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      active = false;
      clearInterval(timer);
      for (const id of retry.values()) clearTimeout(id);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [socket, run]);
  function accept(k) {
    if (!run || !enabled || now() < run.startAt || typedRef.current === run.text) return;
    const t = Math.max(0, Math.round(now() - run.startAt));
    queue.current.push({ k, t });
    const current = typedRef.current;
    let next = current;
    if (k === 'Backspace') next = current.slice(0, -1);
    else {
      total.current++;
      const blocked = current.length > 0 && current.at(-1) !== run.text[current.length - 1];
      if (blocked || k !== run.text[current.length]) setMistakes((m) => m + 1);
      if (!blocked) next = current + k;
      if (sound) playKeySound(sound, blocked);
    }
    typedRef.current = next;
    const lastWrong = next.length > 0 && next.at(-1) !== run.text[next.length - 1];
    recordCarStep(motion.current, next.length - Number(lastWrong), performance.now());
    setTyped(next);
  }
  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    if (e.key === 'Backspace' || e.key === 'Enter' || e.key.length === 1) {
      e.preventDefault();
      accept(e.key === 'Enter' ? '\n' : e.key);
    }
  }
  function onPaste(e) {
    e.preventDefault();
    if (enabled) socket?.emit('race:signal', { type: 'paste' });
  }
  return {
    motion,
    typed,
    onKeyDown,
    onPaste,
    onBeforeInput: (e) => {
      if (e.nativeEvent.inputType === 'insertText' && e.nativeEvent.data?.length === 1) {
        e.preventDefault();
        accept(e.nativeEvent.data);
      }
    },
    mistakes,
    accuracy: total.current ? Math.round(((total.current - mistakes) / total.current) * 100) : 100,
    submitted,
    networkError,
  };
}
