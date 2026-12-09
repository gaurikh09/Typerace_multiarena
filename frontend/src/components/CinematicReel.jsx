import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Clapperboard, Pause, Play, X } from 'lucide-react';
import { alpineChapters } from '../utils/alpineChapters.js';

const scenes = [
  {
    name: 'Starting lights',
    image: 'alpine-launch.webp',
    still: 'alpine-poster.webp',
    duration: 5000,
  },
  ...alpineChapters,
];

export default function CinematicReel({ reducedMotion = false }) {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const scene = scenes[index];
  const still = reducedMotion;

  useEffect(() => {
    if (!open || !playing || still) return;
    const next = window.setTimeout(() => {
      if (index === scenes.length - 1) setPlaying(false);
      else setIndex(index + 1);
    }, scene.duration);
    return () => window.clearTimeout(next);
  }, [open, playing, still, index, scene.duration]);

  function show() {
    setIndex(0);
    setPlaying(!still);
    setOpen(true);
    dialog.current.showModal();
  }

  function step(direction) {
    setIndex(index + direction);
    setPlaying(false);
  }

  return (
    <>
      <button className="button outline cinematic-launch" type="button" onClick={show}>
        <Clapperboard size={17} /> Watch race cinematic
      </button>
      <dialog
        className="cinematic-reel"
        ref={dialog}
        aria-labelledby="cinematic-title"
        onClose={() => {
          setOpen(false);
          setPlaying(false);
        }}
      >
        {open && (
          <>
            <div className="cinematic-heading">
              <h2 id="cinematic-title">Alpine race cinematic</h2>
              <button
                type="button"
                className="icon-button"
                aria-label="Close cinematic"
                onClick={() => dialog.current.close()}
              >
                <X size={19} />
              </button>
            </div>
            <div className="cinematic-screen">
              <img
                key={index}
                src={
                  '/cinematics/' + ((!playing || still) && scene.still ? scene.still : scene.image)
                }
                alt={scene.name}
              />
            </div>
            <div className="cinematic-controls">
              <span aria-live="polite">
                {scene.name} · {index + 1} / {scenes.length}
              </span>
              <div>
                <button
                  className="icon-button"
                  type="button"
                  aria-label="Previous shot"
                  disabled={index === 0}
                  onClick={() => step(-1)}
                >
                  <ChevronLeft size={18} />
                </button>
                {!still && (
                  <button
                    className="icon-button"
                    type="button"
                    aria-label={playing ? 'Pause cinematic' : 'Play cinematic'}
                    onClick={() => setPlaying(!playing)}
                  >
                    {playing ? <Pause size={18} /> : <Play size={18} />}
                  </button>
                )}
                <button
                  className="icon-button"
                  type="button"
                  aria-label="Next shot"
                  disabled={index === scenes.length - 1}
                  onClick={() => step(1)}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
