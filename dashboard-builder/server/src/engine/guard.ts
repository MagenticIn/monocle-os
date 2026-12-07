/* ============================================================================
   The guard — everything that decides whether a fragment of SQL may exist.

   A workflow is assembled by a person clicking around a canvas, so every part
   of it is untrusted input. The rule this file enforces is narrow and total:

     · an identifier is only ever emitted if it is in the column list the
       compiler is carrying at that point in the chain — never because it
       looked well-formed;
     · a function, an operator, a sort direction and a date unit come from a
       fixed map, so there is no path from user input to a SQL keyword;
     · every literal becomes a bind parameter. There is no string
       interpolation of a value anywhere in the compiler.

   The consequence worth stating: a workflow cannot name a table nobody
   registered, cannot call a function nobody listed, and cannot put a value
   into the statement text. Those are properties of the compiler, not habits
   of the person using it.
   ============================================================================ */

export class CompileError extends Error {
  /** The steps that did compile before this one failed. Carried so a broken
      workflow can still show the inspector which columns are legal where —
      which is exactly the information needed to fix it. */
  plan?: unknown[];
  constructor(message: string, readonly nodeKey?: string) {
    super(message);
    this.name = 'CompileError';
  }
}

export type ColumnType = 'number' | 'text' | 'date' | 'boolean';

export interface Column {
  name: string;
  type: ColumnType;
  sqlType: string;
}

/** Map a PostgreSQL type to the four kinds the builder reasons about. */
export function classify(sqlType: string): ColumnType {
  const t = sqlType.toLowerCase();
  if (/^(smallint|integer|bigint|numeric|decimal|real|double|money)/.test(t)) return 'number';
  if (/^(date|timestamp|time)/.test(t)) return 'date';
  if (/^bool/.test(t)) return 'boolean';
  return 'text';
}

const BARE_IDENT = /^[a-z_][a-z0-9_]{0,62}$/;

/** A schema or relation name, checked before it is ever put in a statement. */
export function safeRelationPart(name: string, what: string): string {
  if (!BARE_IDENT.test(name)) throw new CompileError(`${what} "${name}" is not a legal identifier`);
  return `"${name}"`;
}

/** Look a column up in what the chain is carrying, and quote it. */
export function col(schema: Column[], name: unknown, nodeKey?: string): string {
  if (typeof name !== 'string' || !name) throw new CompileError('a column is required', nodeKey);
  const found = schema.find((c) => c.name === name);
  if (!found) {
    const near = schema.map((c) => c.name).slice(0, 8).join(', ');
    throw new CompileError(
      `column "${name}" is not available here. At this step the rows carry: ${near}${schema.length > 8 ? ', …' : ''}`,
      nodeKey,
    );
  }
  return `"${found.name}"`;
}

export function typeOf(schema: Column[], name: string): ColumnType {
  return schema.find((c) => c.name === name)?.type ?? 'text';
}

/* ── operators ────────────────────────────────────────────────────────────
   Each entry renders one condition. `bind` appends a parameter and returns
   its placeholder; a renderer that never calls it takes no value (IS NULL). */
export type Bind = (value: unknown) => string;

export interface OperatorDef {
  label: string;
  /** how many values the UI should collect */
  arity: 0 | 1 | 2;
  /** which column types it may be offered for */
  types: ColumnType[];
  render(lhs: string, values: unknown[], bind: Bind): string;
}

export const OPERATORS: Record<string, OperatorDef> = {
  eq:          { label: 'is',            arity: 1, types: ['number','text','date','boolean'], render: (l,v,b) => `${l} = ${b(v[0])}` },
  neq:         { label: 'is not',        arity: 1, types: ['number','text','date','boolean'], render: (l,v,b) => `${l} is distinct from ${b(v[0])}` },
  gt:          { label: 'greater than',  arity: 1, types: ['number','date'],                  render: (l,v,b) => `${l} > ${b(v[0])}` },
  gte:         { label: 'at least',      arity: 1, types: ['number','date'],                  render: (l,v,b) => `${l} >= ${b(v[0])}` },
  lt:          { label: 'less than',     arity: 1, types: ['number','date'],                  render: (l,v,b) => `${l} < ${b(v[0])}` },
  lte:         { label: 'at most',       arity: 1, types: ['number','date'],                  render: (l,v,b) => `${l} <= ${b(v[0])}` },
  between:     { label: 'between',       arity: 2, types: ['number','date'],                  render: (l,v,b) => `${l} between ${b(v[0])} and ${b(v[1])}` },
  contains:    { label: 'contains',      arity: 1, types: ['text'],                           render: (l,v,b) => `${l} ilike ${b('%' + String(v[0] ?? '') + '%')}` },
  starts_with: { label: 'starts with',   arity: 1, types: ['text'],                           render: (l,v,b) => `${l} ilike ${b(String(v[0] ?? '') + '%')}` },
  in:          { label: 'is one of',     arity: 1, types: ['text','number'],                  render: (l,v,b) => `${l} = any(${b(toList(v[0]))})` },
  not_in:      { label: 'is none of',    arity: 1, types: ['text','number'],                  render: (l,v,b) => `not (${l} = any(${b(toList(v[0]))}))` },
  is_null:     { label: 'is empty',      arity: 0, types: ['number','text','date','boolean'], render: (l) => `${l} is null` },
  is_not_null: { label: 'is not empty',  arity: 0, types: ['number','text','date','boolean'], render: (l) => `${l} is not null` },
  is_true:     { label: 'is yes',        arity: 0, types: ['boolean'],                        render: (l) => `${l} is true` },
  is_false:    { label: 'is no',         arity: 0, types: ['boolean'],                        render: (l) => `${l} is not true` },
};

function toList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') return value.split(',').map((s) => s.trim()).filter(Boolean);
  return value == null ? [] : [value];
}

/* ── aggregate functions ──────────────────────────────────────────────── */
export interface AggDef {
  label: string;
  /** count takes no column; the rest require one */
  needsColumn: boolean;
  types: ColumnType[];
  resultType: ColumnType;
  render(quotedCol: string): string;
}

export const AGGREGATES: Record<string, AggDef> = {
  count:          { label: 'Count of rows',   needsColumn: false, types: [],                            resultType: 'number', render: () => 'count(*)' },
  count_distinct: { label: 'Distinct count',  needsColumn: true,  types: ['number','text','date','boolean'], resultType: 'number', render: (c) => `count(distinct ${c})` },
  sum:            { label: 'Sum',             needsColumn: true,  types: ['number'],                    resultType: 'number', render: (c) => `sum(${c})` },
  avg:            { label: 'Average',         needsColumn: true,  types: ['number'],                    resultType: 'number', render: (c) => `round(avg(${c})::numeric, 2)` },
  median:         { label: 'Median',          needsColumn: true,  types: ['number'],                    resultType: 'number', render: (c) => `percentile_cont(0.5) within group (order by ${c})` },
  min:            { label: 'Minimum',         needsColumn: true,  types: ['number','date'],             resultType: 'number', render: (c) => `min(${c})` },
  max:            { label: 'Maximum',         needsColumn: true,  types: ['number','date'],             resultType: 'number', render: (c) => `max(${c})` },
};

/* ── derived-column kinds ─────────────────────────────────────────────────
   Deliberately not "type an expression". Each kind is a shape the compiler
   understands, so a derived column is still something it can reason about
   rather than a string it passes through. */
export const DATE_UNITS = ['day', 'week', 'month', 'quarter', 'year'] as const;
export type DateUnit = (typeof DATE_UNITS)[number];

export const ARITHMETIC_OPS: Record<string, string> = { add: '+', subtract: '-', multiply: '*', divide: '/' };

export const SORT_DIRECTIONS: Record<string, string> = { asc: 'asc', desc: 'desc' };

export function sortDirection(dir: unknown): string {
  const d = SORT_DIRECTIONS[String(dir)];
  if (!d) throw new CompileError(`sort direction "${dir}" is not asc or desc`);
  return d;
}

export function dateUnit(unit: unknown): DateUnit {
  if (!DATE_UNITS.includes(unit as DateUnit)) {
    throw new CompileError(`"${unit}" is not one of ${DATE_UNITS.join(', ')}`);
  }
  return unit as DateUnit;
}

/** The hard ceiling on any compiled statement, whatever the workflow says. */
export const MAX_ROWS = 5000;
