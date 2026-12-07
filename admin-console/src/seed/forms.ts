/* The forms, in the design's own vocabulary.

   `FIELDS_RAW` carries 169 fields with a shorthand type — email, phone,
   longtext, contact, user_ref — and the design's `field_definitions.data_type`
   carries thirteen. They are not the same list, and nothing in the schema
   refuses the difference: there is no CHECK on data_type at all. So the
   shorthand is mapped onto the design's own vocabulary here, and what the
   mapping loses is not dropped but moved:

     email and phone become text with a `regex` validation, which is what the
     design says should happen to `required_for text[]` — "becomes
     field_validations rows, so the rule can be conditional and can carry the
     wording of its own refusal";

     contact, user_ref and entity_ref become entity_ref with the table named in
     entity_ref_kind, because "which table the value points at" is a column the
     design provides and the shorthand does not. */

import type { Db } from '../db/kernel.ts';
import type { Refusal, Row } from '../db/types.ts';
import { FIELDS_RAW, GROUPS, type DField } from './design.ts';

type Collect = (r: { ok: boolean; refusals?: Refusal[] }) => void;

export interface FormIds {
  field: Map<string, string>;
  group: Map<string, string>;
  tab: Map<string, string>;
  stage: Map<string, string>;
  condition: Map<string, string>;
  variable: Map<string, string>;
  optionSet: Map<string, string>;
  computed: Map<string, string>;
}

/* ── The type map ──────────────────────────────────────────────────────────── */

interface Mapped {
  data_type: string;
  storage: 'column' | 'overlay' | 'computed';
  entity_ref_kind?: string;
  /** A validation the mapping owes, because the shorthand said more than
      data_type can. */
  validation?: { kind: string; params: Record<string, unknown>; message: string };
}

export const TYPE_MAP: Record<string, Mapped> = {
  number: { data_type: 'number', storage: 'column' },
  text: { data_type: 'text', storage: 'column' },
  longtext: { data_type: 'long_text', storage: 'column' },
  boolean: { data_type: 'boolean', storage: 'column' },
  money: { data_type: 'money', storage: 'column' },
  percent: { data_type: 'percent', storage: 'column' },
  date: { data_type: 'date', storage: 'column' },
  datetime: { data_type: 'datetime', storage: 'column' },
  enum: { data_type: 'enum', storage: 'column' },
  computed: { data_type: 'number', storage: 'computed' },
  repeater: { data_type: 'multi_enum', storage: 'overlay' },
  email: {
    data_type: 'text', storage: 'column',
    validation: {
      kind: 'regex', params: { pattern: '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$' },
      message: 'That is not an email address.',
    },
  },
  phone: {
    data_type: 'text', storage: 'column',
    validation: {
      kind: 'regex', params: { pattern: '^[-+().0-9\\s]{7,}$' },
      message: 'That is not a phone number.',
    },
  },
  contact: { data_type: 'entity_ref', storage: 'column', entity_ref_kind: 'parties' },
  user_ref: { data_type: 'entity_ref', storage: 'column', entity_ref_kind: 'users' },
  entity_ref: { data_type: 'entity_ref', storage: 'column', entity_ref_kind: 'parties' },
};

/* ── Conditions ────────────────────────────────────────────────────────────── */

/* Six expressions, shared between six groups and fourteen fields. They become
   rows in the SAME `conditions` table the four gates live in, which is the
   design's point: field visibility and Needs List rules point at one condition
   language, not at four. */
interface CondSpec {
  expr: string; key: string; label: string;
  variable: string; operator: string; value: unknown;
  /** The variable this reads, as condition_variables describes it. */
  variableKind: 'permutation' | 'field' | 'context';
  fieldKey?: string;
  dataType: string;
  message: string;
}

export const CONDITIONS: CondSpec[] = [
  {
    expr: "transaction_type in ('C/O','NCO')", key: 'is_refinance', label: 'The loan is a refinance',
    variable: 'transaction_type', variableKind: 'permutation', operator: 'in',
    value: ['C/O', 'NCO'], dataType: 'text',
    message: 'Shown on a refinance only.',
  },
  {
    expr: "transaction_type = 'Purchase'", key: 'is_purchase', label: 'The loan is a purchase',
    variable: 'transaction_type', variableKind: 'permutation', operator: 'eq',
    value: 'Purchase', dataType: 'text',
    message: 'Shown on a purchase only.',
  },
  {
    expr: 'broker_yn = true', key: 'via_broker', label: 'The loan came through a broker',
    variable: 'channel', variableKind: 'permutation', operator: 'eq',
    value: 'Broker', dataType: 'text',
    message: 'Shown when the loan came through a broker.',
  },
  {
    expr: 'property_state in attorney_states', key: 'attorney_state', label: 'The property is in an attorney state',
    variable: 'property_state', variableKind: 'field', fieldKey: 'property_state',
    operator: 'in', value: ATTORNEY_STATES(), dataType: 'text',
    message: 'Shown in the nineteen attorney states.',
  },
  {
    expr: "loi_delivery = 'pdf'", key: 'loi_by_hand', label: 'The LOI went out as a PDF',
    variable: 'loi_delivery', variableKind: 'field', fieldKey: 'loi_delivery',
    operator: 'eq', value: 'pdf', dataType: 'text',
    message: 'Shown when the LOI was sent by hand rather than through DocuSign.',
  },
  {
    expr: 'role_is_closing', key: 'role_is_closing', label: 'The viewer holds the Closing role',
    variable: 'acting_role', variableKind: 'context', operator: 'eq',
    value: 'closing', dataType: 'text',
    message: 'The Closing role sees loan documents immediately — D-027.',
  },
];

function ATTORNEY_STATES(): string[] {
  /* The design names all nineteen. Holding them as a value list rather than as
     a phrase is what makes the condition decidable instead of "not decidable
     from the permutations alone". */
  return ['AL', 'CT', 'DE', 'GA', 'FL', 'KY', 'LA', 'ME', 'MA', 'MD', 'MS', 'NH', 'NY', 'NC', 'ND', 'RI', 'SC', 'VT', 'WV'];
}

/* ── Computed fields ───────────────────────────────────────────────────────── */

interface ComputedSpec {
  key: string; formulaKind: string; resultType: string; provenance: string;
  parameters?: Record<string, unknown>;
  inputs?: { key: string; kind: string; field?: string; column?: string }[];
  nullBehaviour?: string;
}

export const COMPUTED: ComputedSpec[] = [
  {
    key: 'days_in_status', formulaKind: 'elapsed_days_since', resultType: 'days',
    provenance: 'Days since the loan last changed status. Nothing here is ever late — days in status is the only timing signal the process has.',
    inputs: [{ key: 'since', kind: 'loan_column', column: 'status_changed_at' }],
  },
  {
    key: 'initial_turn_time', formulaKind: 'date_difference', resultType: 'days',
    provenance: 'Business days from the loan being created to the LOI being issued.',
    inputs: [
      { key: 'from', kind: 'loan_column', column: 'created_at' },
      { key: 'to', kind: 'field', field: 'loi_issue_dt' },
    ],
  },
  {
    key: 'calc_submission_date', formulaKind: 'latest_of_dates', resultType: 'date',
    provenance: 'The later of the appraisal and budget delivery dates.',
    nullBehaviour: 'show_dash',
    inputs: [
      { key: 'a', kind: 'field', field: 'appr_expected_delivery' },
      { key: 'b', kind: 'field', field: 'budget_expected_delivery' },
    ],
  },
  {
    key: 'calc_funding_date', formulaKind: 'date_plus_business_days', resultType: 'date',
    provenance: 'Later of the appraisal and budget delivery dates, plus four business days.',
    parameters: { business_days: 4 },
    nullBehaviour: 'show_dash',
    inputs: [{ key: 'from', kind: 'computed_field', field: 'calc_submission_date' }],
  },
  {
    key: 'signed_loi_to_funding', formulaKind: 'date_difference', resultType: 'days',
    provenance: 'Days from the LOI being signed to the loan funding.',
    inputs: [
      { key: 'from', kind: 'field', field: 'loi_signed_date' },
      { key: 'to', kind: 'field', field: 'loi_funding_date' },
    ],
  },
  {
    key: 'docs_complete_pct', formulaKind: 'ratio_of_counts', resultType: 'percent',
    provenance: 'Approved items divided by items asked for on the Needs List.',
    inputs: [
      { key: 'numerator', kind: 'related_row_count', column: 'loan_requirements' },
      { key: 'denominator', kind: 'related_row_count', column: 'loan_requirements' },
    ],
  },
  {
    key: 'appraisal_outstanding', formulaKind: 'map_from_enum', resultType: 'text',
    provenance: 'Read from the Appraiser Need — what the appraiser is still waiting for.',
    inputs: [{ key: 'source', kind: 'field', field: 'appraiser_need' }],
  },
  {
    key: 'ba_outstanding', formulaKind: 'map_from_enum', resultType: 'text',
    provenance: 'Read from the Vendor Need — what the budget analyst is still waiting for.',
    inputs: [{ key: 'source', kind: 'field', field: 'budget_vendor_need' }],
  },
  {
    key: 'no_fly_result', formulaKind: 'count_of_related', resultType: 'text',
    provenance: 'Checked against the CHRE and Spreo Capital lists as guarantor names are entered.',
    nullBehaviour: 'show_dash',
    inputs: [{ key: 'matches', kind: 'related_row_count', column: 'no_fly_matches' }],
  },
];

/* ── Seeding ───────────────────────────────────────────────────────────────── */

export function seedFormDetail(db: Db, v: string, ids: FormIds, collect: Collect, actor: string): void {
  const optionSetFor = new Map<string, string>();      // JSON value list → option_set key
  const openSets = new Map<string, string>();         // field key → its open set

  /* 1 · Option sets. Twelve distinct lists across sixteen enum fields, so the
         three status fields that all read Need / Sent / Signed share one set
         rather than each carrying its own copy. */
  collect(db.as(actor).tx('seed · option sets', t => {
    const lists = new Map<string, string[]>();
    for (const f of FIELDS_RAW as DField[]) {
      const values = f[6]?.opts ?? (f[6] as { values?: string[] } | undefined)?.values;
      if (!values) continue;
      const json = JSON.stringify(values);
      if (!lists.has(json)) lists.set(json, [f[0]]);
      else lists.get(json)!.push(f[0]);
    }
    for (const [json, users] of lists) {
      const values = JSON.parse(json) as string[];
      const key = setKeyFor(values, users);
      const set = t.insert('option_sets', {
        workflow_version_id: v, key, name: titleOf(key),
        extensible: false, active: true, is_assumption: false,
        source_note: `07-data-fields.md — used by ${users.join(', ')}`,
      });
      if (!set) continue;
      ids.optionSet.set(key, String(set.id));
      optionSetFor.set(json, key);
      values.forEach((label, i) => {
        t.insert('option_values', {
          option_set_id: set.id, value: slug(label), label,
          client_label: null, ordinal: i + 1, is_default: i === 0,
          active: true, is_assumption: false, source_note: '07-data-fields.md',
        });
      });
    }
  }));

  /* 1b · Nine fields the design calls a choice without saying what the choices
          are — Property State, Recourse Type, Lien Position, Dutch / Non-Dutch.
          They get an EXTENSIBLE set with no values, which is what
          `option_sets.extensible` is for: the list is not written down yet, so
          the first value entered becomes one. Marked as an assumption, because
          an empty list that looks deliberate is worse than a gap. */
  collect(db.as(actor).tx('seed · option sets the design leaves open', t => {
    for (const f of FIELDS_RAW as DField[]) {
      const mapped = TYPE_MAP[f[5]];
      if (mapped?.data_type !== 'enum' && mapped?.data_type !== 'multi_enum') continue;
      const extra = f[6] as { values?: string[] } | undefined;
      if (extra?.values) continue;
      const key = `open_${f[0]}`;
      const set = t.insert('option_sets', {
        workflow_version_id: v, key, name: f[1],
        extensible: true, active: true, is_assumption: true,
        source_note: f[5] === 'repeater'
          ? `ASSUMED — ${f[1]} is a list that is entered rather than chosen; data_type has no repeater, so it is an extensible multi_enum`
          : `ASSUMED — 07-data-fields.md calls ${f[1]} a choice but does not say what the choices are`,
      });
      if (set) { ids.optionSet.set(key, String(set.id)); openSets.set(f[0], key); }
    }
  }));

  /* 2 · Conditions for the groups and fields that carry one. Into the same
         table the gates use. */
  collect(db.as(actor).tx('seed · field and group conditions', t => {
    for (const c of CONDITIONS) {
      let variableId = ids.variable.get(c.variable);
      if (!variableId) {
        const fieldId = c.fieldKey ? ids.field.get(c.fieldKey) : undefined;
        const variable = t.insert('condition_variables', {
          key: c.variable, label: titleOf(c.variable),
          /* kind 'field' requires a field_definition_id — the CHECK says so —
             so a variable whose field is missing is a context variable, not a
             broken field variable. */
          kind: c.variableKind === 'field' && !fieldId ? 'context' : c.variableKind,
          data_type: c.dataType,
          field_definition_id: fieldId ?? null,
          row_cap: 1000, is_sensitive: false, active: true,
          source_note: '07-data-fields.md',
        });
        if (!variable) continue;
        variableId = String(variable.id);
        ids.variable.set(c.variable, variableId);
      }

      const condition = t.insert('conditions', {
        workflow_version_id: v, key: c.key, label: c.label, purpose: 'display',
        severity: 'advisory', is_system: false, validation_state: 'valid',
        max_nodes: 64, is_assumption: false, active: true,
        default_message: c.message,
        source_note: `07-data-fields.md — "${c.expr}"`,
        created_by: actor,
      });
      if (!condition) continue;
      ids.condition.set(c.key, String(condition.id));
      ids.condition.set(c.expr, String(condition.id));

      const node = t.insert('condition_nodes', {
        condition_id: condition.id, parent_id: null, ordinal: 0,
        node_type: 'compare', variable_id: variableId,
        operator: c.operator, value_json: c.value, negate: false,
        fail_message: c.message, note: c.expr,
      });
      if (node) t.update('conditions', String(condition.id), { root_node_id: node.id });
    }
  }));

  /* 3 · Computed fields, each with the sentence it uses to explain itself.
         provenance_template is NOT NULL for a reason the design states outright:
         "a calculated value that cannot explain itself is not allowed on
         screen". */
  collect(db.as(actor).tx('seed · computed fields', t => {
    for (const c of COMPUTED) {
      const made = t.insert('computed_fields', {
        workflow_version_id: v, key: c.key, name: titleOf(c.key),
        formula_kind: c.formulaKind, result_type: c.resultType,
        unit: c.resultType === 'days' ? 'days' : null,
        format: c.resultType === 'percent' ? '0%' : null,
        parameters: c.parameters ?? {},
        provenance_template: c.provenance,
        null_behaviour: c.nullBehaviour ?? 'show_dash',
        rounding: c.resultType === 'percent' ? 0 : null,
        active: true, is_assumption: false,
        source_note: '07-data-fields.md',
      });
      if (made) ids.computed.set(c.key, String(made.id));
    }
  }));

  collect(db.as(actor).tx('seed · computed field inputs', t => {
    for (const c of COMPUTED) {
      const parent = ids.computed.get(c.key);
      if (!parent) continue;
      (c.inputs ?? []).forEach((input, i) => {
        t.insert('computed_field_inputs', {
          computed_field_id: parent, input_key: input.key, input_kind: input.kind,
          field_definition_id: input.kind === 'field' ? ids.field.get(input.field ?? '') ?? null : null,
          input_computed_field_id: input.kind === 'computed_field' ? ids.computed.get(input.field ?? '') ?? null : null,
          related_entity: input.kind.startsWith('related') ? input.column ?? null : null,
          related_column: input.kind === 'loan_column' ? input.column ?? null : null,
          ordinal: i + 1,
        });
      });
    }
  }));

  /* 4 · Point every field at what it needs, and say what it is in the design's
         own vocabulary rather than the shorthand's. */
  collect(db.as(actor).tx('seed · field types, options, conditions', t => {
    for (const f of FIELDS_RAW as DField[]) {
      const id = ids.field.get(f[0]);
      if (!id) continue;
      const extra = f[6] as { values?: string[]; help?: string; cond?: string; formula?: string; inert?: boolean } | undefined;
      const mapped = TYPE_MAP[f[5]] ?? { data_type: 'text', storage: 'column' as const };
      const values = extra?.values;
      const setKey = values ? optionSetFor.get(JSON.stringify(values)) : openSets.get(f[0]);

      t.update('field_definitions', id, {
        data_type: mapped.data_type,
        storage: mapped.storage,
        entity_ref_kind: mapped.entity_ref_kind ?? null,
        option_set_id: setKey ? ids.optionSet.get(setKey) ?? null : null,
        computed_field_id: mapped.storage === 'computed' ? ids.computed.get(f[0]) ?? null : null,
        condition_id: extra?.cond ? ids.condition.get(extra.cond) ?? null : null,
        help_text: extra?.help ?? null,
        /* The design names three values, and it is text rather than a number:
           all, primary, or non_primary. Disclosures Status is the one the
           record singles out — "Guarantor 1 only". */
        applies_to_ordinal: f[0] === 'disclosures_status' ? 'primary' : f[6]?.rep ? 'all' : null,
        sensitivity: /ssn|fico|credit|buy_rate|identity/i.test(f[0]) ? 'restricted' : 'none',
      });
    }
  }));

  /* 5 · The validations the type map owes, plus the ones the record states. */
  collect(db.as(actor).tx('seed · field validations', t => {
    for (const f of FIELDS_RAW as DField[]) {
      const id = ids.field.get(f[0]);
      const mapped = TYPE_MAP[f[5]];
      if (!id || !mapped?.validation) continue;
      t.insert('field_validations', {
        field_definition_id: id, kind: mapped.validation.kind,
        params: mapped.validation.params, condition_id: null,
        blocks_action: 'save', severity: 'block',
        message: mapped.validation.message, ordinal: 1, active: true,
        is_assumption: false,
        source_note: `Carried over from the shorthand type "${f[5]}", which data_type has no room for`,
      });
    }
    /* One the record states in its own words rather than as a type. */
    const ownership = ids.field.get('minimum_ownership');
    if (ownership) {
      t.insert('field_validations', {
        field_definition_id: ownership, kind: 'min', params: { value: 51 },
        blocks_action: 'loi_generation', severity: 'block',
        message: 'Combined guarantor ownership must reach 51%.',
        ordinal: 1, active: true, is_assumption: true,
        source_note: 'ASSUMED — the record names the 51% rule but not which action it blocks',
      });
    }
  }));

  /* 6 · Groups: the design's five render modes, and the condition rows the
         hidden_reason text was standing in for. */
  collect(db.as(actor).tx('seed · group render modes and conditions', t => {
    for (const g of GROUPS) {
      const id = ids.group.get(g.key);
      if (!id) continue;
      t.update('field_groups', id, {
        render_mode: RENDER_MODE[g.render] ?? 'inline',
        dialog_kind: g.render === 'popup' ? 'form' : null,
        repeat_kind: g.render === 'repeater' ? 'party' : 'none',
        condition_id: g.cond ? ids.condition.get(g.cond) ?? null : null,
        /* gate:'or' is D-027's shortcut — the condition can stand in for the
           stage, which is what lets the Closing role see loan documents before
           Investor Review. */
        hidden_reason: g.cond
          ? g.gate === 'or'
            ? 'Opens at Investor Review, or immediately for the Closing role'
            : `Opens when ${g.cond}`
          : null,
      });
    }
  }));

  /* 7 · A column set for Pulse, so column_sets is not an empty table with a
         story attached. */
  collect(db.as(actor).tx('seed · the Pulse queue columns', t => {
    const set = t.insert('column_sets', {
      workflow_version_id: v, key: 'pulse_queue', name: 'Pulse — the queue',
      surface: 'pulse_queue', report_key: null, is_default: true,
      exportable_to: null, active: true, is_assumption: false,
      source_note: '16-pulse.html reads reporting.pulse; these are its columns',
    });
    if (!set) return;
    const columns: [string, boolean, string][] = [
      ['loan_number', true, 'left'], ['sponsor_name', false, 'left'],
      ['property_address', false, 'left'], ['loan_amount', false, 'right'],
      ['loan_type', false, 'left'], ['capital_source', false, 'left'],
    ];
    let ordinal = 0;
    for (const [key, pinned, align] of columns) {
      const field = ids.field.get(key);
      if (!field) continue;
      t.insert('column_set_columns', {
        column_set_id: set.id, field_definition_id: field, computed_field_id: null,
        ordinal: ++ordinal, width: null, pinned, align,
        aggregate: 'none', sortable: true, filterable: true, active: true,
        is_assumption: false, source_note: '16-pulse.html',
      });
    }
    /* Days in Current Status is computed, and a column set can hold either —
       num_nonnulls(field_definition_id, computed_field_id) = 1 sees to it that
       it holds exactly one. */
    const days = ids.computed.get('days_in_status');
    if (days) {
      t.insert('column_set_columns', {
        column_set_id: set.id, field_definition_id: null, computed_field_id: days,
        ordinal: ++ordinal, width: 90, pinned: false, align: 'right',
        aggregate: 'none', sortable: true, filterable: false, active: true,
        is_assumption: false, source_note: 'The only timing signal the process has',
      });
    }
  }));
}

const RENDER_MODE: Record<string, string> = {
  inline: 'inline', popup: 'popup', repeater: 'accordion',
  grid: 'inline', list: 'table', read_only: 'read_only_card',
};

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

function titleOf(key: string): string {
  return key.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
}

/** A name a person would recognise, from the values or from who uses them. */
function setKeyFor(values: string[], users: string[]): string {
  const joined = values.join('|');
  if (joined === 'Need|Sent|Signed') return 'signature_status';
  if (joined === 'Not Ordered|Ordered|Received') return 'order_status';
  return slug(users[0]);
}

export type { Row };
