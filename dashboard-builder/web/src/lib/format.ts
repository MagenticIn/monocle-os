/* Number and date formatting.

   Two rules from the chart spec live here rather than in each chart:
   a standalone figure uses proportional digits (tabular-nums makes "121" look
   loose at display size), and a column of figures uses tabular so the decimal
   points line up. The CSS class carries that; these functions only decide the
   text. */

export type Format = 'number' | 'integer' | 'currency' | 'compactCurrency' | 'percent' | 'days' | 'date' | 'month' | 'auto';

const nf = (opts: Intl.NumberFormatOptions) => new Intl.NumberFormat('en-US', opts);

const int      = nf({ maximumFractionDigits: 0 });
const oneDp    = nf({ minimumFractionDigits: 1, maximumFractionDigits: 1 });
const twoDp    = nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd0     = nf({ style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/** $4.2M / $512K / $940 — the form a stat tile wants. */
export function compactCurrency(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 1e9) return `${sign}$${oneDp.format(a / 1e9)}B`;
  if (a >= 1e6) return `${sign}$${oneDp.format(a / 1e6)}M`;
  if (a >= 1e3) return `${sign}$${int.format(a / 1e3)}K`;
  return `${sign}$${int.format(a)}`;
}

export function compactNumber(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e6) return `${oneDp.format(n / 1e6)}M`;
  if (a >= 1e4) return `${int.format(n / 1e3)}K`;
  return int.format(n);
}

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/** Dates arrive as plain YYYY-MM-DD, so they are split rather than parsed —
    `new Date('2026-09-01')` is UTC midnight and shifts a day west of Greenwich. */
export function formatDate(value: string, unit: 'day' | 'month' = 'day'): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  if (!m) return String(value);
  const [, y, mo, d] = m;
  const mon = MONTHS[Number(mo) - 1] ?? mo;
  return unit === 'month' ? `${mon} ${y.slice(2)}` : `${d} ${mon}`;
}

export function formatValue(value: unknown, format: Format = 'auto'): string {
  if (value == null) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) return formatDate(value, format === 'month' ? 'month' : 'day');
    return value;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);

  switch (format) {
    case 'integer':         return int.format(n);
    case 'currency':        return usd0.format(n);
    case 'compactCurrency': return compactCurrency(n);
    case 'percent':         return `${twoDp.format(n)}%`;
    case 'days':            return `${oneDp.format(n)}d`;
    case 'number':          return Number.isInteger(n) ? int.format(n) : twoDp.format(n);
    default:
      if (Number.isInteger(n)) return int.format(n);
      return Math.abs(n) >= 1000 ? int.format(n) : twoDp.format(n);
  }
}

/** Axis ticks round to clean numbers, because they carry the values that are
    deliberately not direct-labelled. */
export function niceTicks(max: number, count = 4): number[] {
  if (!Number.isFinite(max) || max <= 0) return [0, 1];
  const raw = max / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  const ticks: number[] = [];
  for (let t = 0; t <= max + step * 0.001; t += step) ticks.push(Number(t.toFixed(10)));
  return ticks;
}

/** The same rounding, over a range that may start below zero. A chart whose
    values cross zero needs its ticks stepped across the whole span, not
    counted up from zero with the floor bolted on underneath. */
export function niceTicksRange(min: number, max: number, count = 4): number[] {
  if (min >= 0) return niceTicks(max, count);
  const span = (max - min) || 1;
  const raw = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let t = lo; t <= hi + step * 0.001; t += step) out.push(Number(t.toFixed(10)));
  return out;
}

export const titleCase = (s: string) =>
  s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bId\b/, 'ID');
