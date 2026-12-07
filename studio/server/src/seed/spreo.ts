/* ============================================================================
   Spreo's process, as rows.

   Six stages and twenty-three statuses, taken from 14-dynamic-workflow.html's
   own stage list. Twenty-eight transitions, read off the stage-by-stage
   flowcharts in 02-the-flowchart.md — blocks 3, 6, 9 and 10.

   The published snapshot in the design records forty-one transitions. The
   difference is routes the discovery record does not name: rewinds between
   stages, and the "back to Internal Approved with a different capital partner"
   path that Q14 in 02-the-flowchart.md is still asking about. Seeding twenty-
   eight and saying so is better than inventing thirteen to match a number —
   and the validator flags the statuses that leave only one way out, which is
   where the missing ones would go.
   ============================================================================ */

export const ROLES = [
  { key: 'credit',              name: 'Credit',            blurb: 'Owns Pre-Approval and the Needs List', ordinal: 1 },
  { key: 'client_management',   name: 'Client Management', blurb: 'Owns the loan from hand-off to approval', ordinal: 2 },
  { key: 'internal_underwrite', name: 'Internal UW',       blurb: 'Reviews by exception', ordinal: 3 },
  { key: 'management',          name: 'Management',        blurb: 'Internal approvals', ordinal: 4 },
  { key: 'admin',               name: 'Admin',             blurb: 'Sees everything', ordinal: 5 },
  { key: 'closing',             name: 'Closing',           blurb: 'Loan documents through funding', ordinal: 6 },
  { key: 'loan_officer',        name: 'Loan Officer',      blurb: 'Originates; sees own loans', ordinal: 7 },
];

export const STAGES = [
  { key: 'pre_approval',    name: 'Pre-Approval',       short_name: 'Pre-Appr', ordinal: 1, owner: 'credit',              source_note: '01-the-process.md Part 1' },
  { key: 'pre_processing',  name: 'Pre-Processing',     short_name: 'Pre-Proc', ordinal: 2, owner: 'client_management',   source_note: '01-the-process.md Part 1' },
  { key: 'processing',      name: 'Processing',         short_name: 'Proc',     ordinal: 3, owner: 'client_management',   source_note: '01-the-process.md Part 1' },
  { key: 'internal_review', name: 'Internal Review',    short_name: 'Int Rev',  ordinal: 4, owner: 'internal_underwrite', source_note: '01-the-process.md Part 1' },
  { key: 'investor_review', name: 'Investor Review',    short_name: 'Inv Rev',  ordinal: 5, owner: 'admin',               source_note: '01-the-process.md Part 1' },
  { key: 'closing',         name: 'Approved / Closing', short_name: 'Closing',  ordinal: 6, owner: 'closing',             source_note: '01-the-process.md Part 1' },
];

/** key, stage, name, ordinal, flags */
export const STATUSES = [
  // Pre-Approval — eight
  { key: 'credit_review',                stage: 'pre_approval', name: 'Credit Review',                ordinal: 1, is_entry: true },
  { key: 'pre_pre_approval_requested',   stage: 'pre_approval', name: 'Pre-Pre-Approval Requested',   ordinal: 2 },
  { key: 'internal_approved',            stage: 'pre_approval', name: 'Internal Approved',            ordinal: 3 },
  { key: 'investor_approval_requested',  stage: 'pre_approval', name: 'Investor Approval Requested',  ordinal: 4 },
  { key: 'pre_approved',                 stage: 'pre_approval', name: 'Pre-Approved',                 ordinal: 5 },
  { key: 'not_pre_approved',             stage: 'pre_approval', name: 'Not Pre-Approved',             ordinal: 6, is_terminal: true,
    source_note: 'Q14 in 02-the-flowchart.md asks whether this is truly a dead end' },
  { key: 'loi_issued',                   stage: 'pre_approval', name: 'LOI Issued',                   ordinal: 7 },
  { key: 'loi_signed',                   stage: 'pre_approval', name: 'LOI Signed',                   ordinal: 8 },

  // Pre-Processing — one
  { key: 'pre_processing',               stage: 'pre_processing', name: 'Pre-Processing',             ordinal: 1, is_entry: true },

  // Processing — one
  { key: 'processing',                   stage: 'processing',     name: 'Processing',                 ordinal: 1, is_entry: true },

  // Internal Review — three
  { key: 'internal.in_review',           stage: 'internal_review', name: 'In Review',                 ordinal: 1, is_entry: true, is_repeatable: true },
  { key: 'internal.items_requested',     stage: 'internal_review', name: 'Items Requested',           ordinal: 2, is_repeatable: true },
  { key: 'internal.approved',            stage: 'internal_review', name: 'Approved',                  ordinal: 3 },

  // Investor Review — five
  { key: 'investor.in_review',           stage: 'investor_review', name: 'In Review',                 ordinal: 1, is_entry: true, is_repeatable: true },
  { key: 'investor.items_requested',     stage: 'investor_review', name: 'Items Requested',           ordinal: 2, is_repeatable: true },
  { key: 'investor.feedback_requested',  stage: 'investor_review', name: 'Feedback Requested',        ordinal: 3, is_repeatable: true },
  { key: 'investor.approved',            stage: 'investor_review', name: 'Approved',                  ordinal: 4 },
  { key: 'investor.conditionally_approved', stage: 'investor_review', name: 'Conditionally Approved', ordinal: 5 },

  // Approved / Closing — five
  { key: 'docs_approved',                stage: 'closing', name: 'Docs Approved',                     ordinal: 1, is_entry: true },
  { key: 'docs_sent',                    stage: 'closing', name: 'Docs Sent',                         ordinal: 2 },
  { key: 'docs_signed',                  stage: 'closing', name: 'Docs Signed',                       ordinal: 3 },
  { key: 'cleared_to_close',             stage: 'closing', name: 'Cleared to Close',                  ordinal: 4 },
  { key: 'funded',                       stage: 'closing', name: 'Funded',                            ordinal: 5, is_terminal: true,
    source_note: "The specification stops here. 14-dynamic-workflow.html's own version 3 is labelled 'Adds Post Funding and Closed — the specification stopped at Funded; the process does not', so this is the end of what the record describes, not the end of the process" },
];

export const TRANSITIONS = [
  { key: 'create.new', from: null, to: 'credit_review', label: 'Loan created', verb: 'Create', trigger_kind: 'system',
    trigger_ref: 'loan.created', source_note: '02-the-flowchart.md §3 — the LO creates the loan with five fields' },

  { key: 'pre_approval.request_internal', from: 'credit_review', to: 'pre_pre_approval_requested',
    label: 'Send Internal Pre-Approval Request', verb: 'Send', trigger_kind: 'email_sent', trigger_ref: 'internal_pre_approval_request' },
  { key: 'pre_approval.rework', from: 'pre_pre_approval_requested', to: 'credit_review',
    label: 'Rework the structure', verb: 'Rework', trigger_kind: 'reply_recorded', is_loop_back: true,
    source_note: '02-the-flowchart.md §3 — "no — rework"' },
  { key: 'pre_approval.internal_approved', from: 'pre_pre_approval_requested', to: 'internal_approved',
    label: 'Record internal approval', trigger_kind: 'reply_recorded' },
  { key: 'pre_approval.request_investor', from: 'internal_approved', to: 'investor_approval_requested',
    label: 'Send Investor Pre-Approval Request', verb: 'Send', trigger_kind: 'email_sent', trigger_ref: 'investor_pre_approval_request',
    gate_note: 'Capital Source is set — the request cannot be addressed without it' },
  { key: 'pre_approval.declined', from: 'investor_approval_requested', to: 'not_pre_approved',
    label: 'Record decline', trigger_kind: 'reply_recorded' },
  { key: 'pre_approval.approved', from: 'investor_approval_requested', to: 'pre_approved',
    label: 'Record approval', trigger_kind: 'reply_recorded' },

  { key: 'loi.issue', from: 'pre_approved', to: 'loi_issued', label: 'Issue the LOI', verb: 'Issue LOI', trigger_kind: 'manual',
    gate_note: 'No unresolved No Fly match on any guarantor',
    refusal_message: 'A No Fly match is outstanding. Record an override before the LOI can be generated.' },
  { key: 'loi.signed', from: 'loi_issued', to: 'loi_signed', label: 'LOI signed', trigger_kind: 'webhook',
    trigger_ref: 'docusign.envelope_completed' },

  { key: 'handoff.to_client_management', from: 'loi_signed', to: 'pre_processing',
    label: 'Hand off to Client Management', verb: 'Hand off', trigger_kind: 'email_sent', trigger_ref: 'handoff' },

  { key: 'processing.enter', from: 'pre_processing', to: 'processing', label: 'Enter Processing', verb: 'Start Processing',
    trigger_kind: 'manual', allows_override: true,
    gate_note: 'All four: appraisal paid · escrow contact provided (purchase only) · every guarantor authorization signed and received · track record at Initial',
    refusal_message: 'The Processing gate is not met. The system names what is outstanding.',
    source_note: '02-the-flowchart.md §6 — the four conditions' },

  { key: 'internal.submit', from: 'processing', to: 'internal.in_review',
    label: 'Send Internal Final Approval', verb: 'Submit', trigger_kind: 'email_sent', trigger_ref: 'internal_final_approval' },
  { key: 'internal.send_back', from: 'internal.in_review', to: 'internal.items_requested',
    label: 'Send back to CM', verb: 'Send back', trigger_kind: 'manual' },
  { key: 'internal.return', from: 'internal.items_requested', to: 'internal.in_review',
    label: 'Return to review', verb: 'Return', trigger_kind: 'manual', is_loop_back: true },
  { key: 'internal.approve', from: 'internal.in_review', to: 'internal.approved',
    label: 'Approve', trigger_kind: 'manual',
    gate_note: 'No finding is open',
    refusal_message: 'Findings are still open. Nothing approves while a finding stands.' },

  { key: 'investor.submit', from: 'internal.approved', to: 'investor.in_review',
    label: 'Send Final Approval request', verb: 'Submit', trigger_kind: 'email_sent', trigger_ref: 'final_approval_request' },
  { key: 'investor.items_requested', from: 'investor.in_review', to: 'investor.items_requested',
    label: 'Record items requested', trigger_kind: 'reply_recorded' },
  { key: 'investor.feedback_requested', from: 'investor.in_review', to: 'investor.feedback_requested',
    label: 'Record feedback requested', trigger_kind: 'reply_recorded' },
  { key: 'investor.resubmit_items', from: 'investor.items_requested', to: 'investor.in_review',
    label: 'Resubmit', trigger_kind: 'manual', is_loop_back: true },
  { key: 'investor.resubmit_feedback', from: 'investor.feedback_requested', to: 'investor.in_review',
    label: 'Resubmit', trigger_kind: 'manual', is_loop_back: true },
  { key: 'investor.approve', from: 'investor.in_review', to: 'investor.approved',
    label: 'Record approval', trigger_kind: 'reply_recorded' },
  { key: 'investor.conditionally_approve', from: 'investor.in_review', to: 'investor.conditionally_approved',
    label: 'Record conditional approval', trigger_kind: 'reply_recorded' },
  { key: 'investor.clear_conditions', from: 'investor.conditionally_approved', to: 'investor.approved',
    label: 'Conditions cleared', trigger_kind: 'manual' },

  { key: 'closing.generate_docs', from: 'investor.approved', to: 'docs_approved',
    label: 'Generate loan documents', verb: 'Generate', trigger_kind: 'manual',
    gate_note: 'Capital partner approved, and every required Lightning Docs field filled',
    refusal_message: 'The system names the closing fields still missing.',
    source_note: '02-the-flowchart.md §10' },
  { key: 'closing.send_docs', from: 'docs_approved', to: 'docs_sent',
    label: 'Send loan docs to escrow', verb: 'Send', trigger_kind: 'email_sent', trigger_ref: 'loan_docs' },
  { key: 'closing.docs_signed', from: 'docs_sent', to: 'docs_signed',
    label: 'Docs signed at escrow', trigger_kind: 'manual' },
  { key: 'closing.clear_to_close', from: 'docs_signed', to: 'cleared_to_close',
    label: 'Clear to close', verb: 'Clear', trigger_kind: 'manual',
    gate_note: "Closing's review and QC checklist",
    source_note: "Q16 — Closing's post-Lightning-Docs checklist has not reached us" },
  { key: 'closing.fund', from: 'cleared_to_close', to: 'funded',
    label: 'Record the wire', verb: 'Fund', trigger_kind: 'manual' },
];

/** On-Hold: across the process, not inside it. */
export const OVERLAYS = [
  {
    key: 'on_hold', name: 'On-Hold', pipeline_position: 'rightmost',
    blocks_transitions: false, requires_reason_to_set: true, requires_reason_to_clear: false,
    set_by_note: 'Any role may put a loan on hold, with a reason',
    clear_by_note: 'Only Credit and Management may take it off',
    ordinal: 1,
    source_note: "Eight live loans sit at 'Signed LOI On Hold' today — the status underneath stays intact",
  },
];

/** One Send — the four effects on loi.issue, in the order they run. */
export const EFFECTS = [
  { transition: 'loi.issue', ordinal: 1, effect_kind: 'generate_document', target_key: 'loi_package',
    run_mode: 'in_transaction', is_required: true },
  { transition: 'loi.issue', ordinal: 2, effect_kind: 'send_email', target_key: 'loi_issue',
    run_mode: 'outbox', params: { to: 'guarantor_1', cc: ['broker', 'loan_officer'] } },
  { transition: 'loi.issue', ordinal: 3, effect_kind: 'order_vendor', target_key: 'appraisal', run_mode: 'outbox' },
  { transition: 'loi.issue', ordinal: 4, effect_kind: 'order_vendor', target_key: 'budget_review', run_mode: 'outbox',
    applies_when_note: 'loan_type IN (light_reno, heavy_reno, guc)' },
  { transition: 'processing.enter', ordinal: 1, effect_kind: 'start_schedule', target_key: 'recurring_needs_list',
    run_mode: 'outbox' },
  { transition: 'closing.fund', ordinal: 1, effect_kind: 'generate_document', target_key: 'servicing_tape',
    run_mode: 'outbox', source_note: 'Only once Funded' },
];

export const SURFACES = [
  { key: 'workflow_builder',      name: 'Workflow builder',      capability: 'edit',    requires_version_status: ['draft'],              ordinal: 1, description: 'Definitions and versions' },
  { key: 'stage_editor',          name: 'Stage machine',         capability: 'edit',    requires_version_status: ['draft'],              ordinal: 2, description: 'Stages, statuses, transitions, effects and overlays' },
  { key: 'simulator',             name: 'Simulator',             capability: 'read',    requires_version_status: ['draft','published'],  ordinal: 3, description: 'Walk a loan through the machine without creating one' },
  { key: 'publish_console',       name: 'Publish console',       capability: 'publish', requires_version_status: ['draft'],              ordinal: 4, description: 'Validate, compare with the live version, and publish. Refuses while any error stands' },
];
