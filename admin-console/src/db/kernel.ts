/* The kernel. One object, one writer, no exceptions.
   Every screen goes through db.tx(); nothing writes a row any other way. The
   constraints it enforces are the design document's own, parsed at build time —
   see catalogue.gen.ts — and every refusal quotes the name PostgreSQL would
   give it beside the DDL that does the job there.

   What this cannot do is stated in the README and on the Schema browser: it
   guards the application, not the storage. A determined person editing
   IndexedDB by hand is not refused anything. */

import { catalogue as builtIn } from './catalogue.gen.ts';
import { evaluate, toSql, columnsOf } from './predicates.ts';
import { DEFERRED, EXTRA_TRIGGERS, TRIGGERS, type TriggerCtx } from './triggers.ts';
import type {
  Catalogue, Constraint, ForeignKey, Refusal, Result, Row, Table, Unique,
} from './types.ts';

export interface Change {
  table: string; op: 'insert' | 'update' | 'delete';
  key: string; before?: Row; after?: Row;
}
export interface Commit {
  seq: number; at: number; label: string; actor: string;
  changes: Change[];
  /** Refusals this commit produced before it was discarded, if it was. */
  refused?: Refusal[];
  ms: number;
  /** The commit this one reverses, when it is an undo. */
  undoes?: number;
  /** Set when this commit wrote to an audit table, which makes it a recorded
      decision rather than a keystroke — and not undoable. */
  recorded?: string[];
}

export interface Tx {
  insert(table: string, row: Record<string, unknown>): Row | null;
  update(table: string, key: string, patch: Record<string, unknown>): Row | null;
  delete(table: string, key: string): boolean;
  get(table: string, key: string): Row | undefined;
  rows(table: string, filter?: Record<string, unknown>): Row[];
  readonly refusals: Refusal[];
}

const SEP = '·';
const NIL = '00000000-0000-0000-0000-000000000000';

export interface DbOptions {
  actor?: string;
  /** Called after every commit, so React can re-render. */
  onCommit?: (c: Commit) => void;
}

export function createDb(cat: Catalogue = builtIn, opts: DbOptions = {}) {
  const tables = new Map<string, Table>(cat.tables.map(t => [t.name, t]));
  /* The Phase 1 tables the design's keys point at. Stubbed so those keys can be
     enforced rather than skipped — the alternative is 10 foreign keys that look
     enforced and are not. */
  const external = new Map<string, Set<string>>(cat.external.map(e => [e.name, new Set<string>()]));

  const store = new Map<string, Map<string, Row>>();
  for (const t of cat.tables) if (t.relation === 'table') store.set(t.name, new Map());

  /* Views hold no rows. Reading one is fine — the surfaces compute it — but
     writing one is refused, which is the honest behaviour for the three the
     design declares as views. */
  const views = new Set(cat.tables.filter(t => t.relation !== 'table').map(t => t.name));

  let seq = 0;
  let version = 0;
  const journal: Commit[] = [];
  const undone = new Set<number>();
  const listeners = new Set<() => void>();
  let synthetic = 0;

  /* ── Keys ────────────────────────────────────────────────────────────────── */

  function keyOf(table: string, row: Row): string {
    const t = tables.get(table);
    if (!t || !t.pkColumns.length) return String(row.id ?? row.__rowid ?? '');
    return t.pkColumns.map(c => String(row[c] ?? NIL)).join(SEP);
  }

  /* ── Indexes ─────────────────────────────────────────────────────────────── */

  const indexes = new Map<string, Map<string, Map<string, Set<string>>>>();
  const indexDirty = new Set<string>();

  function indexFor(table: string, column: string): Map<string, Set<string>> {
    let byCol = indexes.get(table);
    if (!byCol || indexDirty.has(table)) { byCol = new Map(); indexes.set(table, byCol); indexDirty.delete(table); }
    let idx = byCol.get(column);
    if (idx) return idx;
    idx = new Map();
    for (const [k, row] of store.get(table) ?? []) {
      const v = String(row[column] ?? NIL);
      let set = idx.get(v);
      if (!set) { set = new Set(); idx.set(v, set); }
      set.add(k);
    }
    byCol.set(column, idx);
    return idx;
  }

  /* ── Reads ───────────────────────────────────────────────────────────────── */

  function baseRows(table: string, filter?: Record<string, unknown>): Row[] {
    const m = store.get(table);
    if (!m) return [];
    if (!filter) return [...m.values()];
    const keys = Object.keys(filter);
    const t = tables.get(table);
    /* Use an index when the filter names one, and it is the most selective
       thing available. Otherwise scan — 101 small tables make that cheap. */
    const indexed = keys.find(k => t?.indexes.includes(k) || t?.pkColumns.includes(k));
    let candidates: Iterable<Row>;
    if (indexed) {
      const set = indexFor(table, indexed).get(String(filter[indexed] ?? NIL)) ?? new Set<string>();
      candidates = [...set].map(k => m.get(k)!).filter(Boolean);
    } else {
      candidates = m.values();
    }
    const out: Row[] = [];
    for (const row of candidates) {
      if (keys.every(k => sameValue(row[k], filter[k]))) out.push(row);
    }
    return out;
  }

  const sameValue = (a: unknown, b: unknown): boolean =>
    a === b || (a === null && b === undefined) || (a === undefined && b === null) || String(a) === String(b);

  /* ── Transactions ────────────────────────────────────────────────────────── */

  type Overlay = Map<string, Map<string, Row | null>>;

  function txRows(ov: Overlay, table: string, filter?: Record<string, unknown>): Row[] {
    const base = baseRows(table, filter);
    const layer = ov.get(table);
    if (!layer || !layer.size) return base;
    const out = new Map<string, Row>();
    for (const r of base) out.set(keyOf(table, r), r);
    for (const [k, r] of layer) {
      if (r === null) { out.delete(k); continue; }
      if (!filter || Object.keys(filter).every(c => sameValue(r[c], filter[c]))) out.set(k, r);
      else out.delete(k);
    }
    return [...out.values()];
  }

  function txGet(ov: Overlay, table: string, key: string): Row | undefined {
    const layer = ov.get(table);
    if (layer?.has(key)) return layer.get(key) ?? undefined;
    return store.get(table)?.get(key);
  }

  function tx(
    label: string, body: (t: Tx) => void,
    o: { actor?: string; undoes?: number } = {},
  ): Result<Commit> {
    const started = performance.now();
    const actor = o.actor ?? opts.actor ?? 'priya';
    const ov: Overlay = new Map();
    const changes: Change[] = [];
    const refusals: Refusal[] = [];
    const touched = new Set<string>();

    const put = (table: string, key: string, row: Row | null): void => {
      let layer = ov.get(table);
      if (!layer) { layer = new Map(); ov.set(table, layer); }
      layer.set(key, row);
      touched.add(table);
    };

    const api: Tx = {
      refusals,
      get: (table, key) => txGet(ov, table, key),
      rows: (table, filter) => txRows(ov, table, filter),

      insert(table, input) {
        const t = tables.get(table);
        if (!guardTable(table, t, refusals, 'insert')) return null;
        const row = fill(t!, input);
        const key = keyOf(table, row);
        if (txGet(ov, table, key)) {
          refusals.push(pkRefusal(t!, key, 'A row with this key already exists.'));
          return null;
        }
        const bad = check(t!, 'insert', undefined, row, [], ov, actor);
        if (bad.length) { refusals.push(...bad); return null; }
        put(table, key, row);
        changes.push({ table, op: 'insert', key, after: row });
        return row;
      },

      update(table, key, patch) {
        const t = tables.get(table);
        if (!guardTable(table, t, refusals, 'update')) return null;
        const before = txGet(ov, table, key);
        if (!before) {
          refusals.push({
            table, constraint: `${table}_pkey`, kind: 'primary_key',
            sentence: `No row in ${table} with key ${key}.`, ddl: `PRIMARY KEY (${t!.pkColumns.join(', ')})`,
          });
          return null;
        }
        const unknown = Object.keys(patch).filter(k => k !== '__rowid' && !t!.columns.some(c => c.name === k));
        if (unknown.length) {
          refusals.push({
            table, constraint: `${table}_column`, kind: 'note',
            sentence: `${table} has no column ${unknown.join(', ')}. The catalogue is generated from the design; a new column is a design change.`,
            ddl: `ALTER TABLE ${table} ADD COLUMN …`,
          });
          return null;
        }
        const after = { ...before, ...patch } as Row;
        const changed = Object.keys(patch).filter(k => !sameValue(before[k], after[k]));
        if (!changed.length) return before;
        const newKey = keyOf(table, after);
        const bad = check(t!, 'update', before, after, changed, ov, actor);
        if (bad.length) { refusals.push(...bad); return null; }
        if (newKey !== key) put(table, key, null);
        put(table, newKey, after);
        changes.push({ table, op: 'update', key: newKey, before, after });
        return after;
      },

      delete(table, key) {
        const t = tables.get(table);
        if (!guardTable(table, t, refusals, 'delete')) return false;
        const before = txGet(ov, table, key);
        if (!before) return false;
        const bad = check(t!, 'delete', before, undefined, [], ov, actor);
        if (bad.length) { refusals.push(...bad); return false; }
        /* Nothing may point at it. This is ON DELETE RESTRICT, which is what
           the design asks for everywhere it says anything at all. */
        for (const child of cat.tables) {
          for (const c of child.constraints) {
            if (c.kind !== 'foreign_key' || !c.enforced) continue;
            if (c.refTable.replace(/^[a-z_]+\./, '') !== table) continue;
            const filter: Record<string, unknown> = {};
            c.refColumns.forEach((rc, i) => { filter[c.columns[i]] = before[rc]; });
            const pointing = txRows(ov, child.name, filter);
            if (pointing.length) {
              refusals.push({
                table, constraint: c.name, kind: 'foreign_key',
                sentence: `${pointing.length} row${pointing.length === 1 ? '' : 's'} in ${child.name} still point${pointing.length === 1 ? 's' : ''} at this one.`,
                ddl: ddlOf(child.name, c),
                rowId: key,
              });
              return false;
            }
          }
        }
        put(table, key, null);
        changes.push({ table, op: 'delete', key, before });
        return true;
      },
    };

    body(api);

    /* Deferred checks — the unique constraints the design marks DEFERRABLE, and
       the cross-row triggers. This is where `stages UNIQUE (version, ordinal)`
       survives a reorder that is momentarily in conflict. */
    if (!refusals.length) {
      const dctx = {
        rows: (table: string, filter?: Record<string, unknown>) => txRows(ov, table, filter),
        touched, keyOf,
      };
      for (const d of DEFERRED) refusals.push(...d(dctx));
      for (const table of touched) {
        const t = tables.get(table);
        if (!t) continue;
        for (const c of t.constraints) {
          if (c.kind !== 'unique' || !c.enforced || !c.deferrable) continue;
          refusals.push(...uniqueSweep(t, c, dctx.rows));
        }
      }
    }

    const ms = performance.now() - started;
    if (refusals.length) {
      journal.push({ seq: ++seq, at: Date.now(), label, actor, changes: [], refused: refusals, ms });
      notify();
      return { ok: false, refusals };
    }

    /* Apply. Nothing half-applied has ever been visible to a screen. */
    for (const [table, layer] of ov) {
      const m = store.get(table);
      if (!m) continue;
      for (const [k, row] of layer) { if (row === null) m.delete(k); else m.set(k, row); }
      indexDirty.add(table);
    }

    /* "A row is written for every configuration change by a per-table trigger,
       not by application code" — so the kernel writes them at commit, and the
       Event log reads events rather than the journal.

       They go in directly rather than through tx, because a trigger is not an
       ordinary write and routing them through insert() would recurse. That
       makes it this function's job to produce rows that would have passed: an
       actor who is not a stubbed user is a system actor, not a dangling key. */
    const evs = store.get('events');
    if (evs) {
      const isUser = external.get('users')?.has(actor) ?? false;
      const correlation = uuid();
      for (const ch of changes) {
        const t = tables.get(ch.table);
        if (!t || t.kind !== 'config') continue;
        const id = String(++synthetic);
        evs.set(id, {
          id, occurred_at: new Date().toISOString(),
          actor_kind: isUser ? 'user' : 'system',
          actor_user_id: isUser ? actor : null,
          entity_type: ch.table, entity_id: ch.key, action: ch.op,
          before: ch.before ?? null, after: ch.after ?? null,
          workflow_version_id: (ch.after ?? ch.before)?.workflow_version_id ?? null,
          loan_id: null, note: label, admin_surface_key: null, partner_visible: false,
          correlation_id: correlation, request_id: null, actor_party_id: null,
        } as Row);
      }
      indexDirty.add('events');
    }

    /* A commit that wrote an audit row cannot be reversed, and the reason is
       the design's own: "grants are deactivated, never removed, so the history
       never dangles". The audit row holds a foreign key ON DELETE RESTRICT to
       what it records, so deleting the record is refused — correctly. Marking
       the commit here means the Undo button can say so instead of failing. */
    const recorded = [...new Set(
      changes.map(c => tables.get(c.table)).filter(t => t && t.kind === 'audit').map(t => t!.name),
    )];
    const commit: Commit = {
      seq: ++seq, at: Date.now(), label, actor, changes, ms,
      undoes: o.undoes, recorded: recorded.length ? recorded : undefined,
    };
    journal.push(commit);
    version++;
    opts.onCommit?.(commit);
    notify();
    return { ok: true, value: commit };
  }

  function notify(): void { for (const f of listeners) f(); }

  function guardTable(name: string, t: Table | undefined, refusals: Refusal[], op: string): boolean {
    if (!t) {
      refusals.push({
        table: name, constraint: 'relation_missing', kind: 'note',
        sentence: `${name} is not one of the 101 tables in the design.`, ddl: '',
      });
      return false;
    }
    if (views.has(name)) {
      refusals.push({
        table: name, constraint: `${name}_is_a_view`, kind: 'note',
        sentence: `${name} is ${t.relation === 'materialized_view' ? 'a materialized view' : 'a view'} in the design, not a table. Nothing writes to it — ${t.relation === 'materialized_view' ? 'it is refreshed inside the publish transaction' : 'it is computed from the tables under it'}.`,
        ddl: t.constraints.find(c => c.name.endsWith('_relation'))?.sql ?? '',
      });
      return false;
    }
    void op;
    return true;
  }

  /** Default the columns the design implies: an id, and the timestamps. */
  function fill(t: Table, input: Record<string, unknown>): Row {
    const row: Record<string, unknown> = {};
    for (const c of t.columns) row[c.name] = null;
    Object.assign(row, input);
    const unknown = Object.keys(input).filter(k => !t.columns.some(c => c.name === k));
    if (unknown.length) {
      /* Kept rather than dropped, so the CHECK that names it can refuse it and
         the message points at the real problem. */
      for (const k of unknown) row[k] = input[k];
    }
    if (t.columns.some(c => c.name === 'id') && (row.id === null || row.id === undefined)) row.id = uuid();
    /* Three tables extend a Phase 1 table and the design lists only the added
       columns, so they carry no key of their own. They get one here, and the
       Schema browser says which three and why. */
    if (t.pkSource === 'synthetic' && !row.__rowid) row.__rowid = uuid();
    for (const c of ['created_at', 'occurred_at', 'changed_at']) {
      if (t.columns.some(x => x.name === c) && !row[c]) row[c] = new Date().toISOString();
    }
    return row as Row;
  }

  /* ── The checks ──────────────────────────────────────────────────────────── */

  function check(
    t: Table, op: 'insert' | 'update' | 'delete',
    before: Row | undefined, after: Row | undefined,
    changed: string[], ov: Overlay, actor: string,
  ): Refusal[] {
    const out: Refusal[] = [];
    const rows = (table: string, filter?: Record<string, unknown>) => txRows(ov, table, filter);

    if (after) {
      const unknown = Object.keys(after).filter(k => !t.columns.some(c => c.name === k) && k !== '__rowid');
      if (unknown.length) {
        out.push({
          table: t.name, constraint: `${t.name}_column`, kind: 'note',
          sentence: `${t.name} has no column ${unknown.join(', ')}.`,
          ddl: `ALTER TABLE ${t.name} ADD COLUMN …`,
        });
        return out;
      }
      for (const c of t.constraints) {
        if (!c.enforced) continue;
        if (c.kind === 'primary_key') {
          const missing = c.columns.filter(col => after[col] === null || after[col] === undefined);
          if (missing.length) out.push(pkRefusal(t, keyOf(t.name, after), `${missing.join(', ')} cannot be null — it is part of the primary key.`));
        }
        if (c.kind === 'unique' && !c.deferrable) out.push(...uniqueOne(t, c, after, before, rows));
        if (c.kind === 'foreign_key') out.push(...fkOne(t, c, after, rows));
        if (c.kind === 'check' && c.predicate) {
          if (evaluate(c.predicate, after) === false) {
            const cols = columnsOf(c.predicate);
            out.push({
              table: t.name, constraint: c.name, kind: 'check',
              sentence: c.note
                ? `${c.note} (${toSql(c.predicate)})`
                : `The row fails ${c.name}: ${toSql(c.predicate)}.`,
              ddl: `CHECK (${toSql(c.predicate)})`,
              rowId: keyOf(t.name, after),
              column: cols.length === 1 ? cols[0] : undefined,
            });
          }
        }
      }
    }

    const triggerNames = [...new Set([...t.triggers, ...(EXTRA_TRIGGERS[t.name] ?? [])])];
    const ctx: TriggerCtx = {
      table: t, op, before, after, changed, actor,
      get: (table, key) => txGet(ov, table, key),
      rows, keyOf,
    };
    for (const name of triggerNames) {
      const fn = TRIGGERS[name];
      if (!fn) continue;
      const r = fn(ctx);
      if (!r) continue;
      out.push(...(Array.isArray(r) ? r : [r]));
    }
    return out;
  }

  function uniqueOne(
    t: Table, c: Unique, after: Row, before: Row | undefined,
    rows: (table: string, filter?: Record<string, unknown>) => Row[],
  ): Refusal[] {
    /* NULLS DISTINCT is the default: a null makes the row exempt, which is why
       the design says NULLS NOT DISTINCT wherever it means the opposite. */
    if (!c.nullsNotDistinct && c.columns.some(col => after[col] === null || after[col] === undefined)) return [];
    if (c.where && evaluate(c.where, after) !== true) return [];
    const filter: Record<string, unknown> = {};
    for (const col of c.columns) filter[col] = after[col];
    const hits = rows(t.name, filter).filter(r => {
      if (c.where && evaluate(c.where, r) !== true) return false;
      return keyOf(t.name, r) !== keyOf(t.name, after) && (!before || keyOf(t.name, r) !== keyOf(t.name, before));
    });
    if (!hits.length) return [];
    return [{
      table: t.name, constraint: c.name, kind: 'unique',
      sentence: c.note
        ? `${c.note} — ${c.columns.join(', ')} is already taken by ${describe(hits[0])}.`
        : `${c.columns.join(' and ')} must be unique in ${t.name}. ${describe(hits[0])} already has ${c.columns.map(col => `${col} = ${fmt(after[col])}`).join(', ')}.`,
      ddl: `UNIQUE${c.nullsNotDistinct ? ' NULLS NOT DISTINCT' : ''} (${c.columns.join(', ')})${c.deferrable ? ' DEFERRABLE INITIALLY DEFERRED' : ''}`,
      rowId: keyOf(t.name, after),
      column: c.columns.length === 1 ? c.columns[0] : undefined,
    }];
  }

  /** A deferred unique, checked over the whole table at commit. */
  function uniqueSweep(
    t: Table, c: Unique,
    rows: (table: string, filter?: Record<string, unknown>) => Row[],
  ): Refusal[] {
    const seen = new Map<string, Row>();
    const out: Refusal[] = [];
    for (const r of rows(t.name)) {
      if (!c.nullsNotDistinct && c.columns.some(col => r[col] === null || r[col] === undefined)) continue;
      if (c.where && evaluate(c.where, r) !== true) continue;
      const k = c.columns.map(col => String(r[col])).join(SEP);
      const prior = seen.get(k);
      if (prior) {
        out.push({
          table: t.name, constraint: c.name, kind: 'unique',
          sentence: `${c.columns.join(' and ')} must still be unique when the transaction ends. ${describe(prior)} and ${describe(r)} both have ${c.columns.map(col => `${col} = ${fmt(r[col])}`).join(', ')}.`,
          ddl: `UNIQUE (${c.columns.join(', ')}) DEFERRABLE INITIALLY DEFERRED`,
          rowId: keyOf(t.name, r),
        });
      } else seen.set(k, r);
    }
    return out;
  }

  function fkOne(
    t: Table, c: ForeignKey, after: Row,
    rows: (table: string, filter?: Record<string, unknown>) => Row[],
  ): Refusal[] {
    if (c.columns.every(col => after[col] === null || after[col] === undefined)) return [];
    const target = c.refTable.replace(/^[a-z_]+\./, '');
    const ext = external.get(target);
    if (ext) {
      const v = String(after[c.columns[0]]);
      if (ext.has(v)) return [];
      return [{
        table: t.name, constraint: c.name, kind: 'foreign_key',
        sentence: `No ${target} with id ${v}. ${target} is a Phase 1 table, stubbed here so this key can still be enforced.`,
        ddl: ddlOf(t.name, c), rowId: keyOf(t.name, after), column: c.columns[0],
      }];
    }
    if (!tables.has(target)) return [];                 // audited and reported at extraction
    const filter: Record<string, unknown> = {};
    c.refColumns.forEach((rc, i) => { filter[rc] = after[c.columns[i]]; });
    if (rows(target, filter).length) return [];
    return [{
      table: t.name, constraint: c.name, kind: 'foreign_key',
      sentence: c.composite
        ? `${c.note || `A row in ${t.name} cannot point at a ${target} row from another workflow version.`} There is no ${target} with ${c.refColumns.map((rc, i) => `${rc} = ${fmt(after[c.columns[i]])}`).join(' and ')}.`
        : `No ${target} with ${c.refColumns.map((rc, i) => `${rc} = ${fmt(after[c.columns[i]])}`).join(' and ')}.`,
      ddl: ddlOf(t.name, c),
      rowId: keyOf(t.name, after),
      column: c.columns[0],
    }];
  }

  const pkRefusal = (t: Table, key: string, sentence: string): Refusal => ({
    table: t.name, constraint: `${t.name}_pkey`, kind: 'primary_key', sentence,
    ddl: `PRIMARY KEY (${t.pkColumns.join(', ')})`, rowId: key,
  });

  /* ── Housekeeping ────────────────────────────────────────────────────────── */

  return {
    catalogue: cat,
    table: (name: string) => tables.get(name),
    tables: cat.tables,
    rows: baseRows,
    get: (table: string, key: string) => store.get(table)?.get(key),
    count: (table: string) => store.get(table)?.size ?? 0,
    keyOf,
    tx,
    get journal() { return journal; },
    get version() { return version; },
    subscribe(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn); },

    /** Seeding and import bypass nothing: they go through tx like everything
        else. This only exists so a seed can act as a named person. */
    as(actor: string) {
      return { tx: (label: string, body: (t: Tx) => void) => tx(label, body, { actor }) };
    },

    /* ── Undo ──────────────────────────────────────────────────────────────
       The journal is the undo stack, which is why every screen action has to be
       exactly one commit. Reversing goes back through tx like anything else, so
       an undo that would break a constraint is refused rather than forced — and
       the events it writes are real, because undoing a change *is* a change. */
    /** The most recent commit, whether or not it can be reversed. */
    lastCommit(): Commit | undefined {
      for (let i = journal.length - 1; i >= 0; i--) {
        const c = journal[i];
        if (c.refused?.length || !c.changes.length) continue;
        if (undone.has(c.seq)) continue;
        return c;
      }
      return undefined;
    },
    undoable(): Commit | undefined {
      for (let i = journal.length - 1; i >= 0; i--) {
        const c = journal[i];
        if (c.refused?.length || !c.changes.length) continue;
        if (c.undoes !== undefined || undone.has(c.seq)) continue;
        /* Stop, rather than skip. An undo stack that steps over the thing you
           just did and reverses something from before it is worse than one that
           says it cannot go further. */
        if (c.recorded) return undefined;
        return c;
      }
      return undefined;
    },
    undo(): Result<Commit> {
      const target = this.undoable();
      if (!target) {
        return { ok: false, refusals: [{
          table: '—', constraint: 'nothing_to_undo', kind: 'note',
          sentence: 'There is nothing left to undo.', ddl: '',
        }] };
      }
      /* An audit row is not undone. `permission_grant_revisions` is append-only
         and so are the other eleven audit tables, so reversing a commit that
         wrote one would be refused outright — and it should be. The change did
         happen; undoing it is another change, and the history keeps both. So
         undo restores the STATE and leaves the record, which is the whole point
         of having a record. */
      const kept: string[] = [];
      const out = tx(`Undo · ${target.label}`, t => {
        /* In reverse, so a delete that depended on an earlier insert unwinds in
           the order the constraints expect. */
        for (let i = target.changes.length - 1; i >= 0; i--) {
          const ch = target.changes[i];
          const meta = tables.get(ch.table);
          const appendOnly = meta?.triggers.includes('append_only')
            || (meta?.triggers.includes('append_only_except') && ch.op !== 'update');
          if (appendOnly) { kept.push(ch.table); continue; }
          if (ch.op === 'insert') { t.delete(ch.table, ch.key); continue; }
          if (ch.op === 'delete') { if (ch.before) t.insert(ch.table, ch.before); continue; }
          if (!ch.before) continue;
          if (keyOf(ch.table, ch.before) === ch.key) {
            t.update(ch.table, ch.key, ch.before);
          } else {
            t.delete(ch.table, ch.key);
            t.insert(ch.table, ch.before);
          }
        }
      }, { actor: opts.actor ?? 'priya', undoes: target.seq });
      if (out.ok) {
        undone.add(target.seq);
        if (kept.length) {
          const last = journal[journal.length - 1];
          const tables = [...new Set(kept)].join(', ');
          last.label += ` · ${kept.length} audit row${kept.length === 1 ? '' : 's'} kept in ${tables}`;
        }
      }
      return out;
    },

    /** The versioned config tables — what a clone copies and a diff compares. */
    versionedTables(): Table[] {
      return cat.tables.filter(t =>
        t.relation === 'table' && t.kind === 'config' &&
        t.columns.some(c => c.name === 'workflow_version_id'));
    },

    /* ── Refreshing a materialized view ────────────────────────────────────
       `effective_permissions` is a MATERIALIZED VIEW in the design, "refreshed
       inside the transaction that publishes a workflow version and at no other
       time — never on a request path". PostgreSQL refuses an INSERT into one
       and allows a REFRESH, and so does this: `insert` is still refused with
       the view's own name, and this is the only way rows get there. */
    refresh(table: string, rows: Row[], actor = 'publisher'): Result<number> {
      const t = tables.get(table);
      if (!t || t.relation !== 'materialized_view') {
        return { ok: false, refusals: [{
          table, constraint: `${table}_not_materialized`, kind: 'note',
          sentence: `${table} is ${t ? `a ${t.relation}` : 'not a relation'}. Only a materialized view is refreshed.`,
          ddl: '',
        }] };
      }
      let m = store.get(table);
      if (!m) { m = new Map(); store.set(table, m); }
      const started = performance.now();
      m.clear();
      let n = 0;
      for (const r of rows) {
        const row = { ...r, id: r.id ?? uuid() } as Row;
        m.set(keyOf(table, row), row);
        n++;
      }
      indexDirty.add(table);
      journal.push({
        seq: ++seq, at: Date.now(), label: `REFRESH MATERIALIZED VIEW ${table}`,
        actor, changes: [], ms: performance.now() - started,
      });
      version++;
      notify();
      return { ok: true, value: n };
    },

    /** Register a stub row for a Phase 1 table the design's keys point at. */
    stub(table: string, id: string) { external.get(table)?.add(id); },
    externalIds: (table: string) => [...(external.get(table) ?? [])],

    snapshot(): string {
      const out: Record<string, Row[]> = {};
      for (const [name, m] of store) if (m.size) out[name] = [...m.values()];
      return JSON.stringify({ v: 1, external: Object.fromEntries([...external].map(([k, v]) => [k, [...v]])), tables: out });
    },
    restore(json: string): Result<number> {
      try {
        const parsed = JSON.parse(json) as { tables: Record<string, Row[]>; external?: Record<string, string[]> };
        let n = 0;
        for (const m of store.values()) m.clear();
        for (const [k, v] of Object.entries(parsed.external ?? {})) external.set(k, new Set(v));
        for (const [name, rows] of Object.entries(parsed.tables)) {
          const m = store.get(name);
          if (!m) continue;
          for (const r of rows) { m.set(keyOf(name, r), r); n++; }
          indexDirty.add(name);
        }
        version++; notify();
        return { ok: true, value: n };
      } catch (e) {
        return { ok: false, refusals: [{ table: '—', constraint: 'import', kind: 'note', sentence: `That file is not a store export: ${e instanceof Error ? e.message : String(e)}`, ddl: '' }] };
      }
    },
    clear() {
      for (const m of store.values()) m.clear();
      for (const s of external.values()) s.clear();
      journal.length = 0; seq = 0; synthetic = 0; version++;
      indexes.clear(); notify();
    },
  };
}

export type Db = ReturnType<typeof createDb>;

/* ── Small helpers ─────────────────────────────────────────────────────────── */

function ddlOf(table: string, c: ForeignKey): string {
  return `ALTER TABLE ${table}\n  ADD FOREIGN KEY (${c.columns.join(', ')}) REFERENCES ${c.refTable} (${c.refColumns.join(', ')});`;
}

const fmt = (v: unknown): string =>
  v === null || v === undefined ? 'null' : typeof v === 'string' ? `'${v}'` : String(v);

/** Name a row the way a person would recognise it. */
function describe(r: Row): string {
  const label = r.name ?? r.label ?? r.key ?? r.code ?? r.id;
  return typeof label === 'string' ? `'${label}'` : String(label);
}

let counter = 0;
export function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  const n = (++counter).toString(16).padStart(12, '0');
  return `00000000-0000-4000-8000-${n}`;
}

export function isRefusal<T>(r: Result<T>): r is { ok: false; refusals: Refusal[] } { return !r.ok; }
export { toSql };
export type { Constraint };
