/* Which workflow does this loan run?

   The selector reads the loan's own permutations. Every term of a selector must
   hold; the most specific match wins; and there is always a fallback, which is
   why exactly one definition may be `is_default`.

   The same permutations drive the Needs List in P6 — the design is explicit
   that the selector and the Needs List are two faces of one mechanism — so this
   module deliberately knows nothing about workflows beyond the terms. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';

export type Scenario = Record<string, string | number | boolean | null>;

export interface TermResult {
  term: Row;
  axis: string;
  operator: string;
  values: string[];
  got: unknown;
  ok: boolean;
  why: string;
}
export interface SelectorResult {
  selector: Row;
  definition: Row;
  terms: TermResult[];
  matched: boolean;
  /** Sum of the weights of the terms that had to hold. Highest wins. */
  specificity: number;
}
export interface Choice {
  chosen: Row | null;
  via: SelectorResult | null;
  /** Every selector, matched or not, most specific first. */
  all: SelectorResult[];
  fallback: Row | null;
  /** Set when two matching selectors tie on specificity. */
  ambiguous: SelectorResult[] | null;
}

export function evaluateTerm(term: Row, scenario: Scenario): TermResult {
  const axis = String(term.axis_key);
  const operator = String(term.operator);
  const values = (Array.isArray(term.values) ? term.values : []).map(String);
  const got = scenario[axis] ?? null;
  const asText = got === null ? '—' : String(got);

  let ok: boolean;
  let why: string;
  switch (operator) {
    case 'is_true': ok = got === true; why = `${axis} is ${asText}`; break;
    case 'is_false': ok = got === false; why = `${axis} is ${asText}`; break;
    case 'eq': ok = asText === values[0]; why = `${axis} is ${asText}, wanted ${values[0]}`; break;
    case 'in': ok = values.includes(asText); why = `${axis} is ${asText}, wanted one of ${values.join(', ')}`; break;
    case 'not_in': ok = !values.includes(asText); why = `${axis} is ${asText}, wanted none of ${values.join(', ')}`; break;
    case 'gt': ok = Number(got) > Number(values[0]); why = `${axis} is ${asText}, wanted more than ${values[0]}`; break;
    case 'gte': ok = Number(got) >= Number(values[0]); why = `${axis} is ${asText}, wanted at least ${values[0]}`; break;
    case 'lt': ok = Number(got) < Number(values[0]); why = `${axis} is ${asText}, wanted less than ${values[0]}`; break;
    case 'lte': ok = Number(got) <= Number(values[0]); why = `${axis} is ${asText}, wanted at most ${values[0]}`; break;
    default: ok = false; why = `${operator} is not an operator the evaluator knows`;
  }
  return { term, axis, operator, values, got, ok, why };
}

export function chooseWorkflow(db: Db, scenario: Scenario): Choice {
  const definitions = db.rows('workflow_definitions');
  const byId = new Map(definitions.map(d => [String(d.id), d]));
  const fallback = definitions.find(d => d.is_default === true) ?? null;

  const all: SelectorResult[] = [];
  for (const s of db.rows('workflow_selectors')) {
    if (s.active === false) continue;
    const definition = byId.get(String(s.workflow_definition_id));
    if (!definition) continue;
    const terms = db.rows('workflow_selector_terms', { workflow_selector_id: s.id })
      .map(t => evaluateTerm(t, scenario));
    all.push({
      selector: s, definition, terms,
      /* A selector with no terms matches everything, which is why the validator
         warns about one: it is almost never what was meant. */
      matched: terms.every(t => t.ok),
      specificity: terms.reduce((n, t) => n + Number(t.term.weight ?? 1), 0),
    });
  }

  all.sort((a, b) => b.specificity - a.specificity || Number(b.selector.priority) - Number(a.selector.priority));
  const matched = all.filter(r => r.matched);
  const top = matched[0] ?? null;
  const tied = top ? matched.filter(r => r.specificity === top.specificity && Number(r.selector.priority) === Number(top.selector.priority)) : [];

  return {
    chosen: top ? top.definition : fallback,
    via: top,
    all,
    fallback,
    ambiguous: tied.length > 1 ? tied : null,
  };
}

/** The version a loan would bind to: the definition's latest published one. */
export function publishedVersionOf(db: Db, definitionId: string): Row | null {
  const versions = db.rows('workflow_versions', { workflow_definition_id: definitionId })
    .filter(v => v.status === 'published')
    .sort((a, b) => Number(b.version) - Number(a.version));
  return versions[0] ?? null;
}
