/* Shared chart machinery: measuring, scales, the tooltip, the legend.

   Specs that are fixed across every chart in the app and so live here rather
   than being re-decided per chart:

     bars          at most 24px thick, 4px rounded at the data end and square
                   at the baseline, with a 2px surface gap between neighbours
     lines         2px, round join and cap
     markers       8px across minimum, with a 2px ring in the surface colour
                   so they stay legible where they overlap
     grid + axes   solid hairlines one step off the surface, never dashed
     text          always a text token, never the series colour — identity
                   comes from the coloured mark beside the label
*/
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export const SERIES = [
  'var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)',
  'var(--series-5)', 'var(--series-6)', 'var(--series-7)', 'var(--series-8)',
];

/** Colour follows the entity, never its rank — so a series keeps its hue when
    a filter changes which series are on screen. The index comes from a stable
    sorted key list, not from the row order of the current result. */
export function seriesColor(key: string, order: string[]): string {
  const i = order.indexOf(key);
  return SERIES[(i < 0 ? 0 : i) % SERIES.length];
}

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((s) => (Math.abs(s.w - width) > 1 || Math.abs(s.h - height) > 1 ? { w: width, h: height } : s));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/* ── tooltip ──────────────────────────────────────────────────────────────
   A tooltip enhances and never gates: every value it shows is also in the
   table view, which every widget can switch to. */
export interface TipState { x: number; y: number; title: string; rows: { label: string; value: string; color?: string }[] }

export function useTooltip() {
  const [tip, setTip] = useState<TipState | null>(null);
  const show = useCallback((t: TipState) => setTip(t), []);
  const hide = useCallback(() => setTip(null), []);
  return { tip, show, hide };
}

export function Tooltip({ tip, container }: { tip: TipState | null; container: { w: number; h: number } }) {
  if (!tip) return null;
  // Flip before the edge rather than after, so it never leaves the card.
  const flipX = tip.x > container.w - 150;
  const flipY = tip.y < 70;
  return (
    <div
      className="chart-tip"
      style={{
        left: tip.x, top: tip.y,
        transform: `translate(${flipX ? 'calc(-100% - 12px)' : '12px'}, ${flipY ? '8px' : 'calc(-100% - 10px)'})`,
      }}
      role="tooltip"
    >
      <div className="chart-tip-title">{tip.title}</div>
      {tip.rows.map((r, i) => (
        <div className="chart-tip-row" key={i}>
          {r.color && <span className="chart-tip-swatch" style={{ background: r.color }} />}
          <span className="chart-tip-label">{r.label}</span>
          <span className="chart-tip-value tnum">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

/** A legend is always present for two or more series; one series never gets a
    box, because the title already names what is plotted. */
export function Legend({ items }: { items: { key: string; label: string; color: string }[] }) {
  if (items.length < 2) return null;
  return (
    <div className="chart-legend">
      {items.map((it) => (
        <span className="chart-legend-item" key={it.key}>
          <span className="chart-legend-swatch" style={{ background: it.color }} />
          {it.label}
        </span>
      ))}
    </div>
  );
}

/** Truncate to fit, and let the tooltip carry the rest — never clip. */
export function fitLabel(text: string, px: number, charWidth = 6.4): string {
  const max = Math.max(1, Math.floor(px / charWidth));
  return text.length <= max ? text : `${text.slice(0, Math.max(1, max - 1))}…`;
}

export function ChartFrame(
  { children, onLeave, tip }:
  { children: (size: { w: number; h: number }) => ReactNode; onLeave?: () => void; tip?: TipState | null },
) {
  const [ref, size] = useSize<HTMLDivElement>();
  return (
    <div className="chart-frame" ref={ref} onMouseLeave={onLeave}>
      {size.w > 0 ? children(size) : null}
      <Tooltip tip={tip ?? null} container={size} />
    </div>
  );
}

/** Respect a reader who has asked for less motion. */
export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    on(); mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}
