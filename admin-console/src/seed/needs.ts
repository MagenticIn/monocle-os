/* The Needs List, as rules rather than as a function.

   The design holds the sixteen rules as JavaScript predicates — `p =>
   p.transaction_type === 'Purchase'` — which is exactly right for a document
   and exactly wrong for a studio: a predicate cannot be edited by an
   administrator, shown to a reviewer, or asked *why did this item appear*.

   So each one becomes a stored condition in the same table the gates and the
   field rules use. Every item a rule produces then carries the rule, the dial
   and the value that fired it, which is what makes "Because this is a Purchase"
   a link rather than a sentence somebody typed.

   **One thing had to be worked around.** `needs_rules` has no column naming its
   condition. Its own `condition` column says "the evaluator reads
   `needs_rule_conditions` and never this column" — and `needs_rule_conditions`
   is one of the four tables the consolidation merged into `conditions`, so the
   evaluator is pointed at a table that no longer exists and the one column left
   is the one it is told not to read. The condition id goes in that column,
   because there is nowhere else, and the gap is on the Audit screen. */

import type { Db } from '../db/kernel.ts';
import type { Refusal, Row } from '../db/types.ts';
import { NEEDS_RULES, type DNeedsRule } from './design.ts';

type Collect = (r: { ok: boolean; refusals?: Refusal[] }) => void;

export interface NeedsIds {
  condition: Map<string, string>;
  variable: Map<string, string>;
  dimension: Map<string, string>;
  list: Map<string, string>;
  requirementType: Map<string, string>;
  rule: Map<string, string>;
  status: Map<string, string>;
}

/* Each rule's predicate, written out. The dial it reads is named, so a
   generated item can say which dial put it there rather than only which rule. */
interface RuleCondition {
  node: 'compare' | 'all';
  variable?: string; operator?: string; value?: unknown;
  terms?: RuleCondition[];
  /** The dial this rule watches, for the "why" on a generated item. */
  dimension?: string;
}

export const RULE_CONDITIONS: Record<string, RuleCondition | null> = {
  'std-guar': null,
  'std-entity': null,
  'std-disc': null,
  internal: null,
  'tr-dscr': { node: 'compare', variable: 'loan_type', operator: 'eq', value: 'DSCR', dimension: 'loan_type' },
  'tr-rtl': { node: 'compare', variable: 'loan_type', operator: 'ne', value: 'DSCR', dimension: 'loan_type' },
  purchase: { node: 'compare', variable: 'transaction_type', operator: 'eq', value: 'Purchase', dimension: 'transaction_type' },
  refi: { node: 'compare', variable: 'transaction_type', operator: 'ne', value: 'Purchase', dimension: 'transaction_type' },
  midcon: {
    node: 'all', dimension: 'mid_construction',
    terms: [
      { node: 'compare', variable: 'transaction_type', operator: 'ne', value: 'Purchase' },
      { node: 'compare', variable: 'mid_construction', operator: 'is_true' },
    ],
  },
  broker: { node: 'compare', variable: 'channel', operator: 'eq', value: 'Broker', dimension: 'channel' },
  'guar-n': { node: 'compare', variable: 'guarantors', operator: 'gt', value: 1, dimension: 'guarantors' },
  sf: { node: 'compare', variable: 'adding_sf', operator: 'is_true', dimension: 'adding_sf' },
  reno: {
    node: 'compare', variable: 'loan_type', operator: 'in',
    value: ['Light Reno', 'Heavy Reno', 'GUC'], dimension: 'loan_type',
  },
  dscr: { node: 'compare', variable: 'loan_type', operator: 'eq', value: 'DSCR', dimension: 'loan_type' },
  global: { node: 'compare', variable: 'global_required', operator: 'is_true', dimension: 'global_required' },
  partner: { node: 'compare', variable: 'capital_source', operator: 'is_not_null', dimension: 'capital_source' },
};

/* Which list each group of items belongs on. Today everything is the Needs
   List; the design's point is that the same engine also builds the closing
   checklist, so the column exists from the start. */
const INTERNAL_GROUP = 'Internal — never shown to the borrower';

const slug = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 60);

export function seedNeeds(db: Db, v: string, ids: NeedsIds, collect: Collect, actor: string): void {
  const listId = ids.list.get('needs_list');
  if (!listId) return;

  /* 0 · A variable per dial.

         Every permutation dimension becomes something the condition language
         can read. Without it the rules can name a dial and no clause can
         evaluate one — which is what the CHECK on condition_nodes says out
         loud: a compare with no variable is refused. */
  collect(db.as(actor).tx('seed · a variable for every dial', t => {
    for (const d of db.rows('permutation_dimensions')) {
      const key = String(d.key);
      if (ids.variable.has(key)) continue;
      const row = t.insert('condition_variables', {
        key, label: String(d.label), kind: 'permutation',
        data_type: d.kind === 'flag' ? 'boolean' : d.kind === 'count' ? 'number' : 'text',
        permutation_value_set_id: d.id,
        row_cap: 1000, is_sensitive: false, active: true,
        source_note: '00-what-we-are-building.md §3 — a dial the rules can read',
      });
      if (row) ids.variable.set(key, String(row.id));
    }
  }));

  /* 1 · A condition per rule that has one, in the shared table. */
  collect(db.as(actor).tx('seed · the Needs List conditions', t => {
    for (const rule of NEEDS_RULES as DNeedsRule[]) {
      const spec = RULE_CONDITIONS[rule.id];
      if (!spec) continue;
      const condition = t.insert('conditions', {
        workflow_version_id: v, key: `needs_${rule.id.replace(/-/g, '_')}`,
        label: typeof rule.why === 'string' ? rule.why : `${rule.group} applies`,
        purpose: 'needs_rule', severity: 'advisory', is_system: false,
        validation_state: 'valid', max_nodes: 16, is_assumption: false, active: true,
        default_message: typeof rule.why === 'string' ? rule.why : rule.group,
        source_note: '02-the-flowchart.md §5 and Dan’s list of 15 September',
        created_by: actor,
      });
      if (!condition) continue;
      ids.condition.set(`needs_${rule.id}`, String(condition.id));
      const rootId = writeNode(t, String(condition.id), null, spec, 0, ids.variable);
      if (rootId) t.update('conditions', String(condition.id), { root_node_id: rootId });
    }
  }));

  /* 2 · The catalogue, and one rule per item.

         Phase 1's `needs_rules` carries `requirement_type_id NOT NULL` — one
         rule, one item — and the design's extension keeps it. The design's own
         array bundles several items under one heading for readability, which
         reads well and is not the table's shape: sixteen headings produce
         thirty-five rules, each naming the one thing it asks for. */
  collect(db.as(actor).tx('seed · the Needs List catalogue and rules', t => {
    let ordinal = 0;
    const typeFor = new Map<string, Row>();

    for (const rule of NEEDS_RULES as DNeedsRule[]) {
      const conditionId = ids.condition.get(`needs_${rule.id}`) ?? null;
      const spec = RULE_CONDITIONS[rule.id];
      const why = typeof rule.why === 'function' ? rule.why({}) : rule.why;
      const internal = rule.group === INTERNAL_GROUP;

      for (const item of rule.add) {
        let type = typeFor.get(item.t);
        if (!type) {
          const made = t.insert('requirement_types', {
            list_id: listId,
            subject_scope: item.perGuarantor ? 'guarantor' : 'loan',
            /* Disclosures is the one the record singles out — Guarantor 1 only,
               and guarantors 2 and beyond see the "Primary only" card. */
            party_ordinal_min: item.perGuarantor ? 1 : null,
            party_ordinal_max: item.perGuarantor && /disclosure/i.test(item.t) ? 1 : null,
            borrower_label: item.t,
            expected_file_count: /2 months|two months/i.test(item.t) ? 2 : 1,
            carry_over_mode: internal ? 'never' : 'offer',
            package_key: null, review_path_key: internal ? 'internal' : 'third_party',
            group_key: rule.group,
            per_guarantor: Boolean(item.perGuarantor),
            validity_days: /credit report/i.test(item.t) ? 90 : null,
            borrower_facing: !internal && !item.internal,
            locked_to_borrower: false,
            signature_channel: item.sig ?? null,
            default_routing: internal ? 'immediate' : 'package',
            /* The Phase 1 columns, kept in step. `internal` is the old flag
               that `borrower_facing` now carries; the design's own note about
               `per_guarantor` says the same thing — kept, deprecated, and
               maintained as a mirror until nothing reads it. */
            key: slug(item.t), label: item.t, internal,
            source_note: '02-the-flowchart.md §5', ordinal: typeFor.size + 1, active: true,
          });
          if (!made) continue;
          type = made;
          typeFor.set(item.t, made);
          ids.requirementType.set(item.t, String(made.id));
        }

        const made = t.insert('needs_rules', {
          list_id: listId, effect: 'add',
          provenance_text: String(why),
          label_override: null, description_override: null,
          routing_override: internal ? 'immediate' : null,
          package_key: null, subject_scope_override: null,
          version: 1, effective_from: new Date().toISOString(), effective_to: null,
          superseded_by_id: null,
          /* The only column left to hold the condition. See the note at the top
             of this file, and the Audit screen. */
          condition: {
            condition_id: conditionId,
            dimension_key: spec?.dimension ?? null,
            rule_key: rule.id,
          },
          requirement_type_id: type.id,
          name: `${rule.id} · ${item.t}`,
          /* `action` is the Phase 1 column and `effect` is the design's; they
             say the same thing, and both are set until nothing reads the old
             one. */
          action: 'add',
          source_note: '02-the-flowchart.md §5',
          ordinal: ++ordinal, active: true,
        });
        if (made) ids.rule.set(`${rule.id}|${item.t}`, String(made.id));
      }
    }
  }));

  /* 3 · The actions a person may take on a list, which is what the permission
         matrix grants against. `soft_only` is CHECKed true: the engine has no
         hard-delete path at all, and a removed item goes to the drawer. */
  collect(db.as(actor).tx('seed · what may be done to a list', t => {
    const ACTIONS: [string, string, boolean, boolean, string | null][] = [
      ['add_item', 'Add an item', true, true, null],
      ['remove_item', 'Mark not needed', true, false, 'Ask Credit by email'],
      ['restore_item', 'Put it back', false, true, null],
      ['release_to_counterparty', 'Release to the client', false, true, null],
      ['accept_carry_over', 'Use the copy on file', false, true, null],
      ['edit_label', 'Reword it', true, true, null],
    ];
    for (const [action, label, requiresReason, renderWhenDenied, hint] of ACTIONS) {
      t.insert('requirement_list_actions', {
        list_id: listId, action, label,
        requires_reason: requiresReason, soft_only: true,
        render_control_when_denied: renderWhenDenied,
        denied_hint: hint, denied_hint_template_id: null,
        source_note: action === 'remove_item'
          ? 'D-013 — "I don’t want a button… it’s distracting." A role without the grant sees no button at all'
          : '01-the-process.md',
      });
    }
  }));
}

function writeNode(
  t: {
    insert(table: string, row: Record<string, unknown>): Row | null;
    update(table: string, key: string, patch: Record<string, unknown>): Row | null;
  },
  conditionId: string, parentId: string | null, spec: RuleCondition,
  ordinal: number, variables: Map<string, string>,
): string | null {
  const node = t.insert('condition_nodes', {
    condition_id: conditionId, parent_id: parentId, ordinal,
    node_type: spec.node,
    variable_id: spec.node === 'compare' ? variables.get(spec.variable ?? '') ?? null : null,
    operator: spec.node === 'compare' ? spec.operator ?? 'eq' : null,
    value_json: spec.value ?? null, negate: false,
    fail_message: null, note: spec.dimension ?? null,
  });
  if (!node) return null;
  (spec.terms ?? []).forEach((child, i) => writeNode(t, conditionId, String(node.id), child, i, variables));
  return String(node.id);
}
