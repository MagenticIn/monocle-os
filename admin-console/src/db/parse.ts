/* Constraint strings → typed constraints.
   The design document holds 449 of them as real SQL. This turns each one into
   something the kernel can enforce, or marks it declared-only and says why.
   Run at build time by scripts/extract.ts; never at runtime. */

import type {
  Constraint, ConstraintKind, Predicate, Expr, Cmp, Literal,
} from './types.ts';

/* ── Tokenizer ─────────────────────────────────────────────────────────────── */

type Tok =
  | { t: 'id'; v: string } | { t: 'str'; v: string } | { t: 'num'; v: number }
  | { t: 'op'; v: string } | { t: 'kw'; v: string } | { t: 'end' };

const KEYWORDS = new Set([
  'AND', 'OR', 'NOT', 'IS', 'NULL', 'IN', 'ANY', 'INTERVAL', 'TRUE', 'FALSE', 'ALL',
  'BETWEEN', 'ARRAY',
]);

function lex(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === "'") {                                  // string, '' escapes a quote
      let j = i + 1, s = '';
      while (j < src.length) {
        if (src[j] === "'" && src[j + 1] === "'") { s += "'"; j += 2; continue; }
        if (src[j] === "'") break;
        s += src[j++];
      }
      if (j >= src.length) throw new Err('unterminated string literal');
      out.push({ t: 'str', v: s }); i = j + 1; continue;
    }
    if (/[0-9]/.test(c)) {
      const m = /^[0-9]+(\.[0-9]+)?/.exec(src.slice(i))!;
      out.push({ t: 'num', v: Number(m[0]) }); i += m[0].length; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i))!;
      const up = m[0].toUpperCase();
      out.push(KEYWORDS.has(up) ? { t: 'kw', v: up } : { t: 'id', v: m[0] });
      i += m[0].length; continue;
    }
    const two = src.slice(i, i + 2);
    if (two === '<@' || two === '<>' || two === '>=' || two === '<=' || two === '!~' || two === '::') {
      out.push({ t: 'op', v: two }); i += 2; continue;
    }
    if ('()=<>~,-+*[]'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue; }
    throw new Err(`unexpected character ${JSON.stringify(c)}`);
  }
  out.push({ t: 'end' });
  return out;
}

class Err extends Error {}

/* ── Predicate parser ──────────────────────────────────────────────────────── */

const CMPS = new Set(['=', '<>', '>', '>=', '<', '<=']);

class P {
  constructor(private toks: Tok[], private i = 0) {}
  peek(k = 0): Tok { return this.toks[Math.min(this.i + k, this.toks.length - 1)]; }
  next(): Tok { return this.toks[this.i++]; }
  at(t: Tok['t'], v?: string): boolean {
    const p = this.peek();
    return p.t === t && (v === undefined || (p as { v?: string }).v === v);
  }
  eat(t: Tok['t'], v?: string): boolean { if (this.at(t, v)) { this.i++; return true; } return false; }
  want(t: Tok['t'], v?: string): Tok {
    if (!this.at(t, v)) throw new Err(`expected ${v ?? t}, found ${JSON.stringify(this.peek())}`);
    return this.next();
  }
  mark(): number { return this.i; }
  reset(m: number): void { this.i = m; }
  done(): boolean { return this.at('end'); }

  pred(): Predicate {
    let left = this.andExpr();
    if (!this.at('kw', 'OR')) return left;
    const terms = [left];
    while (this.eat('kw', 'OR')) terms.push(this.andExpr());
    return { op: 'or', terms };
  }
  andExpr(): Predicate {
    const left = this.notExpr();
    if (!this.at('kw', 'AND')) return left;
    const terms = [left];
    while (this.eat('kw', 'AND')) terms.push(this.notExpr());
    return { op: 'and', terms };
  }
  notExpr(): Predicate {
    if (this.eat('kw', 'NOT')) return { op: 'not', term: this.notExpr() };
    return this.primary();
  }

  primary(): Predicate {
    /* '(' … ')' is either a parenthesised predicate, the left half of an iff
       — (a IS NULL) = (b = 'x') — or a parenthesised expression. Try the
       predicate reading first and fall back, because both are common. */
    if (this.at('op', '(')) {
      const m = this.mark();
      try {
        this.want('op', '(');
        const inner = this.pred();
        this.want('op', ')');
        if (this.at('op', '=') || this.at('op', '<>')) {
          const cmp = (this.next() as { v: string }).v;
          this.want('op', '(');
          const right = this.pred();
          this.want('op', ')');
          return { op: 'iff', left: inner, right, negated: cmp === '<>' };
        }
        return inner;
      } catch { this.reset(m); }
    }

    const left = this.expr();

    if (this.eat('kw', 'IS')) {
      const neg = this.eat('kw', 'NOT');
      this.want('kw', 'NULL');
      if (left.e !== 'col') throw new Err('IS NULL on a non-column expression');
      return { op: neg ? 'is_not_null' : 'is_null', col: left.col };
    }

    const negIn = this.eat('kw', 'NOT');
    if (this.eat('kw', 'IN')) {
      this.want('op', '(');
      const values: Literal[] = [];
      do { values.push(this.literal()); } while (this.eat('op', ','));
      this.want('op', ')');
      if (left.e !== 'col') throw new Err('IN on a non-column expression');
      return { op: 'in', col: left.col, values, negated: negIn };
    }
    if (this.eat('kw', 'BETWEEN')) {          // desugars; PostgreSQL's own definition
      const lo = this.expr();
      this.want('kw', 'AND');
      const hi = this.expr();
      const span: Predicate = {
        op: 'and',
        terms: [{ op: 'compare', left, cmp: '>=', right: lo }, { op: 'compare', left, cmp: '<=', right: hi }],
      };
      return negIn ? { op: 'not', term: span } : span;
    }
    if (negIn) throw new Err('NOT without IN');

    if (this.eat('op', '<@')) {
      this.want('kw', 'ARRAY');
      this.want('op', '[');
      const values: Literal[] = [];
      if (!this.at('op', ']')) do { values.push(this.literal()); } while (this.eat('op', ','));
      this.want('op', ']');
      this.skipCast();
      if (left.e !== 'col') throw new Err('<@ on a non-column expression');
      return { op: 'contained_by', col: left.col, values };
    }

    if (this.at('op', '~') || this.at('op', '!~')) {
      const neg = (this.next() as { v: string }).v === '!~';
      const pat = this.want('str') as { v: string };
      if (left.e !== 'col') throw new Err('regex on a non-column expression');
      return { op: 'regex', col: left.col, pattern: pat.v, negated: neg };
    }

    if (this.at('op') && CMPS.has((this.peek() as { v: string }).v)) {
      const cmp = (this.next() as { v: string }).v as Cmp;
      if (this.at('kw', 'ANY')) {                     // 'write' = ANY (evaluate_on)
        this.next(); this.want('op', '(');
        const col = this.want('id') as { v: string };
        this.want('op', ')');
        if (left.e !== 'lit') throw new Err('ANY with a non-literal left side');
        if (cmp !== '=') throw new Err(`ANY with ${cmp}`);
        return { op: 'any', value: left.value, col: col.v };
      }
      if (this.at('op', '(') && (cmp === '=' || cmp === '<>') && left.e === 'col') {
        const m = this.mark();
        try {
          this.want('op', '(');
          const right = this.pred();
          this.want('op', ')');
          return { op: 'iff', left: { op: 'bool_col', col: left.col, negated: false }, right, negated: cmp === '<>' };
        } catch { this.reset(m); }
      }
      return { op: 'compare', left, cmp, right: this.expr() };
    }

    if (left.e === 'col') return { op: 'bool_col', col: left.col, negated: false };
    throw new Err('expression is not a predicate');
  }

  /** ::smallint[] and friends carry no meaning for the kernel. */
  skipCast(): void {
    while (this.eat('op', '::')) {
      this.next();                                  // the type name
      if (this.eat('op', '[')) this.want('op', ']');
    }
  }

  literal(): Literal {
    if (this.at('str')) return (this.next() as { v: string }).v;
    if (this.at('num')) return (this.next() as { v: number }).v;
    if (this.eat('kw', 'TRUE')) return true;
    if (this.eat('kw', 'FALSE')) return false;
    if (this.eat('kw', 'NULL')) return null;
    throw new Err(`expected a literal, found ${JSON.stringify(this.peek())}`);
  }

  expr(): Expr {
    let left = this.term();
    while (this.at('op', '-') || this.at('op', '+')) {
      const op = (this.next() as { v: string }).v;
      const right = this.term();
      if (op === '+') throw new Err('+ in an expression');   // never occurs; refuse loudly
      left = { e: 'minus', left, right };
    }
    return left;
  }

  term(): Expr {
    if (this.eat('kw', 'INTERVAL')) {
      const s = (this.want('str') as { v: string }).v;
      const m = /^([0-9]+)\s+(day|days|hour|hours|minute|minutes)$/.exec(s.trim());
      if (!m) throw new Err(`interval ${JSON.stringify(s)} not in the subset`);
      const unit = m[2].startsWith('day') ? 864e5 : m[2].startsWith('hour') ? 36e5 : 6e4;
      return { e: 'interval', ms: Number(m[1]) * unit };
    }
    if (this.at('str') || this.at('num') || this.at('kw', 'TRUE') || this.at('kw', 'FALSE')) {
      const value = this.literal();
      this.skipCast();
      return { e: 'lit', value };
    }
    if (this.at('op', '(')) {
      this.next();
      const e = this.expr();
      this.want('op', ')');
      return e;
    }
    const id = this.want('id') as { v: string };
    if (this.eat('op', '(')) {
      const args: Expr[] = [];
      if (!this.at('op', ')')) do { args.push(this.expr()); } while (this.eat('op', ','));
      this.want('op', ')');
      const fn = id.v.toLowerCase();
      if (!FUNCTIONS.has(fn)) throw new Err(`function ${fn}() not in the subset`);
      return { e: 'call', fn, args };
    }
    this.skipCast();
    return { e: 'col', col: id.v };
  }
}

export const FUNCTIONS = new Set([
  'num_nonnulls', 'length', 'char_length', 'array_length', 'cardinality',
  'coalesce', 'btrim', 'trim', 'lower', 'upper', 'now', 'abs',
]);

export function parsePredicate(src: string): { ok: true; predicate: Predicate } | { ok: false; reason: string } {
  try {
    const p = new P(lex(src));
    const predicate = p.pred();
    if (!p.done()) return { ok: false, reason: `trailing input after the predicate` };
    return { ok: true, predicate };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : String(e) };
  }
}

/* ── Constraint classification ─────────────────────────────────────────────── */

/** The design appends its own explanation after an em dash. Split it off. */
function splitNote(sql: string): { head: string; note: string } {
  const i = sql.indexOf(' — ');
  return i < 0 ? { head: sql.trim(), note: '' } : { head: sql.slice(0, i).trim(), note: sql.slice(i + 3).trim() };
}

function columnList(src: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = '';
  for (const ch of src) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map(s => s.trim()).filter(Boolean);
}

/* A unique key may name COALESCE(scope_id, '0000…') rather than scope_id. That
   is how a unique index says "treat NULL as a value" before NULLS NOT DISTINCT
   existed, so it means the same thing and is recorded the same way. */
function unwrapCoalesce(cols: string[]): { columns: string[]; nullsNotDistinct: boolean } {
  let nullsNotDistinct = false;
  const columns = cols.map(c => {
    const m = /^COALESCE\s*\(\s*([a-z_][a-z0-9_]*)\s*,/i.exec(c);
    if (!m) return c;
    nullsNotDistinct = true;
    return m[1];
  });
  return { columns, nullsNotDistinct };
}

/** The name PostgreSQL would give it. Collisions get a numeric suffix, as there. */
function uniqueName(base: string, taken: Set<string>): string {
  if (!taken.has(base)) { taken.add(base); return base; }
  for (let n = 1; ; n++) {
    const cand = `${base}${n}`;
    if (!taken.has(cand)) { taken.add(cand); return cand; }
  }
}

/* Prose that describes a trigger. The design writes these in English because
   they are cross-table or cross-row; several are still enforceable here, and
   triggers.ts is the registry that does it. */
const TRIGGER_PATTERNS: { re: RegExp; trigger: string }[] = [
  { re: /append[- ]only|insert[- ]only|never updated, never deleted|no UPDATE or DELETE|refusing UPDATE and DELETE|refuses UPDATE and DELETE/i, trigger: 'append_only' },
  { re: /refuses a cycle|chain deeper than/i, trigger: 'no_role_cycle' },
  { re: /to_version_id whose status is not 'published'/i, trigger: 'migration_target_published' },
  { re: /\(from, to\) pair absent from status_transitions/i, trigger: 'transition_must_exist' },
  { re: /at least one active outcome row/i, trigger: 'outcome_required' },
  { re: /No DELETE grant/i, trigger: 'no_delete' },
  { re: /immutable once written/i, trigger: 'append_only' },
  { re: /Maintained only by the compile trigger/i, trigger: 'compile_only' },
];

/* Which tables are append-only apart from something. The something itself is
   resolved against the table's real columns at check time — see triggers.ts. */
export const APPEND_ONLY_EXCEPT = new Set([
  'version_validation_findings', 'loan_stage_instances',
]);

const VIEW_PATTERNS = [
  { re: /^A MATERIALIZED VIEW/i, relation: 'materialized_view' as const },
  { re: /^A VIEW over/i, relation: 'view' as const },
];

export interface Parsed { constraint: Constraint; relation?: 'view' | 'materialized_view' }

export function parseConstraint(table: string, sql: string, taken: Set<string>): Parsed {
  const { head, note } = splitNote(sql);
  const base = (kind: ConstraintKind, name: string, extra: object): Constraint =>
    ({ kind, name, sql, note, enforced: true, ...extra } as Constraint);

  for (const v of VIEW_PATTERNS) {
    if (v.re.test(head)) {
      return {
        constraint: { kind: 'note', name: uniqueName(`${table}_relation`, taken), sql, note, enforced: false, reason: 'a view, not a table — it has no rows of its own' },
        relation: v.relation,
      };
    }
  }

  let m = /^(?:EXISTING )?PRIMARY KEY\s*\((.+?)\)/i.exec(head);
  if (m) return { constraint: base('primary_key', uniqueName(`${table}_pkey`, taken), { columns: columnList(m[1]) }) };

  m = /^UNIQUE(?:\s+NULLS\s+NOT\s+DISTINCT)?\s*\(([\s\S]+?)\)\s*(?:WHERE[\s\S]*)?$/i.exec(head)
    ?? /^UNIQUE(?:\s+NULLS\s+NOT\s+DISTINCT)?\s*\((.+?)\)(.*)$/i.exec(head)
    ?? /^UNIQUE\s+INDEX\s+on\s*\(([\s\S]+?)\)\s*(.*)$/i.exec(head);
  if (m) {
    const unwrapped = unwrapCoalesce(columnList(m[1]));
    const columns = unwrapped.columns;
    const nullsNotDistinct = unwrapped.nullsNotDistinct || /NULLS\s+NOT\s+DISTINCT/i.test(head);
    const tail = m[2] ?? '';
    const deferrable = /DEFERRABLE/i.test(tail);
    const w = /\bWHERE\s+(.+)$/i.exec(tail);
    let where: Predicate | undefined; let reason: string | undefined;
    if (w) {
      const r = parsePredicate(w[1]);
      if (r.ok) where = r.predicate;
      else reason = `partial-index predicate outside the subset: ${r.reason}`;
    }
    const name = uniqueName(`${table}_${columns.join('_')}_key`, taken);
    const c = base('unique', name, { columns, deferrable, nullsNotDistinct, where });
    if (reason) { c.enforced = false; c.reason = reason; }
    return { constraint: c };
  }

  m = /^(?:ADD )?FOREIGN KEY\s*\((.+?)\)\s*REFERENCES\s+([a-z_0-9.]+)\s*(?:\((.+?)\))?/i.exec(head);
  if (m) {
    const columns = columnList(m[1]);
    const refColumns = m[3] ? columnList(m[3]) : ['id'];
    const name = uniqueName(`${table}_${columns.join('_')}_fkey`, taken);
    return {
      constraint: base('foreign_key', name, {
        columns, refTable: m[2], refColumns, composite: columns.length > 1,
      }),
    };
  }
  /* "FK (a, b) → table (a, b)" and "FK (a, b) REFERENCES t (c, d) with CHECK …". */
  m = /^FK\s*\((.+?)\)\s*(?:→|->|REFERENCES)\s*([a-z_0-9]+)\s*\((.+?)\)/i.exec(head);
  if (m) {
    const columns = columnList(m[1]);
    return {
      constraint: base('foreign_key', uniqueName(`${table}_${columns.join('_')}_fkey`, taken), {
        columns, refTable: m[2], refColumns: columnList(m[3]), composite: columns.length > 1,
      }),
    };
  }

  m = /^(?:ADD )?CHECK\s*\(([\s\S]*)\)\s*$/i.exec(head);
  if (m) {
    const body = m[1];
    /* Two readings: the usual CHECK (…), and the few the design writes as
       CHECK (a IS NULL) = (b IS NULL), which has no single enclosing pair. */
    let r = parsePredicate(body);
    if (!r.ok) {
      const whole = parsePredicate(head.replace(/^(?:ADD )?CHECK\s*/i, ''));
      if (whole.ok) r = whole;
    }
    /* Identifiers only — a word inside a string literal is a value, not a
       column, and counting it makes every IN-list check a multi-column check
       and so loses the column from its name. PostgreSQL names a single-column
       check after its column, and so should the refusal. */
    const sansLiterals = body.replace(/'(?:[^']|'')*'/g, "''");
    const cols = [...new Set(
      [...sansLiterals.matchAll(/\b([a-z_][a-z0-9_]*)\b/g)].map(x => x[1])
        .filter(x => !/^(and|or|not|is|null|in|any|interval|true|false|all|between|array)$/i.test(x))
        .filter(x => !FUNCTIONS.has(x)),
    )];
    const nameBase = cols.length === 1 ? `${table}_${cols[0]}_check` : `${table}_check`;
    const name = uniqueName(nameBase, taken);
    if (r.ok) return { constraint: base('check', name, { predicate: r.predicate }) };
    /* Three CHECKs are abbreviated with an ellipsis in the design document
       itself. That is not a limit of this parser and should not be reported as
       one — it is a gap in the design, and somebody has to ask what the rest of
       the list is. */
    const truncated = /…|\.\.\.$/.test(body);
    return {
      constraint: {
        kind: 'check', name, sql, note, enforced: false,
        reason: truncated
          ? 'the design abbreviates this one with an ellipsis — the full predicate is not written down anywhere'
          : `predicate outside the subset: ${r.reason}`,
      },
    };
  }
  /* A CHECK the design either wrote in English, or cut off with an ellipsis.
     The second is a gap in the design rather than a limit of this parser, and
     saying so is the difference between a coverage report and an excuse. */
  if (/^CHECK\b/i.test(head)) {
    const truncated = /…|\.\.\.\s*$/.test(head);
    return {
      constraint: {
        kind: 'check', name: uniqueName(`${table}_check`, taken), sql, note, enforced: false,
        reason: truncated
          ? 'the design abbreviates this one with an ellipsis — the full predicate is not written down anywhere'
          : 'the design states this one in prose, not SQL',
      },
    };
  }

  for (const t of TRIGGER_PATTERNS) {
    if (t.re.test(head)) {
      const trigger = t.trigger === 'append_only' && APPEND_ONLY_EXCEPT.has(table)
        ? 'append_only_except' : t.trigger;
      return {
        constraint: {
          kind: 'trigger', name: uniqueName(`${table}_${trigger}`, taken), sql, note,
          enforced: true, trigger,
        } as Constraint,
      };
    }
  }

  /* A trigger the design declares but describes in cross-table English. It is
     shown as a trigger, not as a note, and shown as unenforced — because that
     is what it is. */
  if (/^TRIGGER\b|^Trigger\b|\bTrigger:/.test(head)) {
    return {
      constraint: {
        kind: 'trigger', name: uniqueName(`${table}_declared_trigger`, taken), sql, note,
        enforced: false, trigger: 'declared', reason: 'a cross-table trigger the design states in prose',
      } as Constraint,
    };
  }

  return {
    constraint: {
      kind: 'note', name: uniqueName(`${table}_note`, taken), sql, note, enforced: false,
      reason: 'a design note, not a constraint',
    },
  };
}
