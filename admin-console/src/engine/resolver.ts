/* The resolver.

   Between a user clicking a loan and the page rendering, the server answers:
   for this field, in this group, at this stage, for this role, under this
   workflow — hidden, read, edit or required?

   The design puts the whole algorithm in its columns rather than in prose, and
   this follows the columns rather than the demo:

     `permission_resources.depth`   how far down the tree the grant sits.
                                    Deeper beats shallower.
     `resolution_mode`              inherit — the grants above still apply.
                                    sealed — any grant here silences everything
                                    above. `is_sensitive` forces it.
     `subject_specificity`          user 3, role 2, principal_kind 1, any 0.
                                    A rule about a person beats a rule about
                                    their role.
     `stage_scope`                  any · at · from · until. "until" is Dan's
                                    handover: Credit edits until LOI Signed and
                                    reads after.
     `priority`                     the author's tie-break, used only when two
                                    grants sit at the same level with the same
                                    specificity.
     `default_effect`               what happens when nothing matches anywhere:
                                    hidden for anything you look at, deny for
                                    anything you do.

   On a tie the MORE RESTRICTIVE effect wins. That is the direction to be wrong
   in, and it is the design's. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';
import { evaluateCondition, type Context } from './conditions.ts';

export type Effect = 'hidden' | 'read' | 'edit' | 'required' | 'allow' | 'deny';

export const RANK: Record<string, number> = {
  hidden: 0, deny: 0, read: 1, allow: 1, edit: 2, required: 3,
};

export interface Candidate {
  grant: Row;
  /** The resource the grant is written against, which may be an ancestor. */
  at: Row;
  depth: number;
  applies: boolean;
  /** Why it does not apply, when it does not. */
  why: string;
  /** A residual condition — true now, but the loan decides. */
  residual: boolean;
}

export interface Resolution {
  effect: Effect;
  /** 'grant' · 'default' · 'sealed' */
  reason: 'grant' | 'default';
  winner: Candidate | null;
  /** The grant the winner beat, when there was one. */
  beaten: Candidate | null;
  /** Everything that could have applied, most specific first. */
  chain: Candidate[];
  /** The level a sealed resource stopped the walk at, if one did. */
  sealedAt: Row | null;
  depth: number;
  note: string;
  /** The residual condition, if the answer still depends on the loan. */
  conditionId: string | null;
  rowScope: boolean;
}

export interface ResolveContext extends Context {
  roleKey: string;
  stageId: string | null;
  stageOrdinal: number;
}

/** Everything the resolver needs, read once and reused across a whole grid. */
export interface Index {
  resources: Row[];
  byId: Map<string, Row>;
  ancestors: Map<string, Row[]>;
  grantsByResource: Map<string, Row[]>;
  rolesByKey: Map<string, Row>;
  roleAncestry: Map<string, Set<string>>;
  stages: Row[];
  stageOrdinal: Map<string, number>;
}

export function buildIndex(db: Db, versionId: string): Index {
  const resources = db.rows('permission_resources');
  const byId = new Map(resources.map(r => [String(r.id), r]));

  const ancestors = new Map<string, Row[]>();
  for (const r of resources) {
    const line: Row[] = [];
    let cur: Row | undefined = r;
    const guard = new Set<string>();
    while (cur && !guard.has(String(cur.id))) {
      guard.add(String(cur.id));
      line.push(cur);
      cur = cur.parent_id ? byId.get(String(cur.parent_id)) : undefined;
    }
    ancestors.set(String(r.id), line);      // deepest first
  }

  const grantsByResource = new Map<string, Row[]>();
  for (const g of db.rows('permission_grants', { workflow_version_id: versionId })) {
    if (g.active === false) continue;
    const k = String(g.resource_id);
    grantsByResource.set(k, [...(grantsByResource.get(k) ?? []), g]);
  }

  const roles = db.rows('roles');
  const rolesByKey = new Map(roles.map(r => [String(r.key), r]));
  /* A role inherits its parents' grants — role_parents is a graph the resolver
     walks, bounded at four by the trigger that refuses a deeper chain. */
  const parents = db.rows('role_parents');
  const roleAncestry = new Map<string, Set<string>>();
  for (const r of roles) {
    const set = new Set<string>([String(r.id)]);
    let frontier = [String(r.id)];
    for (let depth = 0; depth < 4 && frontier.length; depth++) {
      const next: string[] = [];
      for (const id of frontier) {
        for (const edge of parents.filter(e => String(e.child_role_id) === id)) {
          const up = String(edge.parent_role_id);
          if (!set.has(up)) { set.add(up); next.push(up); }
        }
      }
      frontier = next;
    }
    roleAncestry.set(String(r.id), set);
  }

  const stages = db.rows('stages', { workflow_version_id: versionId })
    .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
  return {
    resources, byId, ancestors, grantsByResource, rolesByKey, roleAncestry, stages,
    stageOrdinal: new Map(stages.map(s => [String(s.id), Number(s.ordinal)])),
  };
}

export function resolve(db: Db, index: Index, resourceId: string, ctx: ResolveContext): Resolution {
  const line = index.ancestors.get(resourceId) ?? [];
  const resource = line[0];
  const role = index.rolesByKey.get(ctx.roleKey);
  const mine = role ? index.roleAncestry.get(String(role.id)) ?? new Set([String(role.id)]) : new Set<string>();

  const chain: Candidate[] = [];
  let sealedAt: Row | null = null;

  for (const level of line) {
    const grants = index.grantsByResource.get(String(level.id)) ?? [];
    const here: Candidate[] = [];
    for (const g of grants) {
      if (String(g.grant_kind) !== 'field') continue;
      here.push(judge(db, g, level, role, mine, ctx, index));
    }
    chain.push(...here);

    /* "Any grant here silences everything above" — and *any* is the word that
       matters. If sealing only took effect for the role the grant names, then a
       role with no grant of its own would still inherit `edit` on the Buy Rate
       from whoever was granted the Loan tab, which is the exact thing sealing
       exists to prevent. So one grant written here seals the level for
       everybody, and a role without one falls to the resource's own default. */
    const sealed = level.resolution_mode === 'sealed' || level.is_sensitive === true;
    if (sealed && grants.length) { sealedAt = level; break; }
  }

  chain.sort(compare);
  const live = chain.filter(c => c.applies);

  if (!live.length) {
    const fallback = String(resource?.default_effect ?? 'hidden') as Effect;
    return {
      effect: fallback, reason: 'default', winner: null, beaten: null, chain,
      sealedAt, depth: -1, conditionId: null, rowScope: false,
      note: sealedAt
        ? `${String(sealedAt.label)} is sealed, and nothing here is granted to ${ctx.roleKey}. Nothing above it was consulted — that is what sealing a sensitive resource is for.`
        : chain.length
          ? `No grant reaches this for ${ctx.roleKey}. ${chain.length} could have, and none did — deny by default.`
          : `No grant reaches this for ${ctx.roleKey}. Deny by default: every role starts with nothing.`,
    };
  }

  /* Deepest wins; on a tie the most restrictive does. */
  const top = live[0];
  const tied = live.filter(c => sameLevel(c, top));
  const winner = tied.reduce((a, b) => (RANK[String(a.grant.effect)] <= RANK[String(b.grant.effect)] ? a : b));
  const beaten = live.find(c => c !== winner) ?? null;

  return {
    effect: String(winner.grant.effect) as Effect,
    reason: 'grant', winner, beaten, chain, sealedAt,
    depth: winner.depth,
    conditionId: winner.residual ? String(winner.grant.condition_id) : null,
    rowScope: winner.grant.row_scope === true,
    note: describe(winner, beaten, tied.length, sealedAt),
  };
}

function judge(
  db: Db, g: Row, level: Row, role: Row | undefined,
  mine: Set<string>, ctx: ResolveContext, index: Index,
): Candidate {
  const depth = Number(level.depth ?? 0);
  const base = { grant: g, at: level, depth, residual: false };

  const subject = String(g.subject_kind);
  if (subject === 'role') {
    if (!role) return { ...base, applies: false, why: `There is no role called ${ctx.roleKey}.` };
    if (!mine.has(String(g.role_id))) {
      const named = db.rows('roles', { id: g.role_id })[0];
      return { ...base, applies: false, why: `Written for ${String(named?.name ?? 'another role')}.` };
    }
  } else if (subject === 'user' || subject === 'principal_kind') {
    return { ...base, applies: false, why: 'Written for a named person rather than a role.' };
  }

  const stage = stageWindow(g, ctx, index);
  if (!stage.ok) return { ...base, applies: false, why: stage.why };

  if (g.condition_id) {
    const v = evaluateCondition(db, String(g.condition_id), ctx);
    if (!v.value) return { ...base, applies: false, why: v.why };
    /* Decided now, but the loan may still decide it — which is what
       effective_permissions.condition_id means by "the residual condition". */
    return { ...base, applies: true, residual: v.undecided, why: v.why };
  }
  return { ...base, applies: true, why: '' };
}

/** any · at · from · until — and `until` is the one that matters. */
function stageWindow(g: Row, ctx: ResolveContext, index: Index): { ok: boolean; why: string } {
  const scope = String(g.stage_scope ?? 'any');
  if (scope === 'any') return { ok: true, why: '' };
  const target = g.stage_id ? index.stageOrdinal.get(String(g.stage_id)) : undefined;
  const name = g.stage_id
    ? String(index.stages.find(s => String(s.id) === String(g.stage_id))?.name ?? 'that stage')
    : 'that stage';
  if (target === undefined) return { ok: true, why: '' };

  switch (scope) {
    case 'at':
      return ctx.stageOrdinal === target
        ? { ok: true, why: `At ${name}.` }
        : { ok: false, why: `Applies at ${name} only.` };
    case 'from':
      return ctx.stageOrdinal >= target
        ? { ok: true, why: `From ${name} onward.` }
        : { ok: false, why: `Applies from ${name} onward.` };
    case 'until':
      return ctx.stageOrdinal <= target
        ? { ok: true, why: `Until ${name}.` }
        : { ok: false, why: `Applied until ${name}; the loan is past it.` };
    default:
      return { ok: true, why: '' };
  }
}

/* Deeper first; then the narrower subject; then a stage-scoped grant over an
   unscoped one; then the author's priority; then the more restrictive. */
function compare(a: Candidate, b: Candidate): number {
  return b.depth - a.depth
    || Number(b.grant.subject_specificity ?? 0) - Number(a.grant.subject_specificity ?? 0)
    || (b.grant.stage_scope === 'any' ? 0 : 1) - (a.grant.stage_scope === 'any' ? 0 : 1)
    || Number(b.grant.priority ?? 0) - Number(a.grant.priority ?? 0)
    || RANK[String(a.grant.effect)] - RANK[String(b.grant.effect)];
}

const sameLevel = (a: Candidate, b: Candidate): boolean =>
  a.depth === b.depth
  && Number(a.grant.subject_specificity ?? 0) === Number(b.grant.subject_specificity ?? 0)
  && (a.grant.stage_scope === 'any') === (b.grant.stage_scope === 'any');

function describe(winner: Candidate, beaten: Candidate | null, tied: number, sealedAt: Row | null): string {
  const where = `${String(winner.at.kind)} · ${String(winner.at.label)}`;
  /* The design writes the floor as a row: {r:'*', t:'all', e:'hidden'} —
     "deny by default. Every role starts with nothing." When that row is the
     winner, saying so is more useful than naming the workflow resource. */
  if (String(winner.grant.subject_kind) === 'any' && winner.depth === 0) {
    return 'Deny by default. Every role starts with nothing, and that floor is a row rather than an absence.';
  }
  let note = `${String(winner.grant.effect)}, from a grant on ${where}`;
  if (winner.grant.stage_scope !== 'any') note += `, scoped ${String(winner.grant.stage_scope)} a stage`;
  note += '.';
  if (tied > 1) note += ` ${tied} grants sat at the same level; the most restrictive won.`;
  if (beaten) {
    note += ` It beat ${String(beaten.grant.effect)} on ${String(beaten.at.kind)} · ${String(beaten.at.label)}`;
    note += beaten.depth < winner.depth ? ', which sits higher up the tree.' : '.';
  }
  if (sealedAt) note += ` ${String(sealedAt.label)} is sealed, so nothing above it was consulted.`;
  if (winner.residual) note += ' Its condition could not be decided without a loan, so the answer is provisional.';
  return note;
}

/* ── Actions ───────────────────────────────────────────────────────────────── */

export interface ActionResolution {
  effect: 'allow' | 'deny';
  winner: Row | null;
  note: string;
  gate: Row | null;
}

export function resolveAction(
  db: Db, index: Index, actionId: string, ctx: ResolveContext, versionId: string,
): ActionResolution {
  const action = db.rows('permission_actions', { id: actionId })[0];
  const role = index.rolesByKey.get(ctx.roleKey);
  const mine = role ? index.roleAncestry.get(String(role.id)) ?? new Set<string>() : new Set<string>();

  const grants = db.rows('permission_grants', { workflow_version_id: versionId })
    .filter(g => String(g.grant_kind) === 'action' && String(g.action_id) === actionId && g.active !== false)
    .filter(g => String(g.subject_kind) !== 'role' || mine.has(String(g.role_id)))
    .filter(g => stageWindow(g, ctx, index).ok)
    .sort((a, b) => Number(b.subject_specificity ?? 0) - Number(a.subject_specificity ?? 0));

  const gate = action
    ? db.rows('gate_definitions', { workflow_version_id: versionId })
      .find(x => String(x.guarded_ref) === String(action.key)) ?? null
    : null;

  if (!grants.length) {
    return {
      effect: 'deny', winner: null, gate,
      note: `${String(action?.name ?? 'That action')} is not granted to ${ctx.roleKey}. `
        + `${String(action?.refusal_code ?? '403')} by default — the role is not granted this action.`,
    };
  }
  const winner = grants[0];
  return {
    effect: String(winner.effect) === 'allow' ? 'allow' : 'deny',
    winner, gate,
    note: gate
      ? `Granted, then checked against the ${String(gate.label)} gate — ${String(gate.refusal_code)} if unmet.`
      : 'Granted.',
  };
}
