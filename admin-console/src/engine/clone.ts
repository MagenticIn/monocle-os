/* Copying a version.

   This is the operation everything else rests on, and it was written three
   times before it was written once: the seed, the Workflows screen and the
   conformance suite each carried their own list of which tables to copy and in
   what order, and the moment P2 added `workflow_effects` two of the three
   quietly stopped copying it. The suite caught it, which is the suite working,
   but the bug should not have been possible.

   So the order is not a list any more. It is a topological sort over the
   design's own foreign keys, restricted to the versioned config tables: a table
   is copied after everything it points at. It cannot drift from the catalogue
   because it is computed from it. */

import { uuid, type Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';

export interface Inserter {
  insert(table: string, row: Record<string, unknown>): Row | null;
}

/* Which tables a clone has to copy.

   Not simply "the versioned ones". `conditions` carries workflow_version_id and
   `condition_nodes` does not — the nodes belong to the condition, and the
   condition belongs to the version. Copy only the versioned tables and the new
   draft's conditions still point at the published version's nodes: a
   cross-version reference the composite foreign keys cannot catch, because the
   child table has no version column for them to be composite with.

   So the set is a fixpoint: every versioned config table, plus every config
   table that points into the set. The same eleven tables that make
   `field_definitions` work make this necessary. */
function cloneSet(db: Db): Set<string> {
  const names = new Set(
    db.versionedTables().filter(t => t.name !== 'config_snapshots').map(t => t.name),
  );
  /* A table with a `workflow_id` has a scope of its own — it belongs to a
     definition, not to a version — so it is shared across versions on purpose
     and must not be copied. `roles` is the one that matters: it points at
     `conditions` for derived roles, which is enough to drag the entire access
     layer into a clone if the only test is "does it point into the set". */
  const candidates = db.tables.filter(t =>
    t.kind === 'config' && t.relation === 'table' && !names.has(t.name)
    && !t.columns.some(c => c.name === 'workflow_version_id')
    && !t.columns.some(c => c.name === 'workflow_id')
    /* A table that references workflow_versions is ABOUT versions, so it
       cannot be inside one. version_migrations records a move between two of
       them; cloning it into a version would be a category error. */
    && !t.columns.some(c => c.key === 'fk' && c.ref.replace(/^[a-z_]+\./, '') === 'workflow_versions'));

  let grew = true;
  while (grew) {
    grew = false;
    for (const t of candidates) {
      if (names.has(t.name)) continue;
      const parents = t.columns.filter(c => {
        if (c.key !== 'fk') return false;
        const target = (c.ref || '').replace(/^[a-z_]+\./, '');
        return target !== t.name && names.has(target);
      }).map(c => c.name);
      if (!parents.length) continue;

      /* Pointing at something in the set is not enough to be owned by it.
         `condition_variables` names a field_definition, which is versioned —
         but it also carries UNIQUE (key), with no parent column in it, which
         says its identity is global. Copying it per version collides on the
         second version, and the collision is the schema saying so.

         So: a table whose uniqueness is scoped by a parent is owned by that
         parent; a table whose uniqueness stands alone is shared. A table with
         no unique constraint at all — condition_nodes — is owned, because
         nothing else could identify one of its rows. */
      const uniques = t.constraints.filter(c => c.kind === 'unique' && c.enforced);
      const scopedByParent = uniques.length === 0
        || uniques.some(u => u.kind === 'unique' && u.columns.some(col => parents.includes(col)));
      if (!scopedByParent) continue;

      names.add(t.name); grew = true;
    }
  }
  return names;
}

/** Everything a clone copies, each after the ones it references. */
export function cloneOrder(db: Db): string[] {
  const names = cloneSet(db);
  const tables = db.tables.filter(t => names.has(t.name));

  /* Who each table depends on — its own foreign keys, minus self-references,
     which are real (a stage's parent_stage_id) and are resolved by the id map
     within a single pass rather than by ordering. */
  const deps = new Map<string, Set<string>>();
  for (const t of tables) {
    const set = new Set<string>();
    for (const c of t.columns) {
      if (c.key !== 'fk' || c.name === 'workflow_version_id') continue;
      const target = (c.ref || '').replace(/^[a-z_]+\./, '');
      if (target && target !== t.name && names.has(target)) set.add(target);
    }
    deps.set(t.name, set);
  }

  const out: string[] = [];
  const done = new Set<string>();
  const visiting = new Set<string>();

  const visit = (name: string): void => {
    if (done.has(name) || visiting.has(name)) return;   // a cycle just stops here
    visiting.add(name);
    for (const d of deps.get(name) ?? []) visit(d);
    visiting.delete(name);
    done.add(name);
    out.push(name);
  };
  /* Alphabetical entry order, so the result is the same on every run. */
  for (const name of [...names].sort()) visit(name);
  return out;
}

/** Tables the sort could not order because they point at each other. */
export function cloneCycles(db: Db): string[][] {
  const order = cloneOrder(db);
  const position = new Map(order.map((n, i) => [n, i]));
  const out: string[][] = [];
  for (const t of db.tables.filter(x => position.has(x.name))) {
    for (const c of t.columns) {
      if (c.key !== 'fk' || c.name === 'workflow_version_id') continue;
      const target = (c.ref || '').replace(/^[a-z_]+\./, '');
      if (!target || target === t.name || !position.has(target)) continue;
      if (position.get(target)! > position.get(t.name)!) out.push([t.name, target]);
    }
  }
  return out;
}

/* Which rows belong to a version.

   Table order is not enough, and cannot be: `conditions.root_node_id` points at
   a node and `condition_nodes.condition_id` points back at the condition, so no
   ordering of the two tables puts both parents before both children. Ordering
   them by table silently dropped every condition node from the clone, and the
   hash was identical on both sides precisely because both were missing them.

   So membership is decided over rows rather than tables: start with the rows
   that carry this version, then repeatedly take any dependent row that points
   at one already in, until nothing new arrives. */
export function rowsOfVersion(db: Db, versionId: string): Map<string, { table: string; row: Row }> {
  const order = cloneOrder(db);
  const inClone = new Set(order);
  const mine = new Map<string, { table: string; row: Row }>();

  for (const name of order) {
    const meta = db.table(name);
    if (!meta || !meta.columns.some(c => c.name === 'workflow_version_id')) continue;
    for (const r of db.rows(name, { workflow_version_id: versionId })) {
      mine.set(String(r.id), { table: name, row: r });
    }
  }

  const dependents = order
    .map(n => db.table(n)!)
    .filter(t => t && !t.columns.some(c => c.name === 'workflow_version_id'));

  let grew = true;
  while (grew) {
    grew = false;
    for (const t of dependents) {
      for (const r of db.rows(t.name)) {
        if (mine.has(String(r.id))) continue;
        const attached = t.columns.some(c =>
          c.key === 'fk' && typeof r[c.name] === 'string' && mine.has(String(r[c.name])));
        if (!attached) continue;
        mine.set(String(r.id), { table: t.name, row: r });
        grew = true;
      }
    }
  }
  void inClone;
  return mine;
}

/* Copy a version's rows into another version, remapping each reference as it
   goes. Anything left unmapped still points at the source — and it is the
   composite foreign key that catches that, not this loop. */
export function copyVersion(db: Db, t: Inserter, fromVersion: string, toVersion: string): Map<string, string> {
  const mine = rowsOfVersion(db, fromVersion);
  const order = cloneOrder(db);
  const rank = new Map(order.map((n, i) => [n, i]));
  const rows = [...mine.values()].sort((a, b) => (rank.get(a.table) ?? 0) - (rank.get(b.table) ?? 0));

  const map = new Map<string, string>();
  /* Two passes. The first writes every row with whatever references it can
     already resolve; the second fixes the ones that pointed at a row not yet
     copied — which is exactly the conditions/nodes cycle, and nothing else. */
  const patched: { table: string; source: Row; made: Row }[] = [];
  for (const { table, row } of rows) {
    const meta = db.table(table);
    if (!meta) continue;
    const copy: Record<string, unknown> = { ...row };
    delete copy.__rowid;
    copy.id = uuid();
    if (meta.columns.some(c => c.name === 'workflow_version_id')) copy.workflow_version_id = toVersion;
    for (const c of meta.columns) {
      if (c.key !== 'fk') continue;
      const v = row[c.name];
      if (typeof v !== 'string') continue;
      /* A reference to a row in this version that has not been copied yet is
         cleared rather than left pointing at the source, because pointing at
         the source is the one thing a clone must never do. The second pass
         puts it back. */
      if (map.has(v)) copy[c.name] = map.get(v);
      else if (mine.has(v)) copy[c.name] = null;
    }
    const made = t.insert(table, copy);
    if (made) { map.set(String(row.id), String(made.id)); patched.push({ table, source: row, made }); }
  }
  return map;
}

/** The second pass: references that were cleared because their target had not
    been written yet. Run inside the same transaction as copyVersion. */
export function relinkVersion(
  db: Db, t: Inserter & { update(table: string, key: string, patch: Record<string, unknown>): Row | null },
  map: Map<string, string>, fromVersion: string,
): number {
  const mine = rowsOfVersion(db, fromVersion);
  let fixed = 0;
  for (const [sourceId, { table, row }] of mine) {
    const newId = map.get(sourceId);
    const meta = db.table(table);
    if (!newId || !meta) continue;
    const patch: Record<string, unknown> = {};
    for (const c of meta.columns) {
      if (c.key !== 'fk') continue;
      const v = row[c.name];
      if (typeof v !== 'string' || !map.has(v)) continue;
      patch[c.name] = map.get(v);
    }
    if (!Object.keys(patch).length) continue;
    const current = t.update(table, `${newId}`, patch);
    if (current) fixed++;
  }
  return fixed;
}
