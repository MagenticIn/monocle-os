/* ============================================================================
   The guided tour.

   A tutorial is a list of steps fetched from the database. Each step may carry
   an action, and the engine performs it before putting the callout on screen:

     click    a real DOM click on a real control, dispatched the way the
              browser would. Used where the point is to show you where the
              button is.

     command  the same handler the button itself calls, reached through a bus
              that each page registers on mount. Used for the fiddly parts —
              filling in an aggregate's group-by and two measures — where
              synthesising twenty keystrokes would be slow to watch and would
              break the first time an input moved.

   Both drive the real application against the real API. The tour has no
   private path into the app and no fixture of its own: if a screen stops
   existing, its step fails with the selector it could not find rather than
   quietly showing something that is no longer true.

   Going back moves the guide, not the application — a step that added a node
   is not undone by re-reading the step before it. That is stated in the
   controls rather than left to be discovered.
   ============================================================================ */
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react';
import { api, type Tutorial, type TourStep } from '../../lib/api';

type CommandFn = (args: any) => unknown | Promise<unknown>;

interface TourContextValue {
  tutorial: Tutorial | null;
  index: number;
  playing: boolean;
  speed: number;
  status: string | null;
  start: (key: string) => Promise<void>;
  stop: () => void;
  next: () => void;
  prev: () => void;
  togglePlay: () => void;
  setSpeed: (n: number) => void;
  register: (commands: Record<string, CommandFn>) => () => void;
}

const TourContext = createContext<TourContextValue | null>(null);

export const useTour = () => {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error('useTour outside TourProvider');
  return ctx;
};

/** Register the commands a page can perform, for as long as it is mounted. */
export function useTourCommands(commands: Record<string, CommandFn>) {
  const { register } = useTour();
  const ref = useRef(commands);
  ref.current = commands;
  const keys = Object.keys(commands).sort().join('|');
  useEffect(() => {
    // Forward through the ref so a handler always sees this render's closure.
    const proxied = Object.fromEntries(
      Object.keys(ref.current).map((k) => [k, (args: any) => ref.current[k](args)]),
    );
    return register(proxied);
  }, [register, keys]);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Wait for an element, because the step after a navigation cannot assume the
    page has mounted yet. */
function waitForSelector(selector: string, timeout = 8000): Promise<Element | null> {
  const found = document.querySelector(selector);
  if (found) return Promise.resolve(found);
  return new Promise((resolve) => {
    const started = Date.now();
    const observer = new MutationObserver(() => {
      const el = document.querySelector(selector);
      if (el) { observer.disconnect(); clearInterval(poll); resolve(el); }
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    const poll = setInterval(() => {
      const el = document.querySelector(selector);
      if (el) { observer.disconnect(); clearInterval(poll); resolve(el); }
      else if (Date.now() - started > timeout) { observer.disconnect(); clearInterval(poll); resolve(null); }
    }, 120);
  });
}

export function TourProvider({ children }: { children: ReactNode }) {
  const [tutorial, setTutorial] = useState<Tutorial | null>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [status, setStatus] = useState<string | null>(null);

  const commands = useRef(new Map<string, CommandFn>());
  const cancelled = useRef(0);   // bumped on stop, so an in-flight step aborts
  const busy = useRef(false);

  const register = useCallback((map: Record<string, CommandFn>) => {
    for (const [k, fn] of Object.entries(map)) commands.current.set(k, fn);
    return () => { for (const k of Object.keys(map)) commands.current.delete(k); };
  }, []);

  /** A command may belong to a page that is still mounting, so give it a moment. */
  const runCommand = useCallback(async (name: string, args: any) => {
    for (let waited = 0; waited < 4000; waited += 100) {
      const fn = commands.current.get(name);
      if (fn) return fn(args);
      await sleep(100);
    }
    throw new Error(`the tour asked for "${name}", which nothing on screen provides`);
  }, []);

  const perform = useCallback(async (step: TourStep) => {
    if (!step.action) return;
    if (step.action.do === 'click') {
      const el = await waitForSelector(step.action.target!, 6000);
      if (!el) throw new Error(`the tour could not find ${step.action.target}`);
      (el as HTMLElement).scrollIntoView({ block: 'center', behavior: 'smooth' });
      await sleep(180);
      (el as HTMLElement).click();
    } else if (step.action.do === 'command') {
      await runCommand(step.action.name!, step.action.args);
    }
  }, [runCommand]);

  const goTo = useCallback(async (target: number, withAction: boolean) => {
    const t = tutorial;
    if (!t || busy.current) return;
    const token = cancelled.current;
    busy.current = true;
    setStatus(null);
    try {
      const step = t.steps[target];
      if (!step) { setPlaying(false); return; }
      if (withAction && step.action) await perform(step);
      if (cancelled.current !== token) return;
      if (step.waitFor) {
        const el = await waitForSelector(step.waitFor, 8000);
        if (!el) throw new Error(`waited for ${step.waitFor} and it never appeared`);
      }
      if (cancelled.current !== token) return;
      setIndex(target);
    } catch (e: any) {
      setStatus(e?.message ?? String(e));
      setPlaying(false);
    } finally {
      busy.current = false;
    }
  }, [tutorial, perform]);

  const start = useCallback(async (key: string) => {
    const t = await api.tutorial(key);
    cancelled.current++;
    setTutorial(t);
    setIndex(-1);          // -1 so the effect below runs step 0 with its action
    setStatus(null);
    setPlaying(true);
  }, []);

  const stop = useCallback(() => {
    cancelled.current++;
    setPlaying(false);
    setTutorial(null);
    setIndex(0);
    setStatus(null);
  }, []);

  // Kick off step 0 once a tutorial is loaded.
  useEffect(() => {
    if (tutorial && index === -1) void goTo(0, true);
  }, [tutorial, index, goTo]);

  // Auto-advance. The dwell is each step's own `settle`, scaled by the speed
  // control, with a floor so nothing flashes past unread.
  useEffect(() => {
    if (!tutorial || !playing || index < 0 || busy.current) return;
    const step = tutorial.steps[index];
    if (!step) return;
    if (index >= tutorial.steps.length - 1) { setPlaying(false); return; }
    const base = Math.max(1500, step.settle ?? 1500) + step.body.length * 11;
    const timer = setTimeout(() => { void goTo(index + 1, true); }, base / speed);
    return () => clearTimeout(timer);
  }, [tutorial, playing, index, speed, goTo]);

  const next = useCallback(() => {
    if (!tutorial) return;
    setPlaying(false);
    void goTo(Math.min(index + 1, tutorial.steps.length - 1), true);
  }, [tutorial, index, goTo]);

  const prev = useCallback(() => {
    setPlaying(false);
    void goTo(Math.max(index - 1, 0), false);   // re-reading never re-performs
  }, [index, goTo]);

  const togglePlay = useCallback(() => setPlaying((p) => !p), []);

  const value = useMemo<TourContextValue>(() => ({
    tutorial, index, playing, speed, status,
    start, stop, next, prev, togglePlay, setSpeed, register,
  }), [tutorial, index, playing, speed, status, start, stop, next, prev, togglePlay, register]);

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}
