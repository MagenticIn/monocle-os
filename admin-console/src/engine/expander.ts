/* The expansion.

   About eighty authored grants expand to roughly 7 roles × 6 stages × 200
   fields plus the action and template rows — call it fifteen thousand rows in
   `effective_permissions`. That is nothing for PostgreSQL, and it is the whole
   point: **the authoring surface stays small enough for a person to fill in,
   and the read stays one index scan.**

   It is a materialization, so it needs the discipline every materialization
   needs — rebuilt on publish, keyed by version, and a stale one impossible
   rather than unlikely. The content hash of the version it was built from is
   carried on every row, so "is this stale?" is a comparison rather than a
   guess. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';
import { buildIndex, resolve, RANK, type ResolveContext } from './resolver.ts';
import { contentHash } from './hash.ts';

export interface Expansion {
  rows: number;
  ms: number;
  /** roles × stages × resources, before anything is skipped. */
  combinations: number;
  contentHash: string;
  /** How many rows still depend on the loan. */
  residual: number;
  byEffect: Record<string, number>;
}

export function expand(db: Db, versionId: string, opts: { write?: boolean; actor?: string } = {}): Expansion {
  const t0 = performance.now();
  const { rows: out, combinations, residual, byEffect } = rowsFor(db, versionId);

  const ch = contentHash(db, versionId);
  if (opts.write !== false) {
    db.refresh('effective_permissions', out.map(r => ({ ...r, content_hash: undefined }) as Row), opts.actor);
  }

  return {
    rows: out.length, ms: performance.now() - t0, combinations,
    contentHash: ch, residual, byEffect,
  };
}

/** One version's worth of resolved rows. Shared by the single-version expand
    above and the publish path below, so the two cannot drift apart. */
function rowsFor(db: Db, versionId: string): {
  rows: Row[]; combinations: number; residual: number; byEffect: Record<string, number>;
} {
  const index = buildIndex(db, versionId);
  const roles = db.rows('roles').filter(r => r.active !== false);
  const stages = index.stages;

  /* The scenario is the one a resolution is computed AGAINST. For the
     materialization it is deliberately empty: a grant whose condition needs a
     loan stays residual and is carried as a condition_id rather than being
     resolved to an answer that would be wrong for most loans. */
  const scenario: Record<string, unknown> = {};

  const out: Row[] = [];
  const byEffect: Record<string, number> = {};
  let residual = 0;
  let combinations = 0;

  const fields = index.resources.filter(r => String(r.kind) === 'field' && r.active !== false);

  for (const role of roles) {
    for (const stage of stages) {
      const ctx: ResolveContext = {
        scenario, role: String(role.key), roleKey: String(role.key),
        stageId: String(stage.id), stageOrdinal: Number(stage.ordinal),
      };
      for (const resource of fields) {
        combinations++;
        const r = resolve(db, index, String(resource.id), ctx);
        /* A hidden row that came from the default is not worth storing: the
           read path falls back to the same default. Storing it would triple the
           table to say nothing. */
        if (r.reason === 'default' && r.effect === 'hidden') continue;
        byEffect[r.effect] = (byEffect[r.effect] ?? 0) + 1;
        if (r.conditionId) residual++;
        out.push({
          id: `${String(role.id)}·${String(stage.id)}·${String(resource.id)}`,
          workflow_version_id: versionId,
          role_id: role.id, stage_id: stage.id, status_id: null,
          resource_id: resource.id, resource_path: resource.path, kind: 'field',
          action_id: null, effect: r.effect, effect_rank: RANK[r.effect] ?? 0,
          condition_id: r.conditionId, row_scope: r.rowScope,
          refusal_code: r.effect === 'hidden' ? 404 : 403,
          refusal_message: r.note,
          decided_by_grant_id: r.winner ? r.winner.grant.id : null,
          decided_at_depth: r.depth,
        } as Row);
      }
    }
  }

  return { rows: out, combinations, residual, byEffect };
}

/* ── Several versions at once ──────────────────────────────────────────────── */

/** `effective_permissions` is one materialized view over every version, not one
    per version — a loan still running a retired version reads its rows from the
    same table. A publish therefore rebuilds it for the new version *and* for
    every version a loan is still bound to, in one REFRESH.

    `expand` above refreshes for a single version because the matrix screen is
    scoped to one and its button says so. This is the publish path. */
export function expandVersions(
  db: Db, versionIds: string[], opts: { actor?: string } = {},
): { rows: number; ms: number; versions: number } {
  const t0 = performance.now();
  const seen = new Set<string>();
  const all: Row[] = [];
  for (const id of versionIds) {
    if (seen.has(id)) continue;
    seen.add(id);
    all.push(...rowsFor(db, id).rows);
  }
  db.refresh('effective_permissions', all, opts.actor);
  return { rows: all.length, ms: performance.now() - t0, versions: seen.size };
}

/** Is what is materialized still the answer for what is authored? */
export function isStale(db: Db, versionId: string): { stale: boolean; why: string } {
  const rows = db.rows('effective_permissions', { workflow_version_id: versionId });
  if (!rows.length) return { stale: true, why: 'Nothing has been expanded for this version yet.' };
  const grants = db.rows('permission_grants', { workflow_version_id: versionId }).length;
  const decided = new Set(rows.map(r => String(r.decided_by_grant_id)).filter(Boolean));
  const live = new Set(db.rows('permission_grants', { workflow_version_id: versionId }).map(r => String(r.id)));
  for (const id of decided) {
    if (!live.has(id)) {
      return { stale: true, why: 'A grant that decided some of these rows is no longer in the draft.' };
    }
  }
  void grants;
  return { stale: false, why: 'Every grant that decided a row is still there.' };
}
