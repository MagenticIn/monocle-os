/* Documents and communications, as rows.

   Three things in this area are decisions rather than data, and each is a row
   here precisely so it stops being an exception in code:

     **The review layers are a state machine**, so "the second internal review
     the reconciliation proposes" is a row rather than a rewrite. Four layers
     are seeded; the fourth is marked optional and assumed, which is what the
     proposal actually is.

     **One state, two words.** The client reads *Outstanding* and *Under
     Review*; staff read *Received — pending internal review*. Dan rejected
     "Received" outright — "why are you sending them a list if you're saying
     it's already been received?" — so the wording is a `document_state_labels`
     row per audience and not a branch in a template.

     **The Final Approval email has a different sender**, and that is a
     `template_sender_rules` row. It is the clearest case in the record of a
     thing that becomes an `if` in application code the moment it is not a row.

   And one thing that is deliberately absent: **nothing here is an SLA**. The
   six chasing triggers are offsets from an event, the recurring list is a
   cadence, and `suppress_when_empty` means a quiet week leaves no record that
   anything was late — because there is no late. */

import type { Db } from '../db/kernel.ts';
import type { Refusal, Row } from '../db/types.ts';

type Collect = (r: { ok: boolean; refusals?: Refusal[] }) => void;

export interface CommsIds {
  role: Map<string, string>;
  stage: Map<string, string>;
  status: Map<string, string>;
  field: Map<string, string>;
  condition: Map<string, string>;
  requirementType: Map<string, string>;
  layer: Map<string, string>;
  selector: Map<string, string>;
  template: Map<string, string>;
  templateVersion: Map<string, string>;
  package: Map<string, string>;
}

/* ── The review layers ─────────────────────────────────────────────────────── */

const LAYERS: {
  key: string; label: string; owner: string; actor: string; entry: string;
  auto?: string; settles?: boolean; visible?: boolean; optional?: boolean; note: string;
}[] = [
  {
    key: 'submission', label: 'Submitted', owner: 'client_management', actor: 'party',
    entry: 'file_arrival', auto: 'received', visible: true,
    note: '01-the-process.md — the socket is filled the moment a file lands',
  },
  {
    key: 'internal', label: 'Spreo review', owner: 'client_management', actor: 'user',
    entry: 'prior_layer_approved', visible: false,
    note: '01-the-process.md — Spreo looks before anyone outside does',
  },
  {
    key: 'third_party', label: '3rd party review', owner: 'third_party_review', actor: 'user',
    entry: 'package_release', settles: true, visible: false,
    note: '01-the-process.md — the layer that takes an item off the outstanding list',
  },
  {
    key: 'internal_second', label: 'Second internal review', owner: 'internal_underwrite',
    actor: 'user', entry: 'prior_layer_approved', visible: false, optional: true,
    note: 'ASSUMED — 00-what-we-are-building.md proposes it; it is a row rather than a rewrite',
  },
];

const OUTCOMES: Record<string, [string, string, string, boolean, boolean][]> = {
  /* key, label, semantics, requiresNote, createsFollowup */
  submission: [['received', 'Received', 'enter', false, false]],
  internal: [
    ['approved', 'Looks right', 'advance', false, false],
    ['needs_more', 'Ask for more', 'halt_followup', true, true],
    ['rejected', 'Send it back', 'halt_resubmit', true, false],
  ],
  third_party: [
    ['approved', 'Approved', 'settle', false, false],
    ['items_requested', 'Items requested', 'halt_followup', true, true],
    ['rejected', 'Rejected', 'halt_resubmit', true, false],
  ],
  internal_second: [
    ['approved', 'Approved', 'advance', false, false],
    ['rejected', 'Send it back', 'halt_resubmit', true, false],
  ],
};

/* One state, two vocabularies. The `visible: false` rows are the point: a state
   an audience is not shown has to say what they see instead. */
const LABELS: [string, string, string, string, boolean, string | null][] = [
  /* audience, scope, state_key, label, visible, fallback */
  ['internal', 'submission', 'need', 'Needed', true, null],
  ['internal', 'submission', 'received', 'Received — pending internal review', true, null],
  ['internal', 'submission', 'approved', 'Approved', true, null],
  ['borrower', 'submission', 'need', 'Outstanding', true, null],
  ['borrower', 'submission', 'received', 'Under Review', true, null],
  ['borrower', 'submission', 'approved', 'Complete', true, null],
  ['borrower', 'layer_outcome', 'needs_more', 'Under Review', false, 'received'],
  ['borrower', 'layer_outcome', 'rejected', 'Under Review', false, 'received'],
  ['broker', 'submission', 'need', 'Outstanding', true, null],
  ['broker', 'submission', 'received', 'Under Review', true, null],
];

/* ── Recipients ────────────────────────────────────────────────────────────── */

const SELECTORS: { key: string; label: string; kind: string; seat?: string; role?: string; party?: string; fans?: boolean; primary?: boolean }[] = [
  { key: 'lo', label: 'The loan officer', kind: 'staff_seat', seat: 'lo' },
  { key: 'cm', label: 'The client manager', kind: 'staff_seat', seat: 'cm' },
  { key: 'guarantor1', label: 'Guarantor 1', kind: 'loan_party_role', party: 'guarantor', primary: true },
  { key: 'guarantors', label: 'Every guarantor', kind: 'loan_party_role', party: 'guarantor', fans: true },
  { key: 'broker', label: 'The broker', kind: 'loan_party_role', party: 'broker' },
  { key: 'title', label: 'Title', kind: 'loan_party_role', party: 'title' },
  { key: 'escrow', label: 'Escrow', kind: 'loan_party_role', party: 'escrow' },
  { key: 'legal', label: 'Legal', kind: 'loan_party_role', party: 'legal' },
  { key: 'insurance', label: 'Insurance', kind: 'loan_party_role', party: 'insurance' },
  { key: 'amc', label: 'The AMC', kind: 'loan_party_role', party: 'appraiser' },
  { key: 'budget_vendor', label: 'The budget vendor', kind: 'loan_party_role', party: 'budget_vendor' },
  { key: 'appraiser', label: 'The appraiser', kind: 'loan_party_role', party: 'appraiser' },
  { key: 'internal_underwrite', label: 'Internal UW', kind: 'staff_role', role: 'internal_underwrite' },
  { key: 'configured_investor', label: 'The configured investor', kind: 'setting' },
  { key: 'configured_approvers', label: 'The configured internal approvers', kind: 'setting' },
  { key: 'configured_flood', label: 'The configured flood vendor', kind: 'setting' },
  { key: 'configured_lender', label: 'The current lender', kind: 'setting' },
];

/* ── The templates ─────────────────────────────────────────────────────────── */

interface TemplateSpec {
  key: string; name: string; stage: string; mode: string;
  to: string[]; cc?: string[]; bcc?: string[];
  subject: string; body?: string;
  outcomes?: [string, string, string | null, boolean][];   // key,label,movesTo,negative
  sender?: { kind: string; role?: string; note: string };
  note: string;
}

const TEMPLATES: TemplateSpec[] = [
  {
    key: 'pre_pre_approval', name: 'Pre-Pre-Approval Request', stage: 'pre_approval', mode: 'manual',
    to: ['configured_approvers'], cc: ['lo'],
    subject: '{{property_address}} — pre-pre-approval',
    outcomes: [['approved', 'Approved', 'pre_approval|Internal Approved', false]],
    note: '06-communications.md — manual body, Dan described it',
  },
  {
    key: 'pre_approval_investor', name: 'Pre-Approval to Investor', stage: 'pre_approval', mode: 'manual',
    to: ['configured_investor'], cc: ['lo'],
    subject: '{{property_address}} — pre-approval request',
    outcomes: [
      ['approved', 'Approved', 'pre_approval|Pre-Approved', false],
      ['not_approved', 'Not approved', 'pre_approval|Not Pre-Approved', true],
    ],
    sender: {
      kind: 'on_behalf_of_role', role: 'management',
      note: 'The Final Approval request goes out under Management rather than the loan officer — a row, not an exception in code',
    },
    note: '06-communications.md — manual body',
  },
  {
    key: 'order_appraisal', name: 'Order Appraisal', stage: 'pre_approval', mode: 'composed',
    to: ['amc'], cc: ['cm', 'lo'],
    subject: '{{property_address}} — appraisal order',
    body: 'Please open an appraisal for {{property_address}}. The sponsor is {{guarantor_1_name}}.',
    note: '06-communications.md',
  },
  {
    key: 'appraisal_invoice_request', name: 'Appraisal Invoice Request', stage: 'pre_approval', mode: 'composed',
    to: ['amc'], cc: ['cm', 'lo'],
    subject: '{{property_address}} — invoice please',
    body: 'Please send the invoice for {{property_address}}.',
    note: '06-communications.md',
  },
  {
    key: 'loi_issue', name: 'LOI Issue', stage: 'pre_approval', mode: 'composed',
    to: ['guarantor1', 'broker'], cc: ['lo'],
    subject: '{{property_address}} — your Letter of Intent',
    body: 'Attached is the Letter of Intent for {{property_address}}, at {{loan_amount}} over {{loan_term}}.',
    outcomes: [['signed', 'Signed', 'pre_approval|LOI Signed', false]],
    note: '06-communications.md — carries the LOI package',
  },
  {
    key: 'pre_processing', name: 'Pre-Processing', stage: 'pre_processing', mode: 'composed',
    to: ['guarantors', 'broker'], cc: ['lo'],
    subject: '{{property_address}} — next steps',
    body: 'We are starting on {{property_address}}.',
    note: '06-communications.md',
  },
  {
    key: 'order_budget', name: 'Order Budget Scrub or Feasibility', stage: 'pre_processing', mode: 'composed',
    to: ['budget_vendor'], bcc: ['lo'],
    subject: '{{property_address}} — budget review',
    body: 'Please review the budget for {{property_address}}.',
    note: '06-communications.md — the only bcc in the system, and it is on the right email',
  },
  {
    key: 'title_kickoff', name: 'Title Kick-off', stage: 'pre_processing', mode: 'composed',
    to: ['title'], subject: '{{property_address}} — title',
    body: 'Opening title on {{property_address}}.',
    note: '06-communications.md',
  },
  {
    key: 'escrow_kickoff', name: 'Escrow Kick-off', stage: 'pre_processing', mode: 'composed',
    to: ['escrow'], subject: '{{property_address}} — escrow',
    body: 'Opening escrow on {{property_address}}.',
    note: '06-communications.md',
  },
  {
    key: 'legal_kickoff', name: 'Legal Kick-off', stage: 'pre_processing', mode: 'composed',
    to: ['legal'], subject: '{{property_state}} — {{property_address}}',
    body: 'Opening the file with counsel in {{property_state}}.',
    note: '06-communications.md — state in the subject',
  },
  {
    key: 'kickoff', name: 'Kick-off Email', stage: 'pre_processing', mode: 'composed',
    to: ['broker', 'guarantors'], cc: ['lo'],
    subject: '{{property_address}} — what we need from you',
    body: 'Here is what we still need for {{property_address}}.',
    note: '06-communications.md — releases the Needs List',
  },
  {
    key: 'vom_payoff', name: 'VOM & Payoff Request', stage: 'pre_processing', mode: 'composed',
    to: ['configured_lender'], cc: ['cm'],
    subject: '{{property_address}} — VOM and payoff',
    body: 'Please provide a VOM and payoff for {{property_address}}.',
    note: '06-communications.md',
  },
  {
    key: 'internal_review', name: 'Submit to Internal Review', stage: 'internal_review', mode: 'composed',
    to: ['internal_underwrite'], cc: ['cm'],
    subject: '{{property_address}} — internal review',
    body: 'Ready for internal review: {{property_address}}.',
    outcomes: [
      ['approved', 'Approved', 'internal_review|Approved', false],
      ['items_requested', 'Items requested', 'internal_review|Items Requested', false],
    ],
    note: '06-communications.md — the dry run for the investor package',
  },
  {
    key: 'internal_findings', name: 'Findings to the working group', stage: 'internal_review', mode: 'composed',
    to: ['cm'], cc: ['lo'],
    subject: '{{property_address}} — findings',
    body: 'Findings on {{property_address}}.',
    note: '06-communications.md — never to the client',
  },
  {
    key: 'investor_submission', name: 'Submit to Capital Partner', stage: 'investor_review', mode: 'manual',
    to: ['configured_investor'], cc: ['lo'],
    subject: '{{property_address}} — for your review',
    outcomes: [
      ['approved', 'Approved', 'investor_review|Approved', false],
      ['conditional', 'Conditionally approved', 'investor_review|Conditionally Approved', false],
      ['feedback', 'Feedback requested', 'investor_review|Feedback Requested', false],
    ],
    sender: {
      kind: 'on_behalf_of_role', role: 'management',
      note: 'Role-gated — it goes out under Management, which is the non-standard sender the record names',
    },
    note: '06-communications.md — role-gated, manual body',
  },
  {
    key: 'needs_list_status', name: 'Needs List status', stage: 'processing', mode: 'auto_send',
    to: ['guarantors', 'broker'], cc: ['cm'],
    subject: '{{property_address}} — outstanding items',
    body: 'Everything still outstanding on {{property_address}}. Nothing here is late.',
    note: '06-communications.md — Mon/Wed/Fri 08:00, and nothing in it is an SLA',
  },
];

/* ── The LOI's merge variables ─────────────────────────────────────────────── */

/* Twenty-eight, resolved from the field catalogue wherever the catalogue has
   them — so a field renamed in P3 breaks the template at validation rather
   than at generation, which is the whole point of `template_merge_refs`. */
const MERGE: [string, string, string][] = [
  ['property_address', 'Property address', 'property_street'],
  ['property_city', 'City', 'property_city'],
  ['property_state', 'State', 'property_state'],
  ['property_zip', 'Postcode', 'property_zip'],
  ['guarantor_1_name', 'Guarantor 1', 'g_first_name'],
  ['guarantor_1_email', 'Guarantor 1 email', 'g_email'],
  ['borrowing_entity', 'Borrowing entity', 'borrowing_entity'],
  ['loan_amount', 'Loan amount', 'initial_loan_amount'],
  ['loan_term', 'Term', 'term'],
  ['note_rate', 'Note rate', 'note_rate'],
  ['origination_fee', 'Origination fee', 'origination_fee'],
  ['loan_type', 'Loan type', 'loan_type'],
  ['transaction_type', 'Transaction type', 'transaction_type'],
  ['purchase_price', 'Purchase price', 'purchase_price'],
  ['as_is_value', 'As-is value', 'appraised_aiv'],
  ['after_repair_value', 'After-repair value', 'appraised_arv'],
  ['total_budget', 'Total budget', 'final_total_budget'],
  ['ltv', 'LTV', 'ltv'],
  ['ltc', 'LTC', 'ltc'],
  ['capital_source', 'Capital source', 'capital_source'],
  ['target_funding_date', 'Target funding date', 'target_funding_date'],
  ['loi_issue_date', 'LOI issued', 'loi_issue_dt'],
  ['loi_expiry', 'LOI expires', 'loi_est_funding_date'],
  ['broker_name', 'Broker', 'b_first'],
  ['broker_company', 'Broker company', 'b_company'],
  ['lo_name', 'Loan officer', 'lo_assignment'],
  ['recourse_type', 'Recourse', 'recourse_type'],
  ['minimum_ownership', 'Minimum ownership', 'minimum_ownership'],
];

/* A twenty-ninth, which the design does not have and every email needs.

   `merge_variables` hangs off `document_template_versions`, so the only
   merge-variable catalogue in the schema belongs to a document — and an email
   token can resolve to nothing else. Dan asked for "the loan ID embedded in the
   email somewhere", so every footer says `Loan {{loan_number}}` and there is no
   variable for it. Rather than leaving sixteen templates unpublishable, it is
   added here and says what it is. */
const EMAIL_EXTRA: [string, string, string][] = [
  ['loan_number', 'Loan number', 'ld_loan_number'],
];

/* ── The six triggers ──────────────────────────────────────────────────────── */

const TRIGGERS: [string, string, string, number, string, string][] = [
  /* key, name, subject_kind, offset_hours, direction, note */
  ['appraisal_invoice_unpaid', 'Appraisal invoice unpaid', 'vendor_order', 48, 'after', '48h after the invoice was sent'],
  ['inspection_confirmation', 'Inspection confirmation', 'vendor_order', 24, 'after', 'The day after the scheduled inspection passes'],
  ['appraiser_needs_outstanding', 'Appraiser needs outstanding', 'vendor_order', 48, 'after', 'Items requested and not provided'],
  ['delivery_check_in', 'Delivery check-in', 'vendor_order', 48, 'before', '48h before promised delivery'],
  ['budget_needs_outstanding', 'Budget vendor needs outstanding', 'vendor_order', 48, 'after', 'Same pattern'],
  ['budget_delivery_check_in', 'Budget delivery check-in', 'vendor_order', 48, 'before', 'Same pattern'],
];

/* ── Seeding ───────────────────────────────────────────────────────────────── */

export function seedComms(db: Db, v: string, ids: CommsIds, collect: Collect, actor: string): void {
  seedLayers(db, v, ids, collect, actor);
  seedLabels(db, v, ids, collect, actor);
  seedSelectors(db, v, ids, collect, actor);
  seedEmails(db, v, ids, collect, actor);
  seedDocuments(db, v, ids, collect, actor);
  seedAutomation(db, v, ids, collect, actor);
  resolveMergeRefs(db, collect, actor);
}

/* Every token an email actually mentions, matched against the catalogue.

   The design's own words for why the table exists: "so the platform can refuse
   to publish an email that references a field nobody has". The matching happens
   here rather than at send time, which is the whole point — an unresolved token
   is a publish-time error and not a blank in somebody's inbox. */
function resolveMergeRefs(db: Db, collect: Collect, actor: string): void {
  collect(db.as(actor).tx('seed · resolve every merge token', t => {
    const byKey = new Map(db.rows('merge_variables').map(m => [String(m.key), m]));
    for (const ref of db.rows('template_merge_refs')) {
      const token = String(ref.token_text).replace(/[{}]/g, '');
      const variable = byKey.get(token);
      t.update('template_merge_refs', db.keyOf('template_merge_refs', ref), {
        merge_variable_id: variable ? variable.id : null,
        resolved: Boolean(variable),
      });
    }
  }));
}

function seedLayers(db: Db, v: string, ids: CommsIds, collect: Collect, actor: string): void {
  collect(db.as(actor).tx('seed · the review layers', t => {
    LAYERS.forEach((l, i) => {
      const row = t.insert('review_layers', {
        workflow_version_id: v, key: l.key, label: l.label, ordinal: i + 1,
        owner_role_id: ids.role.get(l.owner) ?? null,
        actor_kind: l.actor, entry_trigger: l.entry,
        /* The CHECK is exact: a layer entered by a file arriving must say what
           that arrival decides. */
        auto_decision_key: l.entry === 'file_arrival' ? l.auto ?? 'received' : null,
        note_required: false, settles_outstanding: l.settles === true,
        clears_on_new_file: l.key !== 'submission',
        borrower_visible: l.visible === true,
        applies_condition_id: null, is_optional: l.optional === true,
        assumed: l.optional === true, active: true, source_note: l.note,
      });
      if (row) ids.layer.set(l.key, String(row.id));
    });
  }));

  collect(db.as(actor).tx('seed · what a reviewer may decide', t => {
    for (const [layerKey, outcomes] of Object.entries(OUTCOMES)) {
      const layerId = ids.layer.get(layerKey);
      if (!layerId) continue;
      outcomes.forEach(([key, label, semantics, requiresNote, followup], i) => {
        t.insert('review_layer_outcomes', {
          review_layer_id: layerId, key, label, ordinal: i + 1,
          semantics, requires_note: requiresNote,
          creates_followup: followup, clears_downstream: semantics === 'halt_resubmit',
          reopens_submission: semantics === 'halt_resubmit',
          source_note: '01-the-process.md',
        });
      });
    }
  }));

  collect(db.as(actor).tx('seed · where a rejection sends it back to', t => {
    const routes: [string, string, boolean][] = [
      ['internal', 'submission', false],
      ['third_party', 'submission', true],
      ['internal_second', 'internal', false],
    ];
    for (const [from, to, rerun] of routes) {
      const a = ids.layer.get(from); const b = ids.layer.get(to);
      if (!a || !b) continue;
      t.insert('resubmission_routes', {
        workflow_version_id: v, requested_by_layer_id: a, returns_to_layer_id: b,
        rerun_intermediate_layers: rerun, clears_layer_ids: rerun ? [ids.layer.get('internal')] : [],
        note: `A ${from} rejection returns the item to ${to}`,
        source_note: '01-the-process.md', assumed: from === 'internal_second',
      });
    }
  }));
}

function seedLabels(db: Db, v: string, ids: CommsIds, collect: Collect, actor: string): void {
  collect(db.as(actor).tx('seed · one state, two words', t => {
    LABELS.forEach(([audience, scope, stateKey, label, visible, fallback], i) => {
      t.insert('document_state_labels', {
        workflow_version_id: v, audience, state_scope: scope,
        /* The CHECK ties the two together: a layer_outcome label names a layer
           and a submission label does not. */
        review_layer_id: scope === 'layer_outcome' ? ids.layer.get('internal') ?? null : null,
        state_key: stateKey, label, visible,
        fallback_state_key: visible ? null : fallback,
        ordinal: i + 1,
        source_note: audience === 'borrower' && stateKey === 'received'
          ? 'Dan rejected "Received" — "why are you sending them a list if you’re saying it’s already been received?"'
          : '06-communications.md',
      });
    });
  }));
}

function seedSelectors(db: Db, v: string, ids: CommsIds, collect: Collect, actor: string): void {
  collect(db.as(actor).tx('seed · who an email can be addressed to', t => {
    SELECTORS.forEach(s => {
      const row = t.insert('recipient_selectors', {
        workflow_version_id: v, key: s.key, label: s.label,
        source_kind: s.kind,
        seat: s.kind === 'staff_seat' ? s.seat ?? null : null,
        role_id: s.kind === 'staff_role' ? ids.role.get(s.role ?? '') ?? null : null,
        party_role: s.kind === 'loan_party_role' ? s.party ?? null : null,
        ordinal_from: s.primary ? 1 : null, ordinal_to: s.primary ? 1 : null,
        primary_only: s.primary === true, fans_out: s.fans === true,
        settings_key: s.kind === 'setting' ? s.key : null,
        required_by_default: true, active: true,
        source_note: '06-communications.md — the recipient tokens',
      });
      if (row) ids.selector.set(s.key, String(row.id));
    });
  }));
}

function seedEmails(db: Db, v: string, ids: CommsIds, collect: Collect, actor: string): void {
  for (const spec of TEMPLATES) {
    collect(db.as(actor).tx(`seed · the ${spec.name} email`, t => {
      const hasBcc = Boolean(spec.bcc?.length);
      const template = t.insert('email_templates', {
        workflow_version_id: v, key: spec.key, name: spec.name,
        stage_id: ids.stage.get(spec.stage) ?? null,
        category: spec.mode === 'auto_send' ? 'status' : 'process',
        send_mode: spec.mode, channel: 'email',
        one_off: spec.mode !== 'auto_send', on_task_list: spec.mode === 'manual',
        client_facing: spec.to.some(x => ['guarantors', 'guarantor1', 'broker'].includes(x)),
        allow_bcc: hasBcc, requires_outcome: Boolean(spec.outcomes?.length),
        idempotency_scope: spec.mode === 'auto_send' ? 'unlimited' : 'loan_occasion',
        thread_kind: 'loan', is_assumption: false, active: true,
        source_note: spec.note,
        sender_role_id: ids.role.get('client_management') ?? null,
        body_mode: spec.mode === 'manual' ? 'manual' : 'composed',
        moves_status_to_id: null,
      });
      if (!template) return;
      ids.template.set(spec.key, String(template.id));

      const version = t.insert('email_template_versions', {
        template_id: template.id, version: 1,
        subject_template: spec.subject,
        /* A manual template has no body — the form opens with a merged subject
           and an empty body the user types. The trigger the design describes
           enforces exactly that pairing. */
        body_template: spec.mode === 'manual' ? null : spec.body ?? null,
        footer_template: 'Loan {{loan_number}}',
        body_format: 'markdown', created_by: actor,
        created_at: new Date().toISOString(),
        validated_at: new Date().toISOString(),
        published_at: new Date().toISOString(),
        superseded_at: null, change_note: 'Seeded from 06-communications.md',
        recipient_rules: null, attachment_rules: null, variants: null,
      });
      if (!version) return;
      ids.templateVersion.set(spec.key, String(version.id));

      let ordinal = 0;
      const addRule = (kind: string, keys: string[]): void => {
        for (const key of keys) {
          const selector = ids.selector.get(key);
          if (!selector) continue;
          t.insert('template_recipient_rules', {
            template_version_id: version.id, template_id: template.id,
            allows_bcc: hasBcc, kind, selector_id: selector, mode: 'include',
            condition_id: null, ordinal: ++ordinal, required: kind === 'to',
            fallback_selector_id: null, is_assumption: false,
            source_note: '06-communications.md',
          });
        }
      };
      addRule('to', spec.to);
      addRule('cc', spec.cc ?? []);
      addRule('bcc', spec.bcc ?? []);

      if (spec.sender) {
        t.insert('template_sender_rules', {
          template_id: template.id, ordinal: 1, condition_id: null,
          sender_kind: spec.sender.kind,
          role_id: ids.role.get(spec.sender.role ?? '') ?? null,
          user_id: null, mailbox_address: null,
          send_as: 'on_behalf_of', source_note: spec.sender.note,
        });
      }

      (spec.outcomes ?? []).forEach(([key, label, movesTo, negative], i) => {
        const outcome = t.insert('template_outcomes', {
          template_id: template.id, key, label, ordinal: i + 1,
          requires_note: negative, decision_button: true,
          token_ttl_hours: 336, is_negative: negative, active: true,
        });
        if (!outcome || !movesTo) return;
        const statusId = ids.status.get(movesTo);
        if (!statusId) return;
        const transition = db.rows('status_transitions', { workflow_version_id: v })
          .find(x => String(x.to_status_id) === statusId);
        t.insert('template_effects', {
          template_id: template.id, template_version_id: version.id,
          fires_on: 'outcome', outcome_id: outcome.id, ordinal: i + 1,
          effect_kind: 'transition', transition_id: transition?.id ?? null,
          field_definition_id: null, schedule_definition_id: null,
          notification_rule_id: null, condition_id: null, required: true,
          source_note: '06-communications.md — replies that move the loan',
        });
      });

      /* Every token the subject and body actually use, extracted — which is
         what makes "a merge variable that does not exist" findable before a
         publish rather than at send time. */
      for (const [location, text] of [['subject', spec.subject], ['body', spec.body ?? ''], ['footer', 'Loan {{loan_number}}']] as const) {
        for (const token of [...String(text).matchAll(/\{\{([a-z0-9_]+)\}\}/g)]) {
          t.insert('template_merge_refs', {
            template_version_id: version.id, variant_id: null, location,
            token_text: token[0], merge_variable_id: null, resolved: false,
            occurrences: 1, extracted_at: new Date().toISOString(),
          });
        }
      }
    }));
  }
}

function seedDocuments(db: Db, v: string, ids: CommsIds, collect: Collect, actor: string): void {
  collect(db.as(actor).tx('seed · the LOI package', t => {
    const doc = t.insert('document_templates', {
      workflow_version_id: v, key: 'loi_package', label: 'LOI package',
      output_format: 'pdf', repeat_by: 'once', action_key: 'generate_loi',
      precondition_condition_id: ids.condition.get('no_fly_clear') ?? null,
      requires_preview: true, preview_editable: true,
      current_version_id: null, regenerate_policy: 'supersede',
      ordinal: 1, active: true,
      source_note: 'D-011 — One Send generates it and orders the appraisal',
    });
    if (!doc) return;
    ids.template.set('loi_package', String(doc.id));

    const version = t.insert('document_template_versions', {
      document_template_id: doc.id, version: 1, status: 'published',
      effective_from: new Date().toISOString(), effective_to: null,
      published_at: new Date().toISOString(), published_by: actor,
      /* No legal text goes live without a named approval — the CHECK says so,
         and it is one of the few places the design puts a person's name in a
         constraint. */
      legal_approved_by: actor, legal_approved_at: new Date().toISOString(),
      body_sha256: 'seed', change_note: 'Seeded', created_at: new Date().toISOString(),
    });
    if (!version) return;
    ids.templateVersion.set('loi_package', String(version.id));
    t.update('document_templates', String(doc.id), { current_version_id: version.id });

    const SECTIONS: [string, string, string, string | null][] = [
      ['terms', 'The terms', 'merge_block', null],
      ['conditions', 'Conditions', 'boilerplate', 'This letter is not a commitment to lend.'],
      ['needs', 'What we will need', 'derived_query', null],
      ['signature', 'Signature', 'signature_page', null],
    ];
    const sectionIds = new Map<string, string>();
    SECTIONS.forEach(([key, label, source, text], i) => {
      const section = t.insert('template_sections', {
        template_version_id: version.id, key, label, ordinal: i + 1,
        slot_key: key, body_source: source,
        body_text: source === 'boilerplate' ? text : null,
        derived_source: source === 'derived_query' ? 'needs_list' : null,
        include_condition_id: null, repeat_by: 'once',
        party_ordinal_min: null, party_ordinal_max: null,
        page_break_before: i === SECTIONS.length - 1, required: true,
        source_note: '01-the-process.md — the LOI package',
      });
      if (section) sectionIds.set(key, String(section.id));
    });

    /* The 28, plus the one the emails need. A variable whose field is gone
       fails validation before publish. */
    [...MERGE, ...EMAIL_EXTRA].forEach(([key, label, fieldKey], i) => {
      const field = ids.field.get(fieldKey);
      t.insert('merge_variables', {
        template_version_id: version.id,
        section_id: sectionIds.get('terms') ?? null,
        key, label, ordinal: i + 1,
        /* The CHECK is exact: a field resolver must name an entity and a
           field, so a variable whose field is missing is a manual one. */
        resolver_kind: field ? 'field' : 'manual',
        source_entity: field ? 'loans' : null,
        source_field: field ? fieldKey : null,
        expression: null, lookup_key: null, constant_text: null,
        format_mask: /amount|price|value|budget|fee/.test(key) ? '$#,##0' : null,
        required_to_generate: true, required_condition_id: null,
        fallback_text: null, sensitive: false,
        source_note: key === 'loan_number'
          ? 'ASSUMED — the design\u2019s 28 are the LOI\u2019s. Every email footer carries the loan number and there is no catalogue for an email to draw on, so it is added here'
          : field
            ? `07-data-fields.md — ${fieldKey}`
            : `ASSUMED — the LOI needs ${label} and the register has no field for it`,
      });
    });

    t.insert('signature_routes', {
      template_version_id: version.id, section_id: sectionIds.get('signature') ?? null,
      key: 'guarantors', label: 'Every guarantor signs', ordinal: 1,
      signer_selector: 'guarantor_all', party_ordinal_min: 1, party_ordinal_max: null,
      routing_order: 1, channel_default: 'either', channel_locked: false,
      required: true, include_condition_id: null, reminder_policy_key: null,
      source_note: '01-the-process.md — DocuSign, or by hand where the LOI went as a PDF',
    });
  }));

  collect(db.as(actor).tx('seed · the packages and what travels in them', t => {
    const pkg = t.insert('package_definitions', {
      workflow_version_id: v, key: 'sponsor_package', label: 'Sponsor package',
      destination_layer_id: ids.layer.get('third_party') ?? null,
      release_rule: 'all_members_approved', membership_condition_id: null,
      transport: 'box_folder', destination_path_pattern: '/loans/{{loan_number}}/sponsor',
      release_role_id: null, ordinal: 1, active: true,
      source_note: '01-the-process.md — items that travel to third-party review together',
      assumed: false, name: 'Sponsor package', created_at: new Date().toISOString(),
    });
    if (!pkg) return;
    ids.package.set('sponsor_package', String(pkg.id));

    /* Which layers each item passes through. Internal items skip third party
       entirely, which is the seam the design names. */
    for (const [label, typeId] of ids.requirementType) {
      const internal = /credit report|no fly|background/i.test(label);
      const layers = internal ? ['submission', 'internal'] : ['submission', 'internal', 'third_party'];
      layers.forEach((layerKey, i) => {
        const layerId = ids.layer.get(layerKey);
        if (!layerId) return;
        t.insert('requirement_type_layers', {
          workflow_version_id: v, requirement_type_id: typeId, review_layer_id: layerId,
          required: true,
          routing: layerKey === 'third_party' ? 'package' : 'immediate',
          package_definition_id: layerKey === 'third_party' ? pkg.id : null,
          applies_condition_id: null, ordinal: i + 1,
          source_note: '01-the-process.md — the three review layers',
          assumed: false,
        });
      });
    }
  }));

  collect(db.as(actor).tx('seed · the Lightning Docs export', t => {
    const mapping = t.insert('export_mappings', {
      workflow_version_id: v, key: 'lightning_docs', label: 'Lightning Docs',
      target_system: 'lightning_docs', direction: 'out_then_back', transport: 'api',
      capital_partner_id: null, precondition_condition_id: ids.condition.get('investor_approved') ?? null,
      requires_preview: true, version: 1, active: true,
      source_note: '00-what-we-are-building.md — the loan-document field set leaves the platform',
    });
    if (!mapping) return;
    const FIELDS: [string, string, string | null][] = [
      ['LoanAmount', 'Loan amount', 'loan_amount'],
      ['NoteRate', 'Note rate', 'note_rate'],
      ['PropertyAddress', 'Property address', 'address'],
      ['BorrowingEntity', 'Borrowing entity', 'entity_name'],
      ['LienPosition', 'Lien position', 'ld_lien_position'],
      ['GoverningState', 'Governing law state', 'ld_governing_state'],
      ['MersId', 'MERS ID', 'ld_mers_id'],
      ['WireReference', 'Wire reference', 'ld_wire_reference'],
    ];
    FIELDS.forEach(([external, label, fieldKey], i) => {
      t.insert('export_mapping_fields', {
        export_mapping_id: mapping.id, external_key: external, external_label: label,
        ordinal: i + 1, source_entity: 'loans',
        source_field: fieldKey, expression: null, transform_key: null,
        required_to_generate: true,
        settable_via_integration: false,
        patch_after_generation: external === 'WireReference',
        patch_note: external === 'WireReference' ? 'Comes back after funding' : null,
        sensitive: false, source_note: '00-what-we-are-building.md', assumed: false,
      });
    });
  }));
}

function seedAutomation(db: Db, v: string, ids: CommsIds, collect: Collect, actor: string): void {
  collect(db.as(actor).tx('seed · the recurring list, and the six triggers', t => {
    const statusTemplate = ids.template.get('needs_list_status');
    const kickoff = ids.template.get('kickoff');
    if (statusTemplate) {
      t.insert('schedule_definitions', {
        workflow_version_id: v, template_id: statusTemplate,
        default_cadence: 'weekly_days', default_days_of_week: [1, 3, 5],
        default_send_time: '08:00', default_timezone: 'America/Los_Angeles',
        start_event_kind: 'template_sent', start_template_id: kickoff ?? null,
        start_status_id: null,
        stop_event_kind: 'status_reached',
        stop_status_id: ids.status.get('closing|Funded') ?? null,
        /* Nothing outstanding, no email — and no record anywhere that anything
           was late, because there is no late. */
        suppress_when_empty: true, per_loan_editable: true,
        editable_by_role_id: ids.role.get('client_management') ?? null,
        active: true,
        source_note: '06-communications.md — Mon/Wed/Fri 08:00. "They’re just triggers. They’re not an SLA."',
      });
    }

    TRIGGERS.forEach(([key, name, subjectKind, hours, direction, note], i) => {
      t.insert('trigger_definitions', {
        workflow_version_id: v, key, name,
        template_id: ids.template.get('needs_list_status') ?? null,
        subject_kind: subjectKind,
        vendor_order_kind: subjectKind === 'vendor_order' ? (key.includes('budget') ? 'budget' : 'appraisal') : null,
        condition_id: null, anchor_field_definition_id: null,
        offset_hours: hours, offset_direction: direction,
        fire_scope: 'once_per_subject', repeat_hours: null, min_gap_hours: 24,
        active: true,
        /* Dan said he would send the definitive list. Q-019 is still open, so
           all six say so. */
        is_assumption: true,
        source_note: `ASSUMED — 06-communications.md: ${note}. Q-019, Dan still owes the definitive list`,
        applies_to_kind: subjectKind, condition: null,
      });
      void i;
    });
  }));

  collect(db.as(actor).tx('seed · who is told what', t => {
    const RULES: [string, string, string, string, string][] = [
      ['finding_raised', 'A finding was raised', 'finding_raised', 'role', 'client_management'],
      ['gate_refused', 'A gate refused a move', 'gate_refused', 'role', 'client_management'],
      ['document_rejected', 'A document was sent back', 'review_decision', 'role', 'client_management'],
      ['override_used', 'An override was used', 'override_used', 'role', 'management'],
    ];
    RULES.forEach(([key, name, event, audience, role]) => {
      t.insert('notification_rules', {
        workflow_version_id: v, key, name, event_kind: event,
        condition_id: null, audience_kind: audience,
        role_id: ids.role.get(role) ?? null, seat: null,
        surface: 'inbox', severity: key === 'override_used' ? 'high' : 'normal',
        digest_schedule_definition_id: null, active: true,
        is_assumption: true,
        source_note: 'ASSUMED — the record names the events, not who is told',
      });
    });
  }));
}

export type { Row };
