/* The content hash of a version.
   `workflow_versions.content_hash` and `config_snapshots.content_hash` both
   exist so that "has this actually changed?" is answerable without comparing
   the rows, and so that a validation run can be tied to the exact content it
   validated. Publishing on the strength of a run against different content is
   the failure this closes. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';
import { cloneOrder, rowsOfVersion } from './clone.ts';

/* Columns that say when or by whom, not what. Two versions with the same
   configuration must hash the same however long apart they were written, and
   two runs of the same seed must agree — which they did not while
   `conditions.validated_at` was still in the hash. Hence the rule rather than a
   list: anything ending in _at or _by is a fact about the writing, not about
   the configuration. */
const VOLATILE = new Set(['id', 'workflow_version_id', '__rowid', 'content_hash', 'ast_hash']);
const isVolatile = (c: string): boolean =>
  VOLATILE.has(c) || c.endsWith('_at') || c.endsWith('_by');

export function snapshotOf(db: Db, versionId: string): { content: Record<string, unknown[]>; rowCounts: Record<string, number> } {
  const content: Record<string, unknown[]> = {};
  const rowCounts: Record<string, number> = {};
  /* Reference columns are replaced by the referenced row's own key, so that two
     versions holding the same configuration hash the same despite every uuid
     being different. That is the whole trick. */
  /* Two things have to be true for a clone to hash the same as its source.

     Every reference has to resolve to something stable, including references
     OUT of the version — a grant naming a permission_action, which is shared
     between versions and has a different uuid in every fresh seed. So the name
     table covers every config row, not only the ones being hashed.

     And a row with no key of its own needs one anyway. condition_nodes has no
     key, label or name; numbering them by ordinal collides, because each parent
     numbers its children from zero. They are named by their parent instead,
     which works because the clone order visits parents first. */
  const keyFor = new Map<string, string>();
  const named = (t: { name: string; columns: { name: string; key: string; ref: string }[] }, r: Row): string => {
    const own = r.key ?? r.label ?? r.name ?? r.code;
    if (typeof own === 'string' && own) return `${t.name}:${own}`;
    for (const c of t.columns) {
      if (c.key !== 'fk') continue;
      const parent = r[c.name];
      if (typeof parent !== 'string') continue;
      const pk = keyFor.get(parent);
      if (pk) return `${t.name}:${pk}#${String(r.ordinal ?? '')}`;
    }
    return `${t.name}#${String(r.ordinal ?? r.id)}`;
  };

  /* Every config row gets a name first — roles, resources, actions, condition
     variables — so that a reference OUT of the version resolves too. Skipping
     the tables the clone covers was the last thing keeping two fresh seeds from
     agreeing: a condition node names a variable, and a variable is shared. */
  const order = cloneOrder(db);
  for (const t of db.tables) {
    if (t.kind !== 'config' || t.relation !== 'table') continue;
    for (const r of db.rows(t.name)) keyFor.set(String(r.id), named(t, r));
  }

  const membership = rowsOfVersion(db, versionId);
  const byTable = new Map<string, Row[]>();
  for (const { table, row } of membership.values()) {
    byTable.set(table, [...(byTable.get(table) ?? []), row]);
  }

  /* Naming repeats until it settles: a node is named after its condition, and
     the condition after its key, so one pass is enough — but the cycle means
     the order is not guaranteed, and two passes cost nothing. */
  const tables = order.map(n => db.table(n)!).filter(Boolean);
  for (let pass = 0; pass < 3; pass++) {
    for (const t of tables) {
      for (const r of byTable.get(t.name) ?? []) keyFor.set(String(r.id), named(t, r));
    }
  }

  for (const t of tables.slice().sort((a, b) => a.name.localeCompare(b.name))) {
    const rows = byTable.get(t.name) ?? [];
    if (!rows.length) continue;
    rowCounts[t.name] = rows.length;
    content[t.name] = rows
      .map(r => stable(r, t.columns.map(c => c.name), keyFor))
      .sort((a, b) => a.localeCompare(b))
      .map(x => JSON.parse(x) as unknown);
  }
  return { content, rowCounts };
}

function stable(row: Row, columns: string[], keyFor: Map<string, string>): string {
  const out: Record<string, unknown> = {};
  for (const c of columns.slice().sort()) {
    if (isVolatile(c)) continue;
    const v = row[c];
    out[c] = typeof v === 'string' && keyFor.has(v) ? keyFor.get(v) : v ?? null;
  }
  return JSON.stringify(out);
}

/** FNV-1a. Not a cryptographic hash and does not need to be — it answers
    "is this the same content?", not "did someone tamper with it?". */
export function hash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  /* A second pass over the length and a different offset, so short inputs that
     differ late do not collide as readily as a single 32-bit pass would. */
  let g = 0x9e3779b1;
  for (let i = input.length - 1; i >= 0; i--) {
    g ^= input.charCodeAt(i);
    g = Math.imul(g, 0x85ebca6b) >>> 0;
  }
  return (h.toString(16).padStart(8, '0') + g.toString(16).padStart(8, '0'));
}

export function contentHash(db: Db, versionId: string): string {
  return hash(JSON.stringify(snapshotOf(db, versionId).content));
}
