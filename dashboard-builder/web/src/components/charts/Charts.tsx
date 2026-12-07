/* The chart forms. Five of them, plus a table — chosen by what the data's job
   is, not by what looks lively:

     kpi      one number. When the story is a single value, a chart is the
              wrong form and a stat tile is the right one
     column   magnitude across a handful of named categories
     bar      the same, turned on its side when the labels are long
     line     change over time
     donut    part-to-whole at a glance, six segments at most
     table    every column, every row — the twin every chart here can switch to
*/
import { formatValue, niceTicks, niceTicksRange, titleCase, type Format } from '../../lib/format';
import {
  ChartFrame, Legend, fitLabel, seriesColor, useTooltip, SERIES,
} from './primitives';

export interface ChartProps {
  rows: Record<string, any>[];
  encoding: Record<string, any>;
  height?: number;
}

const EMPTY = <div className="chart-empty">No rows. The workflow ran and returned nothing.</div>;

/* ── stat tile ──────────────────────────────────────────────────────────── */
export function Kpi({ rows, encoding }: ChartProps) {
  if (!rows.length) return EMPTY;
  const row = rows[0];
  const value = row[encoding.value ?? Object.keys(row)[0]];
  const secondary = encoding.secondary ? row[encoding.secondary] : null;

  return (
    <div className="kpi">
      {/* Proportional figures, not tabular: at display size tabular makes a
          number like 121 look loose. */}
      <div className="kpi-value">{formatValue(value, (encoding.format ?? 'auto') as Format)}</div>
      {secondary != null && (
        <div className="kpi-secondary">
          <span className="tnum">{formatValue(secondary, (encoding.secondaryFormat ?? 'auto') as Format)}</span>
          {' '}{encoding.secondaryLabel ?? titleCase(encoding.secondary)}
        </div>
      )}
    </div>
  );
}

/* ── columns ────────────────────────────────────────────────────────────── */
export function ColumnChart({ rows, encoding }: ChartProps) {
  const { tip, show, hide } = useTooltip();
  const xKey = encoding.x, yKey = encoding.y;
  const fmt = (encoding.valueFormat ?? 'auto') as Format;
  if (!rows.length || !xKey || !yKey) return EMPTY;

  return (
    <ChartFrame onLeave={hide} tip={tip}>
      {({ w, h }) => {
        const pad = { t: 14, r: 12, b: 34, l: 46 };
        const iw = Math.max(10, w - pad.l - pad.r);
        const ih = Math.max(10, h - pad.t - pad.b);
        const max = Math.max(...rows.map((r) => Number(r[yKey]) || 0), 0);
        const ticks = niceTicks(max);
        const top = ticks[ticks.length - 1] || 1;
        const band = iw / rows.length;
        // Cap the thickness and let the leftover be air — never fill the slot.
        const bw = Math.min(24, Math.max(6, band - 10));

        return (
          <svg width={w} height={h} role="img" aria-label={`${titleCase(yKey)} by ${titleCase(xKey)}`}>
            {ticks.map((t) => {
              const y = pad.t + ih - (t / top) * ih;
              return (
                <g key={t}>
                  <line x1={pad.l} x2={w - pad.r} y1={y} y2={y}
                        stroke={t === 0 ? 'var(--baseline)' : 'var(--gridline)'} strokeWidth={1} shapeRendering="crispEdges" />
                  <text x={pad.l - 8} y={y + 3.5} textAnchor="end" className="axis-text tnum">
                    {formatValue(t, fmt === 'currency' ? 'compactCurrency' : fmt)}
                  </text>
                </g>
              );
            })}

            {rows.map((r, i) => {
              const v = Number(r[yKey]) || 0;
              const bh = top > 0 ? (v / top) * ih : 0;
              const x = pad.l + i * band + (band - bw) / 2;
              const y = pad.t + ih - bh;
              const label = String(r[xKey] ?? '');
              return (
                <g key={i}
                   onMouseMove={(e) => show({
                     x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY, title: label,
                     rows: [{ label: titleCase(yKey), value: formatValue(v, fmt), color: SERIES[0] }],
                   })}>
                  {/* The hit target is the whole band, not the bar. */}
                  <rect x={pad.l + i * band} y={pad.t} width={band} height={ih} fill="transparent" />
                  <path d={roundedTop(x, y, bw, Math.max(bh, v > 0 ? 2 : 0), 4)} fill={SERIES[0]} />
                  <text x={pad.l + i * band + band / 2} y={h - 12} textAnchor="middle" className="axis-text">
                    {fitLabel(label, band - 4)}
                  </text>
                </g>
              );
            })}
          </svg>
        );
      }}
    </ChartFrame>
  );
}

/** A column with a 4px radius at the data end and square corners on the baseline. */
function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h);
  return `M${x},${y + h} L${x},${y + rad} Q${x},${y} ${x + rad},${y} L${x + w - rad},${y} Q${x + w},${y} ${x + w},${y + rad} L${x + w},${y + h} Z`;
}
function roundedRight(x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, h / 2, w);
  return `M${x},${y} L${x + w - rad},${y} Q${x + w},${y} ${x + w},${y + rad} L${x + w},${y + h - rad} Q${x + w},${y + h} ${x + w - rad},${y + h} L${x},${y + h} Z`;
}

/* ── bars ───────────────────────────────────────────────────────────────── */
export function BarChart({ rows, encoding }: ChartProps) {
  const { tip, show, hide } = useTooltip();
  const xKey = encoding.x, yKey = encoding.y;
  const fmt = (encoding.valueFormat ?? 'auto') as Format;
  if (!rows.length || !xKey || !yKey) return EMPTY;

  return (
    <ChartFrame onLeave={hide} tip={tip}>
      {({ w, h }) => {
        const labelW = Math.min(130, Math.max(70, w * 0.26));
        const valueW = 62;
        const pad = { t: 10, r: valueW, b: 10, l: labelW };
        const iw = Math.max(10, w - pad.l - pad.r);
        const ih = Math.max(10, h - pad.t - pad.b);
        const max = Math.max(...rows.map((r) => Number(r[yKey]) || 0), 0) || 1;
        const band = ih / rows.length;
        const bh = Math.min(24, Math.max(6, band - 10));

        return (
          <svg width={w} height={h} role="img" aria-label={`${titleCase(yKey)} by ${titleCase(xKey)}`}>
            <line x1={pad.l} x2={pad.l} y1={pad.t} y2={pad.t + ih} stroke="var(--baseline)" strokeWidth={1} shapeRendering="crispEdges" />
            {rows.map((r, i) => {
              const v = Number(r[yKey]) || 0;
              const bwPx = Math.max((v / max) * iw, v > 0 ? 2 : 0);
              const y = pad.t + i * band + (band - bh) / 2;
              const label = String(r[xKey] ?? '');
              return (
                <g key={i}
                   onMouseMove={(e) => show({
                     x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY, title: label,
                     rows: [{ label: titleCase(yKey), value: formatValue(v, fmt), color: SERIES[0] }],
                   })}>
                  <rect x={0} y={pad.t + i * band} width={w} height={band} fill="transparent" />
                  <text x={pad.l - 10} y={y + bh / 2 + 4} textAnchor="end" className="axis-text">
                    {fitLabel(label, labelW - 14)}
                  </text>
                  <path d={roundedRight(pad.l, y, bwPx, bh, 4)} fill={SERIES[0]} />
                  {/* Bars get the value at the tip — the label always fits,
                      because the gutter was reserved for it. */}
                  <text x={pad.l + bwPx + 8} y={y + bh / 2 + 4} className="value-text tnum">
                    {formatValue(v, fmt)}
                  </text>
                </g>
              );
            })}
          </svg>
        );
      }}
    </ChartFrame>
  );
}

/* ── line ───────────────────────────────────────────────────────────────── */
export function LineChart({ rows, encoding }: ChartProps) {
  const { tip, show, hide } = useTooltip();
  const xKey = encoding.x, yKey = encoding.y, sKey = encoding.series;
  const fmt = (encoding.valueFormat ?? 'auto') as Format;
  if (!rows.length || !xKey || !yKey) return EMPTY;

  const xs = [...new Set(rows.map((r) => String(r[xKey])))].sort();
  const keys = sKey ? [...new Set(rows.map((r) => String(r[sKey])))].sort() : ['__one'];
  const bySeries = new Map(keys.map((k) => [k, new Map<string, number>()]));
  for (const r of rows) {
    const k = sKey ? String(r[sKey]) : '__one';
    bySeries.get(k)?.set(String(r[xKey]), Number(r[yKey]) || 0);
  }
  const legend = sKey ? keys.map((k) => ({ key: k, label: k, color: seriesColor(k, keys) })) : [];

  return (
    <>
      <Legend items={legend} />
      <ChartFrame onLeave={hide} tip={tip}>
        {({ w, h }) => {
          const pad = { t: 14, r: 16, b: 30, l: 46 };
          const iw = Math.max(10, w - pad.l - pad.r);
          const ih = Math.max(10, h - pad.t - pad.b);
          const values = rows.map((r) => Number(r[yKey]) || 0);
          // A negative floor — vendors delivering early, a drawdown — is part
          // of the story, so the scale is stepped across the whole range
          // rather than counted up from zero.
          const rawMax = Math.max(...values, 0);
          const rawMin = Math.min(...values, 0);
          const ticks = niceTicksRange(rawMin, rawMax || 1);
          const floor = ticks[0];
          const top = ticks[ticks.length - 1] || 1;
          const span = top - floor || 1;
          const X = (v: string) => pad.l + (xs.length === 1 ? iw / 2 : (xs.indexOf(v) / (xs.length - 1)) * iw);
          const Y = (v: number) => pad.t + ih - ((v - floor) / span) * ih;

          const everyNth = Math.ceil(xs.length / Math.max(2, Math.floor(iw / 62)));

          return (
            <svg width={w} height={h} role="img" aria-label={`${titleCase(yKey)} over ${titleCase(xKey)}`}
                 onMouseMove={(e) => {
                   const px = e.nativeEvent.offsetX;
                   const i = Math.round(((px - pad.l) / iw) * (xs.length - 1));
                   const xv = xs[Math.min(xs.length - 1, Math.max(0, i))];
                   if (!xv) return;
                   show({
                     x: X(xv), y: pad.t,
                     title: formatValue(xv, 'month'),
                     rows: keys.filter((k) => bySeries.get(k)?.has(xv)).map((k) => ({
                       label: sKey ? k : titleCase(yKey),
                       value: formatValue(bySeries.get(k)!.get(xv)!, fmt),
                       color: sKey ? seriesColor(k, keys) : SERIES[0],
                     })),
                   });
                 }}>
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={pad.l} x2={w - pad.r} y1={Y(t)} y2={Y(t)}
                        stroke={t === 0 ? 'var(--baseline)' : 'var(--gridline)'} strokeWidth={1} shapeRendering="crispEdges" />
                  <text x={pad.l - 8} y={Y(t) + 3.5} textAnchor="end" className="axis-text tnum">
                    {formatValue(t, fmt === 'currency' ? 'compactCurrency' : fmt)}
                  </text>
                </g>
              ))}

              {tip && <line x1={tip.x} x2={tip.x} y1={pad.t} y2={pad.t + ih} stroke="var(--baseline)" strokeWidth={1} />}

              {keys.map((k) => {
                const series = bySeries.get(k)!;
                const pts = xs.filter((x) => series.has(x)).map((x) => [X(x), Y(series.get(x)!)] as const);
                if (!pts.length) return null;
                const color = sKey ? seriesColor(k, keys) : SERIES[0];
                const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
                const last = pts[pts.length - 1];
                return (
                  <g key={k}>
                    <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                    {/* End marker: 8px across, with a 2px ring in the surface
                        colour so it stays legible where series cross. */}
                    <circle cx={last[0]} cy={last[1]} r={4} fill={color} stroke="var(--surface-1)" strokeWidth={2} />
                  </g>
                );
              })}

              {xs.map((x, i) => (i % everyNth === 0 || i === xs.length - 1) && (
                <text key={x} x={X(x)} y={h - 10} textAnchor={i === 0 ? 'start' : i === xs.length - 1 ? 'end' : 'middle'} className="axis-text">
                  {formatValue(x, 'month')}
                </text>
              ))}
            </svg>
          );
        }}
      </ChartFrame>
    </>
  );
}

/* ── donut ──────────────────────────────────────────────────────────────── */
export function DonutChart({ rows, encoding }: ChartProps) {
  const { tip, show, hide } = useTooltip();
  const xKey = encoding.x, yKey = encoding.y;
  const fmt = (encoding.valueFormat ?? 'auto') as Format;
  if (!rows.length || !xKey || !yKey) return EMPTY;

  // Part-to-whole at a glance means six segments at most; the rest is "Other".
  const sorted = [...rows].sort((a, b) => (Number(b[yKey]) || 0) - (Number(a[yKey]) || 0));
  const head = sorted.slice(0, 5);
  const tail = sorted.slice(5);
  const segs = tail.length
    ? [...head, { [xKey]: `Other (${tail.length})`, [yKey]: tail.reduce((n, r) => n + (Number(r[yKey]) || 0), 0) }]
    : head;

  const total = segs.reduce((n, r) => n + (Number(r[yKey]) || 0), 0) || 1;
  const keys = segs.map((s) => String(s[xKey]));

  return (
    <>
      <Legend items={keys.map((k) => ({ key: k, label: k, color: seriesColor(k, keys) }))} />
      <ChartFrame onLeave={hide} tip={tip}>
        {({ w, h }) => {
          const r = Math.max(24, Math.min(w, h) / 2 - 8);
          const cx = w / 2, cy = h / 2;
          const inner = r * 0.62;
          let angle = -Math.PI / 2;
          return (
            <svg width={w} height={h} role="img" aria-label={`${titleCase(yKey)} by ${titleCase(xKey)}`}>
              {segs.map((s, i) => {
                const v = Number(s[yKey]) || 0;
                const sweep = (v / total) * Math.PI * 2;
                const a0 = angle, a1 = angle + sweep;
                angle = a1;
                const label = String(s[xKey]);
                return (
                  <path key={i} d={arc(cx, cy, inner, r, a0, a1)} fill={seriesColor(label, keys)}
                        stroke="var(--surface-1)" strokeWidth={2}
                        onMouseMove={(e) => show({
                          x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY, title: label,
                          rows: [
                            { label: titleCase(yKey), value: formatValue(v, fmt), color: seriesColor(label, keys) },
                            { label: 'Share', value: `${((v / total) * 100).toFixed(1)}%` },
                          ],
                        })} />
                );
              })}
              <text x={cx} y={cy - 2} textAnchor="middle" className="donut-total">{formatValue(total, fmt)}</text>
              <text x={cx} y={cy + 15} textAnchor="middle" className="axis-text">total</text>
            </svg>
          );
        }}
      </ChartFrame>
    </>
  );
}

function arc(cx: number, cy: number, ri: number, ro: number, a0: number, a1: number) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const p = (r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  return `M${p(ro, a0)} A${ro},${ro} 0 ${large} 1 ${p(ro, a1)} L${p(ri, a1)} A${ri},${ri} 0 ${large} 0 ${p(ri, a0)} Z`;
}

/* ── table ──────────────────────────────────────────────────────────────── */
export function DataTable({ rows, encoding }: ChartProps) {
  if (!rows.length) return EMPTY;
  const cols: string[] = encoding.columns?.length ? encoding.columns : Object.keys(rows[0]);
  const formats: Record<string, Format> = encoding.formats ?? {};
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>{cols.map((c) => <th key={c} className={isNumeric(rows, c) ? 'num' : ''}>{titleCase(c)}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {cols.map((c) => (
                <td key={c} className={isNumeric(rows, c) ? 'num tnum' : ''}>
                  {formatValue(r[c], formats[c] ?? 'auto')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const isNumeric = (rows: Record<string, any>[], col: string) =>
  rows.some((r) => typeof r[col] === 'number');

/* ── the dispatcher ─────────────────────────────────────────────────────── */
export function Chart({ kind, rows, encoding }: ChartProps & { kind: string }) {
  switch (kind) {
    case 'kpi':    return <Kpi rows={rows} encoding={encoding} />;
    case 'bar':    return <BarChart rows={rows} encoding={encoding} />;
    case 'column': return <ColumnChart rows={rows} encoding={encoding} />;
    case 'line':   return <LineChart rows={rows} encoding={encoding} />;
    case 'donut':  return <DonutChart rows={rows} encoding={encoding} />;
    default:       return <DataTable rows={rows} encoding={encoding} />;
  }
}
