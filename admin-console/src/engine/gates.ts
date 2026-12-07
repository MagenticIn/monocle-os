/* Evaluating a gate, and saying what is unmet.

   A gate is a condition with a refusal code and, sometimes, an override policy.
   The interesting part is not whether it passes — it is what it says when it
   does not, and to whom.

   `condition_messages` carries the same refusal in the audience's own wording:
   staff get "No escrow contact has been provided — purchase only", the borrower
   gets "We are still gathering a few things". **Findings never go to the
   client**, which is why a gate about them has no borrower wording at all and
   falls back to the condition's own line rather than inventing one. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';
import { type Context } from './conditions.ts';

export type Audience = 'staff' | 'borrower' | 'broker' | 'vendor' | 'investor' | 'third_party';

export interface ClauseResult {
  node: Row;
  value: boolean;
  undecided: boolean;
  /** The clause's own message for this audience, when it has one. */
  message: string;
  guidance: string;
  /** What the evaluator actually read. */
  read: string;
  children: ClauseResult[];
}

export interface GateResult {
  gate: Row;
  condition: Row | null;
  passed: boolean;
  undecided: boolean;
  /** The clauses that failed, deepest first — what is unmet, in order. */
  unmet: ClauseResult[];
  root: ClauseResult | null;
  /** The whole refusal, in the audience's words. */
  refusal: string;
  code: number;
  override: Row | null;
}

export function evaluateGate(
  db: Db, gate: Row, ctx: Context, audience: Audience = 'staff',
): GateResult {
  const condition = gate.condition_id ? db.rows('conditions', { id: gate.condition_id })[0] ?? null : null;
  const code = Number(gate.refusal_code ?? 409);
  const override = gate.override_policy_id
    ? db.rows('override_policies', { id: gate.override_policy_id })[0] ?? null
    : null;

  if (!condition) {
    return {
      gate, condition: null, passed: true, undecided: true, unmet: [], root: null,
      refusal: `${String(gate.label)} has no condition, so it lets everything through.`,
      code, override,
    };
  }

  const nodes = db.rows('condition_nodes', { condition_id: condition.id });
  const messages = db.rows('condition_messages');
  const root = nodes.find(n => String(n.id) === String(condition.root_node_id))
    ?? nodes.find(n => !n.parent_id);
  if (!root) {
    return {
      gate, condition, passed: true, undecided: true, unmet: [], root: null,
      refusal: `${String(condition.label)} has no clauses.`,
      code, override,
    };
  }

  const result = walk(db, root, nodes, messages, ctx, audience);
  const unmet = collectUnmet(result);

  return {
    gate, condition, passed: result.value, undecided: result.undecided,
    unmet, root: result, code, override,
    refusal: result.value
      ? ''
      : phrase(db, condition, messages, audience, unmet),
  };
}

function walk(
  db: Db, node: Row, nodes: Row[], messages: Row[], ctx: Context, audience: Audience,
): ClauseResult {
  const kids = nodes.filter(n => String(n.parent_id) === String(node.id))
    .sort((a, b) => Number(a.ordinal) - Number(b.ordinal))
    .map(n => walk(db, n, nodes, messages, ctx, audience));

  const own = messages.filter(m => String(m.condition_node_id) === String(node.id));
  /* No falling back to the staff sentence. A clause with no wording for this
     audience contributes nothing to their refusal, because saying "Track record
     has not reached Initial" to a borrower is how internal language leaks —
     and the validator reports the gap rather than papering over it. */
  const mine = own.find(m => String(m.audience) === audience)
    ?? (audience === 'staff' ? own.find(m => String(m.audience) === 'staff') : undefined);
  const message = String(mine?.message ?? (audience === 'staff' ? node.fail_message ?? '' : ''));
  const guidance = String(own.find(m => String(m.audience) === 'staff')?.guidance ?? '');

  const kind = String(node.node_type);
  if (kind === 'all') {
    return {
      node, children: kids, message, guidance, read: '',
      value: kids.every(k => k.value),
      undecided: kids.some(k => k.undecided && !k.value),
    };
  }
  if (kind === 'any') {
    return {
      node, children: kids, message, guidance, read: '',
      value: kids.length === 0 || kids.some(k => k.value),
      undecided: !kids.some(k => k.value) && kids.some(k => k.undecided),
    };
  }
  if (kind === 'not') {
    const inner = kids[0];
    return {
      node, children: kids, message, guidance, read: '',
      value: inner ? !inner.value : true, undecided: inner?.undecided ?? true,
    };
  }
  return compare(db, node, ctx, message, guidance);
}

function compare(db: Db, node: Row, ctx: Context, message: string, guidance: string): ClauseResult {
  const variable = node.variable_id
    ? db.rows('condition_variables', { id: node.variable_id })[0]
    : undefined;
  const base = { node, children: [] as ClauseResult[], message, guidance };
  if (!variable) {
    return { ...base, value: true, undecided: true, read: 'this clause names no variable' };
  }

  const key = String(variable.key);
  const got = key in (ctx.values ?? {}) ? ctx.values![key]
    : key in ctx.scenario ? ctx.scenario[key]
    : undefined;

  if (got === undefined) {
    /* Undecidable, and reported. A gate that silently passes on missing data
       is a gate that does nothing on the loans that need it most. */
    return {
      ...base, value: true, undecided: true,
      read: `${String(variable.label)} is not something this run knows`,
    };
  }

  const want = node.value_json;
  const operator = String(node.operator);
  /* A ladder compares by position, not alphabetically — "Paid" is not >=
     "Received" because P sorts after R, it is less than it because the ladder
     says so. */
  const ladder = Array.isArray(variable.allowed_values) ? variable.allowed_values.map(String) : null;
  const value = apply(operator, got, want, ladder);

  return {
    ...base, value, undecided: false,
    read: `${String(variable.label)} is ${fmt(got)}${ladder ? ` (step ${ladder.indexOf(String(got)) + 1} of ${ladder.length})` : ''}`,
  };
}

function apply(operator: string, got: unknown, want: unknown, ladder: string[] | null): boolean {
  const rank = (v: unknown): number => (ladder ? ladder.indexOf(String(v)) : Number(v));
  switch (operator) {
    case 'eq': return String(got) === String(want);
    case 'ne': return String(got) !== String(want);
    case 'gt': return rank(got) > rank(want);
    case 'gte': return rank(got) >= rank(want);
    case 'lt': return rank(got) < rank(want);
    case 'lte': return rank(got) <= rank(want);
    case 'in': return (Array.isArray(want) ? want : [want]).some(v => String(v) === String(got));
    case 'not_in': return !(Array.isArray(want) ? want : [want]).some(v => String(v) === String(got));
    case 'is_true': return got === true;
    case 'is_false': return got === false || got === null;
    case 'is_null': return got === null || got === '';
    case 'is_not_null': return !(got === null || got === '');
    default: return true;
  }
}

const fmt = (v: unknown): string =>
  v === null || v === undefined ? '—' : typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v);

/** Every failing clause, leaves first — what is unmet, not merely that it is. */
function collectUnmet(r: ClauseResult): ClauseResult[] {
  if (r.value) return [];
  const kind = String(r.node.node_type);
  if (kind === 'all') return r.children.flatMap(collectUnmet);
  /* An `any` that failed failed as a whole: naming each branch separately would
     read as four problems where there is one choice. */
  if (kind === 'any') return [r];
  return [r];
}

function phrase(
  db: Db, condition: Row, messages: Row[], audience: Audience, unmet: ClauseResult[],
): string {
  const own = messages.filter(m => String(m.condition_id) === String(condition.id));
  const headline = own.find(m => String(m.audience) === audience)?.message
    ?? (audience === 'staff' ? condition.default_message : undefined);
  const lines = unmet.map(u => u.message).filter(Boolean);

  if (!headline && !lines.length) return String(condition.default_message ?? 'Refused.');
  if (audience !== 'staff' && !headline) {
    /* No wording was written for this audience. Saying the staff sentence to a
       borrower is how internal language leaks, so it says nothing instead. */
    return 'We cannot go ahead with this step yet. Your contact at Spreo can explain.';
  }
  void db;
  return [String(headline ?? ''), ...lines.map(l => `· ${l}`)].filter(Boolean).join('\n');
}
