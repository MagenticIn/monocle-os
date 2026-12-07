/* One condition language.

   The design's own demo evaluates conditions with a `switch` over literal
   strings — fine for a document, useless behind a rule builder, because an
   administrator writing a new condition falls straight through to `default`.
   This walks the stored tree instead: `conditions` → `condition_nodes` →
   `condition_variables`, which is the thing M5 actually needs, built here first
   where it is cheap to get wrong.

   One rule governs everything: **anything it cannot decide is treated as true
   and reported.** A condition never silently hides a field. A field that should
   have been hidden and was shown is a question somebody asks; a field that
   should have been shown and was hidden is a field nobody knows is missing. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';

export interface Context {
  /** The permutation dials — channel, transaction_type, loan_type, … */
  scenario: Record<string, unknown>;
  /** Who is looking. `role_is_closing` reads this. */
  role?: string;
  /** Values on the loan itself, for field-backed variables. */
  values?: Record<string, unknown>;
}

export interface Verdict {
  value: boolean;
  /** True when the evaluator could not decide and defaulted to showing. */
  undecided: boolean;
  /** One sentence, in the terms the person on screen is using. */
  why: string;
}

const OPERATORS = [
  'eq', 'ne', 'in', 'not_in', 'gt', 'gte', 'lt', 'lte',
  'is_true', 'is_false', 'contains', 'is_null', 'is_not_null',
] as const;
export type Operator = (typeof OPERATORS)[number];
export const OPERATOR_LIST: readonly string[] = OPERATORS;

export function evaluateCondition(db: Db, conditionId: string | null | undefined, ctx: Context): Verdict {
  if (!conditionId) return { value: true, undecided: false, why: 'No condition.' };
  const condition = db.rows('conditions', { id: conditionId })[0];
  if (!condition) {
    return { value: true, undecided: true, why: 'The condition this points at is missing, so nothing was hidden.' };
  }
  const nodes = db.rows('condition_nodes', { condition_id: conditionId });
  const root = condition.root_node_id
    ? nodes.find(n => String(n.id) === String(condition.root_node_id))
    : nodes.find(n => !n.parent_id);
  if (!root) {
    return { value: true, undecided: true, why: `"${String(condition.label)}" has no clauses, so nothing was hidden.` };
  }
  return walk(db, root, nodes, ctx, String(condition.label));
}

function walk(db: Db, node: Row, nodes: Row[], ctx: Context, label: string): Verdict {
  const kids = nodes
    .filter(n => String(n.parent_id) === String(node.id))
    .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
  const negate = node.negate === true;
  const flip = (v: Verdict): Verdict => (negate ? { ...v, value: !v.value } : v);

  switch (String(node.node_type)) {
    case 'all': {
      const parts = kids.map(k => walk(db, k, nodes, ctx, label));
      const failed = parts.find(p => !p.value);
      return flip({
        value: !failed,
        undecided: parts.some(p => p.undecided),
        why: failed ? failed.why : parts.map(p => p.why).join(' and '),
      });
    }
    case 'any': {
      const parts = kids.map(k => walk(db, k, nodes, ctx, label));
      const passed = parts.find(p => p.value);
      return flip({
        value: Boolean(passed),
        undecided: !passed && parts.some(p => p.undecided),
        why: passed ? passed.why : parts.map(p => p.why).join(', and '),
      });
    }
    case 'not': {
      const inner = kids[0] ? walk(db, kids[0], nodes, ctx, label) : { value: true, undecided: true, why: 'nothing to negate' };
      return { value: !inner.value, undecided: inner.undecided, why: `not: ${inner.why}` };
    }
    case 'condition_ref':
      return flip(evaluateCondition(db, node.ref_condition_id ? String(node.ref_condition_id) : null, ctx));
    case 'compare':
      return flip(compare(db, node, ctx));
    default:
      /* count, exists and quantifier read rows off a loan, which P8 provides.
         Until then they are undecidable, and an undecidable clause shows. */
      return {
        value: true, undecided: true,
        why: `"${label}" uses a ${String(node.node_type)} clause, which needs a loan to read. Shown, and reported.`,
      };
  }
}

function compare(db: Db, node: Row, ctx: Context): Verdict {
  const variable = node.variable_id
    ? db.rows('condition_variables', { id: node.variable_id })[0]
    : undefined;
  if (!variable) {
    return { value: true, undecided: true, why: 'This clause names no variable. Shown, and reported.' };
  }
  const name = String(variable.label ?? variable.key);
  const key = String(variable.key);
  const operator = String(node.operator);
  const want = node.value_json;

  const got = read(db, variable, ctx);
  if (got === undefined) {
    return {
      value: true, undecided: true,
      why: `${name} is not something this screen knows yet. Shown, and reported.`,
    };
  }

  const shown = got === null || got === '' ? '—' : String(got);
  const wanted = Array.isArray(want) ? want.join(', ') : String(want);
  const decide = (ok: boolean, phrase: string): Verdict => ({ value: ok, undecided: false, why: `${name} is ${shown}${ok ? '' : `, ${phrase}`}` });

  switch (operator as Operator) {
    case 'eq': return decide(String(got) === String(want), `not ${wanted}`);
    case 'ne': return decide(String(got) !== String(want), `which is what this excludes`);
    case 'in': return decide(asArray(want).some(v => String(v) === String(got)), `not one of ${wanted}`);
    case 'not_in': return decide(!asArray(want).some(v => String(v) === String(got)), `one of ${wanted}`);
    case 'gt': return decide(Number(got) > Number(want), `not more than ${wanted}`);
    case 'gte': return decide(Number(got) >= Number(want), `less than ${wanted}`);
    case 'lt': return decide(Number(got) < Number(want), `not less than ${wanted}`);
    case 'lte': return decide(Number(got) <= Number(want), `more than ${wanted}`);
    case 'is_true': return decide(got === true, 'not set');
    case 'is_false': return decide(got === false || got === null, 'set');
    case 'contains': return decide(asArray(got).some(v => String(v) === String(want)), `does not include ${wanted}`);
    case 'is_null': return decide(got === null || got === '', 'not empty');
    case 'is_not_null': return decide(!(got === null || got === ''), 'empty');
    default:
      return {
        value: true, undecided: true,
        why: `"${operator}" is not an operator the evaluator knows. Shown, and reported.`,
      };
  }
  void key;
}

const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : [v]);

/** `undefined` means "cannot decide"; `null` means "decided, and it is empty". */
function read(db: Db, variable: Row, ctx: Context): unknown {
  const key = String(variable.key);
  switch (String(variable.kind)) {
    case 'permutation':
      return key in ctx.scenario ? ctx.scenario[key] ?? null : undefined;
    case 'context':
      if (key === 'acting_role') return ctx.role ?? null;
      return key in ctx.scenario ? ctx.scenario[key] ?? null : undefined;
    case 'field': case 'related_field': {
      const field = variable.field_definition_id
        ? db.rows('field_definitions', { id: variable.field_definition_id })[0]
        : undefined;
      const fieldKey = field ? String(field.key) : key;
      if (ctx.values && fieldKey in ctx.values) return ctx.values[fieldKey] ?? null;
      if (fieldKey in ctx.scenario) return ctx.scenario[fieldKey] ?? null;
      return undefined;
    }
    default:
      return undefined;
  }
}

/** Render a stored condition back as the expression a person would type. */
export function conditionToText(db: Db, conditionId: string | null | undefined): string {
  if (!conditionId) return '';
  const nodes = db.rows('condition_nodes', { condition_id: conditionId });
  const condition = db.rows('conditions', { id: conditionId })[0];
  if (!condition) return '';
  const root = nodes.find(n => String(n.id) === String(condition.root_node_id)) ?? nodes.find(n => !n.parent_id);
  return root ? text(db, root, nodes) : '';
}

function text(db: Db, node: Row, nodes: Row[]): string {
  const kids = nodes.filter(n => String(n.parent_id) === String(node.id))
    .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
  const kind = String(node.node_type);
  if (kind === 'all' || kind === 'any') {
    return kids.map(k => text(db, k, nodes)).join(kind === 'all' ? ' and ' : ' or ');
  }
  if (kind === 'not') return `not ${kids[0] ? text(db, kids[0], nodes) : '—'}`;
  if (kind !== 'compare') return `${kind}(…)`;
  const variable = node.variable_id ? db.rows('condition_variables', { id: node.variable_id })[0] : undefined;
  const v = node.value_json;
  const rendered = Array.isArray(v) ? `(${v.map(x => `'${String(x)}'`).join(', ')})` : typeof v === 'string' ? `'${v}'` : String(v);
  return `${String(variable?.key ?? '?')} ${String(node.operator)} ${rendered}`;
}
