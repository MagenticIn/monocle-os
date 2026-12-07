/* Diff one version against another.

   Rows are matched on their natural key — the `key` column the design puts on
   almost every config table — and not on id, because a clone gives every row a
   new one. That is the whole difficulty: two versions holding identical
   configuration share no identifiers at all.

   Reference columns are resolved to the referenced row's own key before
   comparing, so "the transition now leads to Funded instead of Cleared to
   Close" reads as a change rather than as two unrelated uuids. */

import type { Db } from '../db/kernel.ts';
import { rowsOfVersion } from './clone.ts';
import type { Row, Table } from '../db/types.ts';

const IGNORE = new Set([
  'id', 'workflow_version_id', 'created_at', 'updated_at', 'created_by',
  'updated_by', '__rowid', 'content_hash',
]);

export interface FieldChange { column: string; from: unknown; to: unknown }
export interface RowDiff {
  key: string;
  label: string;
  op: 'added' | 'removed' | 'changed';
  changes: FieldChange[];
  row: Row;
}
export interface TableDiff {
  table: string;
  added: RowDiff[];
  removed: RowDiff[];
  changed: RowDiff[];
}
export interface VersionDiff {
  tables: TableDiff[];
  added: number;
  removed: number;
  changed: number;
  /** Tables both versions hold identically. */
  unchangedTables: string[];
}

/** A row's natural key, and a label a person would recognise. */
function naturalKey(t: Table, r: Row, resolve: (id: unknown) => string | null): string {
  if (r.key !== null && r.key !== undefined) {
    /* Scoped by the parent, where the design scopes the uniqueness that way —
       a group key is unique within its tab, not within the version. */
    const parent = ['tab_id', 'field_group_id', 'stage_id', 'condition_id', 'dimension_id', 'template_id']
      .find(c => t.columns.some(x => x.name === c) && r[c]);
    const prefix = parent ? resolve(r[parent]) : null;
    return prefix ? `${prefix}/${String(r.key)}` : String(r.key);
  }
  if (r.label) return String(r.label);
  if (r.name) return String(r.name);

  /* Tables the design gives no key of their own — permission_grants is the one
     that matters, and it is the one that changes most. What identifies a grant
     is what it aims at: the subject, the resource, the action and the stage.
     Its effect is then payload, so raising Credit from read to edit reads as a
     change rather than as one row removed and another added. */
  const aimedAt = t.columns
    .filter(c => c.key === 'fk' && !IGNORE.has(c.name))
    .map(c => `${c.name}=${resolve(r[c.name]) ?? String(r[c.name] ?? '—')}`)
    .join(' ');
  return aimedAt || String(r.id);
}

/* A snapshot is a serialisation of a version, not part of its configuration.
   Diffing it would report the whole version twice. */
const NOT_CONFIGURATION = new Set(['config_snapshots']);

const labelOf = (r: Row): string =>
  String(r.label ?? r.name ?? r.key ?? r.id);

export function diffVersions(db: Db, fromId: string, toId: string): VersionDiff {
  /* Every versioned row, either side, addressable by its own id — twice.
     References are COMPARED on the target's key, which does not move when
     somebody renames it, and DISPLAYED with the target's label, which is what a
     person recognises. Comparing on the label instead would report a rename of
     Funded as a change to every transition that leads to it, which is true of
     the words on screen and false of the rows. */
  const idToKey = new Map<string, string>();
  const idToLabel = new Map<string, string>();
  const note = (r: Row, fallbackTable: string): void => {
    if (typeof r.id !== 'string') return;
    idToKey.set(r.id, String(r.key ?? r.label ?? r.name ?? `${fallbackTable}#${String(r.ordinal ?? '')}`));
    idToLabel.set(r.id, labelOf(r));
  };
  /* Both versions' own rows — including the dependents, which carry no version
     column of their own and would otherwise show as raw uuids. */
  for (const version of [fromId, toId]) {
    for (const { table, row } of rowsOfVersion(db, version).values()) note(row, table);
  }
  /* And every shared config row, so a reference out of the version resolves. */
  for (const t of db.tables) {
    if (t.kind !== 'config' || t.relation !== 'table') continue;
    for (const r of db.rows(t.name)) if (!idToKey.has(String(r.id))) note(r, t.name);
  }
  const resolve = (id: unknown): string | null =>
    typeof id === 'string' ? idToKey.get(id) ?? null : null;
  const display = (id: unknown): string | null =>
    typeof id === 'string' ? idToLabel.get(id) ?? null : null;

  const tables: TableDiff[] = [];
  const unchangedTables: string[] = [];
  let added = 0, removed = 0, changed = 0;

  const rowsByTable = (version: string): Map<string, Row[]> => {
    const m = new Map<string, Row[]>();
    for (const { table, row } of rowsOfVersion(db, version).values()) {
      m.set(table, [...(m.get(table) ?? []), row]);
    }
    return m;
  };
  const beforeAll = rowsByTable(fromId);
  const afterAll = rowsByTable(toId);

  for (const name of new Set([...beforeAll.keys(), ...afterAll.keys()])) {
    const t = db.table(name);
    if (!t || NOT_CONFIGURATION.has(name)) continue;
    const before = beforeAll.get(name) ?? [];
    const after = afterAll.get(name) ?? [];
    if (!before.length && !after.length) continue;

    const b = new Map(before.map(r => [naturalKey(t, r, resolve), r]));
    const a = new Map(after.map(r => [naturalKey(t, r, resolve), r]));

    const d: TableDiff = { table: t.name, added: [], removed: [], changed: [] };
    for (const [k, row] of a) {
      const prior = b.get(k);
      if (!prior) { d.added.push({ key: k, label: labelOf(row), op: 'added', changes: [], row }); continue; }
      const changes = compare(t, prior, row, resolve, display);
      if (changes.length) d.changed.push({ key: k, label: labelOf(row), op: 'changed', changes, row });
    }
    for (const [k, row] of b) {
      if (!a.has(k)) d.removed.push({ key: k, label: labelOf(row), op: 'removed', changes: [], row });
    }

    if (!d.added.length && !d.removed.length && !d.changed.length) {
      unchangedTables.push(t.name);
      continue;
    }
    added += d.added.length; removed += d.removed.length; changed += d.changed.length;
    tables.push(d);
  }

  return { tables, added, removed, changed, unchangedTables };
}

function compare(
  t: Table, before: Row, after: Row,
  resolve: (id: unknown) => string | null,
  display: (id: unknown) => string | null,
): FieldChange[] {
  const out: FieldChange[] = [];
  for (const c of t.columns) {
    if (IGNORE.has(c.name)) continue;
    const isRef = c.key === 'fk';
    const from = isRef ? resolve(before[c.name]) ?? before[c.name] : before[c.name];
    const to = isRef ? resolve(after[c.name]) ?? after[c.name] : after[c.name];
    if (same(from, to)) continue;
    out.push({
      column: c.name,
      from: isRef ? display(before[c.name]) ?? from : from,
      to: isRef ? display(after[c.name]) ?? to : to,
    });
  }
  return out;
}

const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if ((a === null || a === undefined) && (b === null || b === undefined)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return JSON.stringify(a) === JSON.stringify(b);
  return String(a) === String(b);
};
