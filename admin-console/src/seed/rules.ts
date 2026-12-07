/* The four gates, as rows.

   `13-system-design.md` Part 3 settles all four, and the design holds them in
   the same `conditions` table that field visibility and the Needs List use —
   which is the whole argument for the area: **one condition language, one place
   to test it, one set of words to learn.**

   The clauses are written out here rather than parsed from the design's
   expression strings. The strings are a summary; a clause needs a variable, an
   operator and a typed value before anything can evaluate it, and writing them
   down is what turns "appraisal.status >= 'Paid'" from a sentence into a rule
   that can be changed without a release. */

import type { Db } from '../db/kernel.ts';
import type { Refusal, Row } from '../db/types.ts';

type Collect = (r: { ok: boolean; refusals?: Refusal[] }) => void;

export interface RuleIds {
  condition: Map<string, string>;
  variable: Map<string, string>;
  role: Map<string, string>;
  stage: Map<string, string>;
  field: Map<string, string>;
  policy: Map<string, string>;
}

/* ── Variables ─────────────────────────────────────────────────────────────—
   Two of these are ladders. "appraisal.status >= 'Paid'" only means anything
   if the statuses have an order, and `condition_variables.allowed_values` is
   where the design puts it. */

interface VarSpec {
  key: string; label: string; kind: string; dataType: string;
  values?: string[]; entity?: string; join?: string; filter?: string;
  sensitive?: boolean; note: string;
}

export const VARIABLES: VarSpec[] = [
  {
    key: 'appraisal_status', label: 'Appraisal status', kind: 'related_field', dataType: 'ladder',
    values: ['Requested', 'Invoice Sent', 'Paid', 'Received', 'Under Review', 'Approved'],
    note: '07-data-fields.md — the appraisal ladder, in order',
  },
  {
    key: 'track_record', label: 'Track record', kind: 'field', dataType: 'ladder',
    values: ['No Initial', 'Initial', 'Complete'],
    note: '07-data-fields.md — the track record ladder',
  },
  {
    key: 'escrow_contact_provided', label: 'Escrow contact provided', kind: 'field', dataType: 'boolean',
    note: '07-data-fields.md',
  },
  {
    key: 'transaction_type', label: 'Transaction type', kind: 'permutation', dataType: 'text',
    note: '00-what-we-are-building.md §3',
  },
  {
    key: 'guarantor_authorizations_outstanding', label: 'Guarantor authorizations not signed',
    kind: 'aggregate', dataType: 'number',
    entity: 'loan_parties', join: 'loan_id', filter: "role = 'guarantor' AND authorization_status <> 'Signed'",
    note: '01-the-process.md — every guarantor authorization signed and received',
  },
  {
    key: 'open_findings', label: 'Open findings', kind: 'aggregate', dataType: 'number',
    entity: 'findings', join: 'loan_id', filter: 'cleared_at IS NULL',
    note: '05-roles.md — nothing approves while a finding is open',
  },
  {
    key: 'no_fly_matches', label: 'No Fly matches', kind: 'aggregate', dataType: 'number',
    entity: 'no_fly_matches', join: 'loan_id', filter: null as unknown as string,
    sensitive: true, note: 'D-011 — checked as guarantor names are entered',
  },
  {
    key: 'no_fly_overrides', label: 'No Fly overrides', kind: 'aggregate', dataType: 'number',
    entity: 'no_fly_overrides', join: 'loan_id', filter: 'revoked_at IS NULL',
    sensitive: true, note: 'D-011 — an override is recorded, never implied',
  },
  {
    key: 'investor_approved', label: 'Investor approved', kind: 'context', dataType: 'boolean',
    note: '02-the-flowchart.md — the investor has approved',
  },
  {
    key: 'stage_key', label: 'Stage', kind: 'context', dataType: 'text',
    note: 'The stage the loan is at',
  },
];

/* ── The gates ─────────────────────────────────────────────────────────────── */

export interface Clause {
  node: 'all' | 'any' | 'compare';
  variable?: string; operator?: string; value?: unknown;
  /** The sentence a refusal uses, per audience. */
  staff?: string; borrower?: string; guidance?: string;
  terms?: Clause[];
}

export interface GateSpec {
  key: string; label: string; guardedKind: string; guardedRef: string;
  refusalCode: number; overridePolicy?: string;
  staff: string; borrower?: string;
  root: Clause;
  note: string;
}

export const GATES: GateSpec[] = [
  {
    key: 'processing_gate', label: 'The Processing gate',
    guardedKind: 'transition', guardedRef: 'processing',
    refusalCode: 409, overridePolicy: 'management_gate_override',
    staff: 'The loan cannot move to Processing yet.',
    borrower: 'We are still gathering a few things before underwriting starts.',
    note: '13-system-design.md Part 3 — the four-condition gate. 409 names what is unmet',
    root: {
      node: 'all',
      terms: [
        {
          node: 'compare', variable: 'appraisal_status', operator: 'gte', value: 'Paid',
          staff: 'The appraisal is not paid',
          borrower: 'The appraisal invoice is still outstanding',
        },
        {
          node: 'any',
          staff: 'No escrow contact has been provided — purchase only',
          guidance: 'Add the escrow contact on the Contacts tab, or record the loan as a refinance.',
          terms: [
            { node: 'compare', variable: 'transaction_type', operator: 'ne', value: 'Purchase', staff: 'It is not a purchase' },
            { node: 'compare', variable: 'escrow_contact_provided', operator: 'is_true', staff: 'An escrow contact is on file' },
          ],
        },
        {
          node: 'compare', variable: 'guarantor_authorizations_outstanding', operator: 'eq', value: 0,
          staff: 'Not every guarantor authorization is signed and received',
          borrower: 'We are still waiting on a signed authorization form',
          guidance: 'Chase the outstanding authorization from the Needs List.',
        },
        {
          node: 'compare', variable: 'track_record', operator: 'gte', value: 'Initial',
          staff: 'Track record has not reached Initial',
        },
      ],
    },
  },
  {
    key: 'no_open_findings', label: 'No open findings',
    guardedKind: 'action', guardedRef: 'approve_review',
    refusalCode: 409,
    staff: 'A finding is still open.',
    note: '05-roles.md — nothing approves while a finding is open',
    root: {
      node: 'all',
      terms: [{
        node: 'compare', variable: 'open_findings', operator: 'eq', value: 0,
        staff: 'A finding is still open',
        guidance: 'Clear it, or raise it with the reviewer who wrote it.',
      }],
    },
  },
  {
    key: 'no_fly_clear', label: 'No Fly clear',
    guardedKind: 'action', guardedRef: 'generate_loi',
    refusalCode: 409, overridePolicy: 'no_fly_override',
    staff: 'A No Fly match is recorded and no override exists.',
    note: 'D-011 — the LOI is not issued while a name is matched',
    root: {
      node: 'any',
      terms: [
        { node: 'compare', variable: 'no_fly_matches', operator: 'eq', value: 0, staff: 'No name matched' },
        { node: 'compare', variable: 'no_fly_overrides', operator: 'gt', value: 0, staff: 'Management has cleared the match' },
      ],
    },
  },
  {
    key: 'investor_approved', label: 'Investor approved',
    guardedKind: 'action', guardedRef: 'generate_loan_docs',
    refusalCode: 409,
    staff: 'The loan is not investor-approved yet.',
    note: '02-the-flowchart.md — loan documents follow investor approval',
    root: {
      node: 'any',
      terms: [
        { node: 'compare', variable: 'stage_key', operator: 'eq', value: 'closing', staff: 'The loan is already in Closing' },
        { node: 'compare', variable: 'investor_approved', operator: 'is_true', staff: 'The investor has approved' },
      ],
    },
  },
];

/* ── Override policies ─────────────────────────────────────────────────────── */

const POLICIES = [
  {
    key: 'management_gate_override', label: 'Management may pass a gate',
    roles: ['management', 'admin'], minLength: 12, scope: 'single_attempt',
    reasons: ['The missing item arrived by email', 'Agreed with the capital partner'],
    note: '05-roles.md — an override is recorded with a reason, always',
  },
  {
    key: 'no_fly_override', label: 'Management may clear a No Fly match',
    roles: ['management', 'admin'], minLength: 20, scope: 'loan_and_gate',
    reasons: ['Different person, DOB verified', 'Matched entity is not the borrower'],
    retain: true,
    note: 'D-011 — the record that management once cleared this name survives the guarantor being removed',
  },
];

/* ── Rule sets ─────────────────────────────────────────────────────────────── */

const RULE_SETS = [
  {
    key: 'needs_list', label: 'Needs List', domain: 'needs_list',
    resolution: 'ordered_last_wins', stop: false, fallback: { items: [] },
    on: ['permutation_change', 'party_added', 'stage_change'], max: 200,
    note: 'D-041 — a later remove beats an earlier add',
  },
  {
    key: 'field_access', label: 'Field access', domain: 'field_access',
    resolution: 'most_restrictive_wins', stop: false, fallback: 'hidden',
    on: ['stage_change', 'on_write'], max: 2000,
    note: '05-roles.md gap F4 — an unmapped field is hidden, not visible',
  },
  {
    key: 'document_routing', label: 'Document routing', domain: 'document_routing',
    resolution: 'first_match_wins', stop: true, fallback: { layer: 'internal' },
    on: ['on_write'], max: 200,
    note: '01-the-process.md — the three review layers',
  },
  {
    key: 'email_triggers', label: 'Email triggers', domain: 'email_trigger',
    resolution: 'union', stop: false, fallback: { send: false },
    on: ['stage_change', 'scheduled'], max: 200,
    note: '06-communications.md — nothing here is an SLA',
  },
];

/* ── Seeding ───────────────────────────────────────────────────────────────── */

export function seedRuleLanguage(db: Db, v: string, ids: RuleIds, collect: Collect, actor: string): void {
  collect(db.as(actor).tx('seed · condition variables', t => {
    for (const spec of VARIABLES) {
      if (ids.variable.has(spec.key)) continue;
      const fieldId = ids.field.get(spec.key) ?? null;
      /* The CHECK is explicit: a field variable needs a field. One that names
         no field in this version is a context variable, not a broken one. */
      const kind = (spec.kind === 'field' || spec.kind === 'related_field') && !fieldId
        ? 'context' : spec.kind;
      const row = t.insert('condition_variables', {
        key: spec.key, label: spec.label, kind, data_type: spec.dataType,
        field_definition_id: fieldId,
        source_entity: kind === 'aggregate' ? spec.entity ?? null : null,
        source_join: kind === 'aggregate' ? spec.join ?? null : null,
        source_filter: kind === 'aggregate' ? spec.filter ?? null : null,
        allowed_values: spec.values ?? null,
        row_cap: 1000, is_sensitive: spec.sensitive === true, active: true,
        source_note: spec.note,
      });
      if (row) ids.variable.set(spec.key, String(row.id));
    }
  }));

  collect(db.as(actor).tx('seed · override policies', t => {
    for (const p of POLICIES) {
      const roleIds = p.roles.map(r => ids.role.get(r)).filter((x): x is string => Boolean(x));
      if (!roleIds.length) continue;
      const row = t.insert('override_policies', {
        key: p.key, label: p.label, allowed_role_ids: roleIds,
        reason_required: true, reason_min_length: p.minLength,
        reason_options: p.reasons, requires_second_approver: false,
        second_approver_role_id: null, notify_role_ids: roleIds,
        scope: p.scope, expires_after_hours: null,
        retain_after_subject_removed: p.retain === true,
        audit_action: `override.${p.key}`, active: true,
      });
      if (row) ids.policy.set(p.key, String(row.id));
    }
  }));

  collect(db.as(actor).tx('seed · rule sets', t => {
    for (const r of RULE_SETS) {
      t.insert('rule_sets', {
        workflow_version_id: v, key: r.key, label: r.label, domain: r.domain,
        resolution: r.resolution, stop_on_first_match: r.stop,
        default_outcome: r.fallback, reevaluate_on: r.on, max_rules: r.max,
        active: true, source_note: r.note,
      });
    }
  }));

  /* The gates. Each condition, its tree, its messages, and the gate row. */
  for (const gate of GATES) {
    collect(db.as(actor).tx(`seed · the ${gate.label}`, t => {
      const condition = t.insert('conditions', {
        workflow_version_id: v, key: `${gate.key}_condition`,
        label: gate.label, purpose: 'gate', severity: 'block',
        is_system: true, validation_state: 'valid',
        validated_at: new Date().toISOString(), max_nodes: 64,
        is_assumption: false, active: true,
        default_message: gate.staff,
        source_note: gate.note, created_by: actor,
      });
      if (!condition) return;
      ids.condition.set(gate.key, String(condition.id));

      const rootId = writeClause(t, String(condition.id), null, gate.root, 0, ids.variable);
      if (rootId) t.update('conditions', String(condition.id), { root_node_id: rootId });

      /* The condition's own message, per audience. "Findings never go to the
         client" — so a gate that names one has no borrower wording at all. */
      t.insert('condition_messages', {
        condition_id: condition.id, condition_node_id: null,
        audience: 'staff', message: gate.staff, guidance: null, is_assumption: false,
      });
      if (gate.borrower) {
        t.insert('condition_messages', {
          condition_id: condition.id, condition_node_id: null,
          audience: 'borrower', message: gate.borrower, guidance: null,
          is_assumption: true,
        });
      }

      /* The transition INTO the stage the gate guards — found by the stage
         the target status belongs to, not by a substring of the key. Matching
         on `key.includes('processing')` put the Processing gate on
         `pre_processing.loi_signed__pre_processing`, so a loan was refused one
         move too early and the refusal named four conditions nobody had
         reached yet. */
      const guardedStage = db.rows('stages', { workflow_version_id: v })
        .find(x => String(x.key) === gate.guardedRef);
      const transitionId = gate.guardedKind === 'transition' && guardedStage
        ? db.rows('status_transitions', { workflow_version_id: v }).find(x => {
          const to = db.rows('statuses', { id: x.to_status_id })[0];
          return to && String(to.stage_id) === String(guardedStage.id)
            && String(x.from_status_id) !== ''
            && db.rows('statuses', { id: x.from_status_id })[0]?.stage_id !== guardedStage.id;
        })?.id ?? null
        : null;

      t.insert('gate_definitions', {
        workflow_version_id: v, key: gate.key, label: gate.label,
        /* The CHECK is (guarded_kind = 'transition') = (transition_id IS NOT
           NULL), so a gate that cannot find its transition is an action gate. */
        guarded_kind: transitionId ? 'transition' : 'action',
        transition_id: transitionId, guarded_ref: gate.guardedRef,
        condition_id: condition.id, refusal_code: gate.refusalCode,
        override_policy_id: gate.overridePolicy ? ids.policy.get(gate.overridePolicy) ?? null : null,
        enforce_in_database: true, evaluate_on: ['write'], active: true,
        source_note: gate.note,
      });
    }));
  }
}

/** A clause tree becomes condition_nodes, with its messages beside it. */
function writeClause(
  t: {
    insert(table: string, row: Record<string, unknown>): Row | null;
    update(table: string, key: string, patch: Record<string, unknown>): Row | null;
  },
  conditionId: string, parentId: string | null, clause: Clause,
  ordinal: number, variables: Map<string, string>,
): string | null {
  const node = t.insert('condition_nodes', {
    condition_id: conditionId, parent_id: parentId, ordinal,
    node_type: clause.node,
    variable_id: clause.node === 'compare' ? variables.get(clause.variable ?? '') ?? null : null,
    operator: clause.node === 'compare' ? clause.operator ?? 'eq' : null,
    value_json: clause.value ?? null,
    negate: false,
    fail_message: clause.staff ?? null,
    note: null,
  });
  if (!node) return null;

  for (const [audience, message] of [['staff', clause.staff], ['borrower', clause.borrower]] as const) {
    if (!message) continue;
    t.insert('condition_messages', {
      condition_id: null, condition_node_id: node.id, audience, message,
      guidance: audience === 'staff' ? clause.guidance ?? null : null,
      is_assumption: audience === 'borrower',
    });
  }

  (clause.terms ?? []).forEach((child, i) => writeClause(t, conditionId, String(node.id), child, i, variables));
  return String(node.id);
}
