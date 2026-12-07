/* Evaluate a parsed CHECK predicate against a row.
   Only the shapes that occur in the design's 255 CHECKs; anything else was
   marked declared-only at extraction time and never reaches here. */

import type { Expr, Literal, Predicate, Row } from './types.ts';

/* SQL three-valued logic. A CHECK passes on true AND on unknown — only an
   outright false refuses the row. Getting this wrong would refuse rows
   PostgreSQL accepts, which is the worse direction to be wrong in. */
type Tri = true | false | null;

const and = (a: Tri, b: Tri): Tri => (a === false || b === false ? false : a === null || b === null ? null : true);
const or  = (a: Tri, b: Tri): Tri => (a === true  || b === true  ? true  : a === null || b === null ? null : false);

export function evaluate(p: Predicate, row: Row): Tri {
  switch (p.op) {
    case 'and': return p.terms.reduce<Tri>((acc, t) => and(acc, evaluate(t, row)), true);
    case 'or':  return p.terms.reduce<Tri>((acc, t) => or(acc, evaluate(t, row)), false);
    case 'not': { const v = evaluate(p.term, row); return v === null ? null : !v; }

    case 'is_null':     return row[p.col] === null || row[p.col] === undefined;
    case 'is_not_null': return !(row[p.col] === null || row[p.col] === undefined);

    case 'in': {
      const v = row[p.col];
      if (v === null || v === undefined) return null;
      const hit = p.values.some(x => eq(x, v));
      return p.negated ? !hit : hit;
    }

    case 'regex': {
      const v = row[p.col];
      if (v === null || v === undefined) return null;
      let hit: boolean;
      try { hit = new RegExp(p.pattern).test(String(v)); }
      catch { return null; }                        // a pattern JS cannot compile
      return p.negated ? !hit : hit;
    }

    case 'compare': {
      const l = value(p.left, row), r = value(p.right, row);
      if (l === null || r === null) return null;
      return compare(l, r, p.cmp);
    }

    case 'iff': {
      const l = evaluate(p.left, row), r = evaluate(p.right, row);
      if (l === null || r === null) return null;
      return p.negated ? l !== r : l === r;
    }

    case 'any': {
      const arr = row[p.col];
      if (!Array.isArray(arr)) return arr === null || arr === undefined ? null : false;
      return arr.some(x => eq(p.value, x));
    }

    case 'contained_by': {
      const arr = row[p.col];
      if (!Array.isArray(arr)) return arr === null || arr === undefined ? null : false;
      return arr.every(x => p.values.some(v => eq(v, x)));
    }

    case 'bool_col': {
      const v = row[p.col];
      if (v === null || v === undefined) return null;
      return p.negated ? !v : Boolean(v);
    }
  }
}

function eq(a: Literal, b: unknown): boolean {
  if (a === null) return b === null || b === undefined;
  if (typeof a === 'number') return Number(b) === a;
  if (typeof a === 'boolean') return Boolean(b) === a;
  return String(b) === a;
}

/** Comparable scalars only. A timestamp is an ISO string or a number of ms. */
function compare(l: Comparable, r: Comparable, cmp: string): boolean {
  const [a, b] = coerce(l, r);
  switch (cmp) {
    case '=':  return a === b;
    case '<>': return a !== b;
    case '>':  return a > b;
    case '>=': return a >= b;
    case '<':  return a < b;
    case '<=': return a <= b;
    default:   return false;
  }
}

type Comparable = string | number | boolean;

function coerce(l: Comparable, r: Comparable): [number, number] | [string, string] {
  if (typeof l === 'number' || typeof r === 'number') return [Number(l), Number(r)];
  if (typeof l === 'boolean' || typeof r === 'boolean') return [Number(l), Number(r)];
  const dl = Date.parse(l), dr = Date.parse(r);
  if (!Number.isNaN(dl) && !Number.isNaN(dr) && /\d{4}-\d{2}-\d{2}/.test(l)) return [dl, dr];
  return [l, r];
}

function value(e: Expr, row: Row): Comparable | null {
  switch (e.e) {
    case 'lit': return e.value === null ? null : e.value;
    case 'col': {
      const v = row[e.col];
      if (v === null || v === undefined) return null;
      if (typeof v === 'object') return JSON.stringify(v);
      return v as Comparable;
    }
    case 'interval': return e.ms;
    case 'minus': {
      const a = value(e.left, row), b = value(e.right, row);
      if (a === null || b === null) return null;
      const na = typeof a === 'string' ? Date.parse(a) : Number(a);
      const nb = typeof b === 'string' ? Date.parse(b) : Number(b);
      if (Number.isNaN(na) || Number.isNaN(nb)) return null;
      return na - nb;
    }
    case 'call': return call(e.fn, e.args, row);
  }
}

function call(fn: string, args: Expr[], row: Row): Comparable | null {
  switch (fn) {
    case 'num_nonnulls':
      return args.filter(a => value(a, row) !== null).length;
    case 'length': case 'char_length': {
      const v = value(args[0], row);
      return v === null ? null : String(v).length;
    }
    case 'array_length': case 'cardinality': {
      const a = args[0].e === 'col' ? row[args[0].col] : null;
      return Array.isArray(a) ? a.length : null;
    }
    case 'coalesce': {
      for (const a of args) { const v = value(a, row); if (v !== null) return v; }
      return null;
    }
    case 'btrim': case 'trim': {
      const v = value(args[0], row);
      return v === null ? null : String(v).trim();
    }
    case 'lower': { const v = value(args[0], row); return v === null ? null : String(v).toLowerCase(); }
    case 'upper': { const v = value(args[0], row); return v === null ? null : String(v).toUpperCase(); }
    case 'abs':   { const v = value(args[0], row); return v === null ? null : Math.abs(Number(v)); }
    case 'now':   return Date.now();
    default:      return null;
  }
}

/** Render a predicate back as SQL, for the refusal message. */
export function toSql(p: Predicate): string {
  switch (p.op) {
    case 'and': return p.terms.map(wrap).join(' AND ');
    case 'or':  return p.terms.map(wrap).join(' OR ');
    case 'not': return `NOT ${wrap(p.term)}`;
    case 'is_null': return `${p.col} IS NULL`;
    case 'is_not_null': return `${p.col} IS NOT NULL`;
    case 'in': return `${p.col}${p.negated ? ' NOT' : ''} IN (${p.values.map(lit).join(', ')})`;
    case 'regex': return `${p.col} ${p.negated ? '!~' : '~'} ${lit(p.pattern)}`;
    case 'compare': return `${expr(p.left)} ${p.cmp} ${expr(p.right)}`;
    case 'iff': return `(${toSql(p.left)}) ${p.negated ? '<>' : '='} (${toSql(p.right)})`;
    case 'any': return `${lit(p.value)} = ANY (${p.col})`;
    case 'contained_by': return `${p.col} <@ ARRAY[${p.values.map(lit).join(', ')}]`;
    case 'bool_col': return p.negated ? `NOT ${p.col}` : p.col;
  }
}
const wrap = (p: Predicate) => (p.op === 'and' || p.op === 'or' ? `(${toSql(p)})` : toSql(p));
const lit = (v: Literal) => (v === null ? 'NULL' : typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : String(v));
function expr(e: Expr): string {
  switch (e.e) {
    case 'col': return e.col;
    case 'lit': return lit(e.value);
    case 'interval': return `interval '${e.ms / 864e5} days'`;
    case 'minus': return `${expr(e.left)} - ${expr(e.right)}`;
    case 'call': return `${e.fn}(${e.args.map(expr).join(', ')})`;
  }
}

/** Which columns a predicate reads — used to point the refusal at a field. */
export function columnsOf(p: Predicate): string[] {
  const out = new Set<string>();
  const walkE = (e: Expr): void => {
    if (e.e === 'col') out.add(e.col);
    else if (e.e === 'minus') { walkE(e.left); walkE(e.right); }
    else if (e.e === 'call') e.args.forEach(walkE);
  };
  const walk = (q: Predicate): void => {
    switch (q.op) {
      case 'and': case 'or': q.terms.forEach(walk); break;
      case 'not': walk(q.term); break;
      case 'iff': walk(q.left); walk(q.right); break;
      case 'compare': walkE(q.left); walkE(q.right); break;
      default: out.add((q as { col: string }).col);
    }
  };
  walk(p);
  return [...out];
}
