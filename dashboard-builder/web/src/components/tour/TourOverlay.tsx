/* The tour's visible half: a spotlight cut out of a veil, a callout beside it,
   and a transport bar.

   The veil does not take pointer events. A tour here is a guide, not a modal —
   you can reach past it and take the canvas at any point, which is the whole
   reason the controls say "pause" rather than "cancel". */
import { useEffect, useLayoutEffect, useState } from 'react';
import { useTour } from './TourEngine';

interface Box { top: number; left: number; width: number; height: number }

const PAD = 8;

export function TourOverlay() {
  const { tutorial, index, playing, speed, status, stop, next, prev, togglePlay, setSpeed } = useTour();
  const [box, setBox] = useState<Box | null>(null);
  const step = tutorial && index >= 0 ? tutorial.steps[index] : null;

  // Follow the target: it can move as panels open, and the page can scroll.
  useLayoutEffect(() => {
    if (!step?.target) { setBox(null); return; }
    let frame = 0;
    const measure = () => {
      const el = document.querySelector(step.target!);
      if (!el) { setBox(null); return; }
      const r = el.getBoundingClientRect();
      setBox({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
      frame = requestAnimationFrame(measure);
    };
    const el = document.querySelector(step.target);
    el?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, [step?.target, step?.id]);

  useEffect(() => {
    if (!tutorial) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { stop(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
      else if (e.key === ' ' && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); togglePlay(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tutorial, stop, next, prev, togglePlay]);

  if (!tutorial || !step) return null;

  const total = tutorial.steps.length;
  const centred = !box || step.placement === 'center';
  const callout = centred ? null : placeCallout(box!);

  return (
    <div className="tour-root" aria-live="polite">
      <svg className="tour-veil" aria-hidden="true">
        <defs>
          <mask id="tour-cutout">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {box && <rect x={box.left} y={box.top} width={box.width} height={box.height} rx="10" fill="black" />}
          </mask>
        </defs>
        <rect x="0" y="0" width="100%" height="100%" className="tour-veil-fill" mask="url(#tour-cutout)" />
        {box && (
          <rect x={box.left} y={box.top} width={box.width} height={box.height} rx="10"
                className="tour-ring" fill="none" />
        )}
      </svg>

      <div
        className={`tour-callout ${centred ? 'centred' : ''}`}
        style={centred ? undefined : { top: callout!.top, left: callout!.left, width: 352 }}
        role="dialog" aria-label={step.title}
      >
        <div className="tour-callout-head">
          <span className="tour-step-count tnum">{index + 1} / {total}</span>
          <span className="tour-tutorial-name">{tutorial.title}</span>
        </div>
        <h3 className="tour-callout-title">{step.title}</h3>
        {/* Step copy is authored in the seed and holds a little inline markup
            (<code>, <em>); it is ours, not user input. */}
        <p className="tour-callout-body" dangerouslySetInnerHTML={{ __html: step.body }} />
        {status && <p className="tour-error">The tour stopped: {status}</p>}
      </div>

      <div className="tour-bar">
        <div className="tour-progress" aria-hidden="true">
          <div className="tour-progress-fill" style={{ width: `${((index + 1) / total) * 100}%` }} />
        </div>
        <div className="tour-bar-inner">
          <button className="btn btn-ghost btn-sm" onClick={prev} disabled={index === 0}
                  title="Back — moves the guide, not the application">←</button>
          <button className="btn btn-primary btn-sm tour-play" onClick={togglePlay}>
            {playing ? '❚❚ Pause' : '▶ Play'}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={next} disabled={index >= total - 1}>→</button>

          <span className="tour-sep" />

          <div className="tour-speed" role="group" aria-label="Playback speed">
            {[0.5, 1, 2].map((s) => (
              <button key={s} className={`tour-speed-btn ${speed === s ? 'on' : ''}`} onClick={() => setSpeed(s)}>
                {s}×
              </button>
            ))}
          </div>

          <span className="tour-sep" />

          <span className="tour-hint muted">← → step · space play · esc exit</span>
          <button className="btn btn-ghost btn-sm" onClick={stop}>Exit</button>
        </div>
      </div>
    </div>
  );
}

/** Put the callout wherever there is room, preferring the side with the most. */
function placeCallout(box: Box): { top: number; left: number } {
  const W = 352, H = 210, GAP = 14;
  const vw = window.innerWidth, vh = window.innerHeight;

  const right = vw - (box.left + box.width);
  const below = vh - (box.top + box.height);

  let left: number, top: number;
  if (right > W + GAP + 16) {
    left = box.left + box.width + GAP;
    top = clamp(box.top, 16, vh - H - 96);
  } else if (box.left > W + GAP + 16) {
    left = box.left - W - GAP;
    top = clamp(box.top, 16, vh - H - 96);
  } else if (below > H + GAP + 90) {
    left = clamp(box.left, 16, vw - W - 16);
    top = box.top + box.height + GAP;
  } else {
    left = clamp(box.left, 16, vw - W - 16);
    top = clamp(box.top - H - GAP, 16, vh - H - 96);
  }
  return { top, left };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/* The launcher in the top bar. */
export function TourLauncher({ tutorials }: { tutorials: { key: string; title: string; subtitle: string; est_seconds: number; step_count: number }[] }) {
  const { start, tutorial } = useTour();
  const [open, setOpen] = useState(false);

  useEffect(() => { if (tutorial) setOpen(false); }, [tutorial]);

  return (
    <div className="tour-launcher">
      <button className="btn btn-primary" data-tour="tour-launcher" onClick={() => setOpen((o) => !o)}>
        Guided tour
      </button>
      {open && (
        <>
          <div className="popover-scrim" onClick={() => setOpen(false)} />
          <div className="popover tour-menu">
            <div className="popover-head">
              <strong>Watch it work</strong>
              <p className="muted">The tour clicks the real controls and calls the real endpoints. Take over whenever you like.</p>
            </div>
            {tutorials.map((t) => (
              <button key={t.key} className="tour-menu-item" onClick={() => void start(t.key)}>
                <span className="tour-menu-title">{t.title}</span>
                <span className="tour-menu-sub">{t.subtitle}</span>
                <span className="tour-menu-meta muted">
                  {t.step_count} steps · about {Math.round(t.est_seconds / 30) / 2} min
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
