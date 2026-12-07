/* The guided tours.

   A step is data: a sentence, something on screen to point at, and optionally
   an action to perform before it. Two kinds of action, and the split is the
   whole reason this is not a slideshow:

     click    a real DOM click on a real control, dispatched the way the browser
              would. Used where the point is to show you where the button is.

     command  the same handler the button itself calls, reached through a bus
              each screen registers on mount. Used for the fiddly parts — the
              four steps of a migration, picking a field and a stage and a role
              — where synthesising twenty keystrokes would be slow to watch and
              would break the first time an input moved.

   Either way the tour drives the actual console against the actual kernel.
   There is no fixture and no private path: if a screen stops existing, its step
   fails with the selector it could not find rather than quietly showing
   something that is no longer true. Every write a tour makes is a write anybody
   could have made, which is why they all appear in the event log afterwards.

   Going back moves the guide, not the console. A step that published a version
   is not un-published by re-reading the step before it, and the control says so
   rather than leaving it to be discovered. */

import {
  createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo,
  useRef, useState, type ReactNode,
} from 'react';
import { TOURS, type Tour, type TourStep } from '../tours/index.ts';

type CommandFn = (args?: unknown) => unknown | Promise<unknown>;

interface TourValue {
  tour: Tour | null;
  index: number;
  playing: boolean;
  status: string | null;
  start(key: string): void;
  stop(): void;
  next(): void;
  prev(): void;
  togglePlay(): void;
  register(commands: Record<string, CommandFn>): () => void;
}

const Ctx = createContext<TourValue | null>(null);

export function useTour(): TourValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTour outside TourProvider');
  return v;
}

/** The commands a screen can perform, for as long as it is mounted. */
export function useTourCommands(commands: Record<string, CommandFn>): void {
  const { register } = useTour();
  const ref = useRef(commands);
  ref.current = commands;
  const keys = Object.keys(commands).sort().join('|');
  useEffect(() => {
    /* Forwarded through the ref so a handler always sees the current render's
       closure rather than the one it was registered with. */
    const proxied = Object.fromEntries(
      Object.keys(ref.current).map(k => [k, (args?: unknown) => ref.current[k](args)]),
    );
    return register(proxied);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [register, keys]);
}

const sleep = (ms: number): Promise<void> => new Promise(r => { setTimeout(r, ms); });

/** Wait for an element: the step after a navigation cannot assume the screen
    has mounted yet, and a fixed delay is a guess that eventually goes wrong. */
function waitFor(selector: string, timeout = 6000): Promise<Element | null> {
  const found = document.querySelector(selector);
  if (found) return Promise.resolve(found);
  return new Promise(resolve => {
    const started = Date.now();
    const done = (el: Element | null): void => {
      observer.disconnect(); clearInterval(poll); resolve(el);
    };
    const observer = new MutationObserver(() => {
      const el = document.querySelector(selector);
      if (el) done(el);
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    const poll = setInterval(() => {
      const el = document.querySelector(selector);
      if (el) done(el);
      else if (Date.now() - started > timeout) done(null);
    }, 100);
  });
}

export function TourProvider({ children }: { children: ReactNode }) {
  const [tour, setTour] = useState<Tour | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const commands = useRef(new Map<string, CommandFn>());
  const cancelled = useRef(0);
  const busy = useRef(false);

  const register = useCallback((map: Record<string, CommandFn>) => {
    for (const [k, fn] of Object.entries(map)) commands.current.set(k, fn);
    return () => { for (const k of Object.keys(map)) commands.current.delete(k); };
  }, []);

  /** A command may belong to a screen that is still mounting. */
  const runCommand = useCallback(async (name: string, args?: unknown) => {
    for (let waited = 0; waited < 4000; waited += 100) {
      const fn = commands.current.get(name);
      if (fn) return fn(args);
      await sleep(100);
    }
    throw new Error(`the tour asked for "${name}", which nothing on screen provides`);
  }, []);

  const perform = useCallback(async (step: TourStep) => {
    if (!step.action) return;
    if (step.action.do === 'go') {
      location.hash = `#/${step.action.view}`;
      await sleep(120);
      return;
    }
    if (step.action.do === 'click') {
      const el = await waitFor(step.action.target);
      if (!el) throw new Error(`could not find ${step.action.target}`);
      (el as HTMLElement).scrollIntoView({ block: 'center', behavior: 'smooth' });
      await sleep(160);
      (el as HTMLElement).click();
      return;
    }
    await runCommand(step.action.name, step.action.args);
  }, [runCommand]);

  const goTo = useCallback(async (target: number, withAction: boolean) => {
    if (!tour || busy.current) return;
    const token = cancelled.current;
    busy.current = true;
    setStatus(null);
    try {
      const step = tour.steps[target];
      if (!step) { setPlaying(false); return; }
      if (withAction && step.action) await perform(step);
      if (cancelled.current !== token) return;
      if (step.waitFor) {
        const el = await waitFor(step.waitFor);
        if (!el) throw new Error(`waited for ${step.waitFor} and it never appeared`);
      }
      if (cancelled.current !== token) return;
      setIndex(target);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
      setPlaying(false);
    } finally {
      busy.current = false;
    }
  }, [tour, perform]);

  const start = useCallback((key: string) => {
    const found = TOURS.find(t => t.key === key);
    if (!found) return;
    cancelled.current++;
    setTour(found);
    setIndex(-1);          // -1 so the effect below runs step 0 with its action
    setStatus(null);
    setPlaying(true);
  }, []);

  const stop = useCallback(() => {
    cancelled.current++;
    setPlaying(false); setTour(null); setIndex(0); setStatus(null);
  }, []);

  useEffect(() => {
    if (tour && index === -1) void goTo(0, true);
  }, [tour, index, goTo]);

  /* Auto-advance. The dwell is the step's own settle plus reading time, so a
     long sentence is not gone before it has been read. */
  useEffect(() => {
    if (!tour || !playing || index < 0 || busy.current) return;
    const step = tour.steps[index];
    if (!step) return;
    if (index >= tour.steps.length - 1) { setPlaying(false); return; }
    const dwell = Math.max(1600, step.settle ?? 1600) + step.body.length * 12;
    const timer = setTimeout(() => { void goTo(index + 1, true); }, dwell);
    return () => clearTimeout(timer);
  }, [tour, playing, index, goTo]);

  const next = useCallback(() => {
    if (!tour) return;
    setPlaying(false);
    void goTo(Math.min(index + 1, tour.steps.length - 1), true);
  }, [tour, index, goTo]);

  const prev = useCallback(() => {
    setPlaying(false);
    void goTo(Math.max(index - 1, 0), false);     // re-reading never re-performs
  }, [index, goTo]);

  const togglePlay = useCallback(() => setPlaying(p => !p), []);

  const value = useMemo<TourValue>(
    () => ({ tour, index, playing, status, start, stop, next, prev, togglePlay, register }),
    [tour, index, playing, status, start, stop, next, prev, togglePlay, register],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* ── The visible half ──────────────────────────────────────────────────────── */

interface Box { top: number; left: number; width: number; height: number }
const PAD = 7;

export function TourOverlay() {
  const { tour, index, playing, status, stop, next, prev, togglePlay } = useTour();
  const [box, setBox] = useState<Box | null>(null);
  const step = tour && index >= 0 ? tour.steps[index] : null;
  const target = step?.target;

  /* Follow the target: panels open, the page scrolls, and a spotlight that
     stays where the element used to be is worse than none. */
  useLayoutEffect(() => {
    if (!target) { setBox(null); return; }
    let frame = 0;
    const measure = (): void => {
      const el = document.querySelector(target);
      if (!el) { setBox(null); return; }
      const r = el.getBoundingClientRect();
      setBox({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
      frame = requestAnimationFrame(measure);
    };
    document.querySelector(target)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, [target, step?.id]);

  useEffect(() => {
    if (!tour) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') stop();
      else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
      else if (e.key === ' ' && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); togglePlay(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [tour, stop, next, prev, togglePlay]);

  if (!tour || !step) return null;

  const total = tour.steps.length;
  const centred = !box || step.placement === 'center';
  const at = centred ? null : place(box);

  return (
    <div className="tour-root" aria-live="polite">
      {/* The veil takes no pointer events. A tour here is a guide, not a modal —
          you can reach past it and take over, which is why the control says
          pause rather than cancel. */}
      <svg className="tour-veil" aria-hidden="true">
        <defs>
          <mask id="tour-cutout">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {box && <rect x={box.left} y={box.top} width={box.width} height={box.height} rx="9" fill="black" />}
          </mask>
        </defs>
        <rect x="0" y="0" width="100%" height="100%" className="tour-veil-fill" mask="url(#tour-cutout)" />
        {box && (
          <rect
            x={box.left} y={box.top} width={box.width} height={box.height} rx="9"
            className="tour-ring" fill="none"
          />
        )}
      </svg>

      <div
        className={`tour-callout ${centred ? 'centred' : ''}`}
        style={centred ? undefined : { top: at!.top, left: at!.left }}
        role="dialog" aria-label={step.title}
      >
        <div className="tour-head">
          <span className="tnum">{index + 1} / {total}</span>
          <span className="muted">{tour.title}</span>
        </div>
        <h3>{step.title}</h3>
        <p>{step.body}</p>
        {status && <p className="tour-error">The tour stopped: {status}</p>}
      </div>

      <div className="tour-bar">
        <div className="tour-progress"><div style={{ width: `${((index + 1) / total) * 100}%` }} /></div>
        <div className="tour-bar-inner">
          <button className="btn" onClick={prev} disabled={index === 0} title="Back — this moves the guide, not the console">←</button>
          <button className="btn primary" onClick={togglePlay}>{playing ? 'Pause' : 'Play'}</button>
          <button className="btn" onClick={next} disabled={index >= total - 1}>→</button>
          <span className="small muted" style={{ marginLeft: 8 }}>← → step · space play · esc exit</span>
          <button className="btn" style={{ marginLeft: 'auto' }} onClick={stop}>Exit</button>
        </div>
      </div>
    </div>
  );
}

/** Put the callout wherever there is room, preferring the side with the most. */
function place(box: Box): { top: number; left: number } {
  const W = 348, H = 200, GAP = 13;
  const vw = innerWidth, vh = innerHeight;
  const right = vw - (box.left + box.width);
  const below = vh - (box.top + box.height);
  const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

  if (right > W + GAP + 16) return { left: box.left + box.width + GAP, top: clamp(box.top, 16, vh - H - 96) };
  if (box.left > W + GAP + 16) return { left: box.left - W - GAP, top: clamp(box.top, 16, vh - H - 96) };
  if (below > H + GAP + 88) return { left: clamp(box.left, 16, vw - W - 16), top: box.top + box.height + GAP };
  return { left: clamp(box.left, 16, vw - W - 16), top: clamp(box.top - H - GAP, 16, vh - H - 96) };
}

/* ── The launcher ──────────────────────────────────────────────────────────── */

export function TourLauncher() {
  const { start, tour } = useTour();
  const [open, setOpen] = useState(false);
  useEffect(() => { if (tour) setOpen(false); }, [tour]);

  return (
    <div className="tour-launcher">
      <button className="btn" onClick={() => setOpen(o => !o)} data-tour="launcher">Show me</button>
      {open && (
        <>
          <div className="scrim" onClick={() => setOpen(false)} />
          <div className="tour-menu">
            <div className="tour-menu-head">
              <strong>Watch it work</strong>
              <p className="small muted">
                These click the real controls and make real changes — every one shows up in the
                history afterwards. Take over whenever you like.
              </p>
            </div>
            {TOURS.map(t => (
              <button key={t.key} className="tour-menu-item" onClick={() => start(t.key)}>
                <strong>{t.title}</strong>
                <span className="small muted">{t.subtitle}</span>
                <span className="small muted">{t.steps.length} steps · about {Math.round(t.steps.length * 7 / 30) / 2 || 0.5} min</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
