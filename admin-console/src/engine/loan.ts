/* The loan runner.

   Everything above this file configures; this file is the part that runs. A
   loan pins a version at creation, and from then on every screen it shows,
   every move it is offered and every item on its list comes from that version —
   which is the claim the whole design rests on, and the only way to test it is
   to drive a loan from Credit Review to Funded and watch.

   Three things are worth stating about what is here.

   **The loan itself is a Phase 1 table.** `loans` is one of the 59, not one of
   the 101, so it is a stub. What the design owns is everything hanging off it:
   the binding, the stage instances, the status history, the gate evaluations,
   the requirements and the events.

   **`loan_policy_attributes` is a VIEW.** It is computed here and stored
   nowhere, which is what a view is. Two of its columns — open findings and No
   Fly matches — read Phase 1 tables the design does not own, so they come in as
   facts rather than being invented.

   **Nothing here writes business state except through a transition.** A move is
   refused, gated or recorded; there is no other path. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';
import { evaluateGate, type GateResult } from './gates.ts';
import { generate, rebuild, recordRun, type Dials, type Existing } from './needs.ts';
import { buildIndex, resolve as resolveField, resolveAction, type Index, type ResolveContext } from './resolver.ts';

/* ── Facts the design does not own ─────────────────────────────────────────── */

export interface Phase1Facts {
  openFindings: number;
  noFlyMatches: number;
  noFlyOverrides: number;
}
export const NO_FACTS: Phase1Facts = { openFindings: 0, noFlyMatches: 0, noFlyOverrides: 0 };

/* ── Reading a loan ────────────────────────────────────────────────────────── */

export interface LoanState {
  loanId: string;
  versionId: string;
  binding: Row | null;
  stage: Row | null;
  stageInstance: Row | null;
  status: Row | null;
  history: Row[];
  onHold: Row | null;
  dials: Dials;
  values: Record<string, unknown>;
  requirements: Row[];
  events: Row[];
}

export function readLoan(db: Db, loanId: string, facts: Phase1Facts = NO_FACTS): LoanState | null {
  const binding = db.rows('loan_workflow_bindings', { loan_id: loanId })
    .find(b => b.is_current === true) ?? null;
  if (!binding) return null;
  const versionId = String(binding.workflow_version_id);

  const history = db.rows('loan_status_history', { loan_id: loanId })
    .sort((a, b) => String(a.changed_at).localeCompare(String(b.changed_at)));
  const latest = history[history.length - 1];
  const status = latest ? db.rows('statuses', { id: latest.to_status_id })[0] ?? null : null;
  const stage = status ? db.rows('stages', { id: status.stage_id })[0] ?? null : null;
  const stageInstance = db.rows('loan_stage_instances', { loan_id: loanId })
    .find(s => !s.exited_at) ?? null;
  const onHold = db.rows('loan_overlay_states', { loan_id: loanId })
    .find(o => !o.ended_at) ?? null;

  /* The dials, read back as the rules and the selector want them. */
  const dials: Dials = {};
  for (const p of db.rows('loan_permutations', { loan_id: loanId })) {
    const dimension = db.rows('permutation_dimensions', { id: p.dimension_id })[0];
    if (!dimension) continue;
    const key = String(dimension.key);
    if (p.numeric_value !== null && p.numeric_value !== undefined) {
      dials[key] = Number(p.numeric_value);
    } else {
      const value = db.rows('permutation_values', { id: p.value_id })[0];
      dials[key] = String(dimension.kind) === 'flag' ? true : String(value?.label ?? '');
    }
  }
  for (const d of db.rows('permutation_dimensions')) {
    if (String(d.kind) === 'flag' && !(String(d.key) in dials)) dials[String(d.key)] = false;
  }

  const values: Record<string, unknown> = {};
  for (const v of db.rows('custom_field_values', { loan_id: loanId })) {
    const field = db.rows('field_definitions', { id: v.field_definition_id })[0];
    if (!field) continue;
    values[String(field.key)] = v.value_text ?? v.value_numeric ?? v.value_boolean ?? v.value_date ?? null;
  }
  void facts;

  return {
    loanId, versionId, binding, stage, stageInstance, status, history, onHold,
    dials, values,
    requirements: db.rows('loan_requirements', { loan_id: loanId }).filter(r => !r.retired_at),
    events: db.rows('events', { loan_id: loanId }),
  };
}

/** The view, computed. Nothing stores it, which is what a view is. */
export function policyAttributes(db: Db, loan: LoanState, facts: Phase1Facts): Row {
  const outstanding = loan.requirements.filter(r =>
    /authorization/i.test(String(r.label_override ?? '')) && String(r.submission_state ?? 'need') !== 'received');
  return {
    id: loan.loanId,
    loan_id: loan.loanId, workflow_version_id: loan.versionId,
    stage_id: loan.stage?.id ?? null, stage_key: loan.stage?.key ?? null,
    stage_ordinal: loan.stage ? Number(loan.stage.ordinal) : null,
    status_id: loan.status?.id ?? null, status_key: loan.status?.key ?? null,
    findings_open: facts.openFindings,
    no_fly_match: facts.noFlyMatches > 0,
    no_fly_override: facts.noFlyOverrides > 0,
    on_hold: Boolean(loan.onHold),
    transaction_type: loan.dials.transaction_type ?? null,
    investor_approved_at: loan.history.some(h => {
      const s = db.rows('statuses', { id: h.to_status_id })[0];
      return s && String(s.name) === 'Approved' && String(db.rows('stages', { id: s.stage_id })[0]?.key) === 'investor_review';
    }) ? new Date().toISOString() : null,
    guarantor_authorizations_outstanding: outstanding.length,
  } as Row;
}

/** What the gates read: the loan's own values plus the Phase 1 facts. */
export function gateContext(db: Db, loan: LoanState, facts: Phase1Facts): { scenario: Dials; values: Record<string, unknown> } {
  const attrs = policyAttributes(db, loan, facts);
  return {
    scenario: loan.dials,
    values: {
      ...loan.values,
      transaction_type: loan.dials.transaction_type,
      stage_key: loan.stage?.key ?? null,
      open_findings: facts.openFindings,
      no_fly_matches: facts.noFlyMatches,
      no_fly_overrides: facts.noFlyOverrides,
      investor_approved: attrs.investor_approved_at !== null,
      guarantor_authorizations_outstanding: attrs.guarantor_authorizations_outstanding,
    },
  };
}

/* ── What a loan may do next ───────────────────────────────────────────────── */

export interface Offered {
  transition: Row;
  to: Row;
  toStage: Row | null;
  gate: Row | null;
  gateResult: GateResult | null;
  /** allowed · gated · denied */
  state: 'allowed' | 'gated' | 'denied';
  why: string;
}

export function offeredMoves(
  db: Db, loan: LoanState, roleKey: string, facts: Phase1Facts,
): Offered[] {
  if (!loan.status) return [];
  const ctx = gateContext(db, loan, facts);
  const gates = db.rows('gate_definitions', { workflow_version_id: loan.versionId })
    .filter(g => g.active !== false);

  return db.rows('status_transitions', { workflow_version_id: loan.versionId })
    .filter(t => String(t.from_status_id) === String(loan.status!.id) && t.active !== false)
    .sort((a, b) => Number(a.ordinal) - Number(b.ordinal))
    .map((transition): Offered => {
      const to = db.rows('statuses', { id: transition.to_status_id })[0];
      const toStage = to ? db.rows('stages', { id: to.stage_id })[0] ?? null : null;
      const gate = gates.find(g => String(g.transition_id) === String(transition.id))
        ?? gates.find(g => String(g.guarded_ref) === String(toStage?.key)) ?? null;

      /* An overlay that blocks moves blocks all of them, which is what an
         overlay is: carried across the process rather than inside it. */
      if (loan.onHold) {
        const overlay = db.rows('workflow_overlay_states', { id: loan.onHold.overlay_state_id })[0];
        if (overlay?.blocks_transitions === true) {
          return {
            transition, to, toStage, gate, gateResult: null, state: 'denied',
            why: `${String(overlay.name)} is set, and it blocks every move. The loan keeps the status underneath.`,
          };
        }
      }

      if (!gate) {
        return { transition, to, toStage, gate: null, gateResult: null, state: 'allowed', why: '' };
      }
      const result = evaluateGate(db, gate, ctx, 'staff');
      void roleKey;
      return {
        transition, to, toStage, gate, gateResult: result,
        state: result.passed ? 'allowed' : 'gated',
        why: result.passed ? `${String(gate.label)} is met.` : result.refusal,
      };
    });
}

/* The move that advances, for walking a loan without a person.

   A real screen offers every legal move and a person chooses; *In Review →
   Items Requested* and *In Review → Approved* are both legal, and which one is
   right is a judgement about the loan. This picks the one that goes forward, so
   an automated walk reaches Funded instead of oscillating around the review
   loop — which it did, forty times, the first time it ran.

   It cannot use the status ordinal to decide, and that is the interesting part:
   **inside a stage, `ordinal` is the order the statuses are listed in, not the
   order a loan passes through them.** `studio/`'s validator makes the same
   point about rewinds. So the rule is: prefer a later stage; then a status this
   loan has not been in; and only then whatever is left. */
export function forwardMove(loan: LoanState, moves: Offered[]): Offered | null {
  const here = loan.stage ? Number(loan.stage.ordinal) : 0;
  const visited = new Set(loan.history.map(h => String(h.to_status_id)));

  const scored = moves
    .filter(m => m.state === 'allowed' && m.to)
    .map(m => {
      const stage = m.toStage ? Number(m.toStage.ordinal) : here;
      return {
        move: m,
        /* A later stage first, then somewhere new, then anything. A stage
           earlier than this one is a rewind and never chosen automatically. */
        rank: stage < here ? -1
          : stage > here ? 3
          : visited.has(String(m.to.id)) ? 0 : 2,
        /* Among equals, the nearer stage — never the furthest jump. */
        distance: stage - here,
      };
    })
    .filter(x => x.rank >= 0)
    .sort((a, b) => b.rank - a.rank || a.distance - b.distance);

  return scored[0]?.move ?? null;
}

/* ── Moving ────────────────────────────────────────────────────────────────── */

export interface MoveResult {
  ok: boolean;
  /** The gate that refused, when one did. */
  gate: GateResult | null;
  code: number | null;
  message: string;
  refusals: { constraint: string; sentence: string }[];
}

export function move(
  db: Db, loan: LoanState, transition: Row, opts: {
    actor: string; roleKey: string; facts: Phase1Facts;
    override?: { by: string; roleKey: string; reason: string };
  },
): MoveResult {
  const ctx = gateContext(db, loan, opts.facts);
  const gate = db.rows('gate_definitions', { workflow_version_id: loan.versionId })
    .find(g => g.active !== false && String(g.transition_id) === String(transition.id)) ?? null;
  const result = gate ? evaluateGate(db, gate, ctx, 'staff') : null;
  const to = db.rows('statuses', { id: transition.to_status_id })[0];
  const toStage = to ? db.rows('stages', { id: to.stage_id })[0] : undefined;
  const role = db.rows('roles').find(r => String(r.key) === opts.roleKey);
  const refusals: MoveResult['refusals'] = [];

  /* Every attempt is recorded, passed or refused. "409, naming what is unmet"
     is only true if the naming survives the refusal. */
  if (gate && result) {
    const overridden = !result.passed && opts.override;
    db.as(opts.actor).tx(`Gate · ${String(gate.label)}`, t => {
      t.insert('loan_gate_evaluations', {
        loan_id: loan.loanId, workflow_version_id: loan.versionId,
        subject_kind: 'transition', subject_id: transition.id,
        gate_definition_id: gate.id, attempted_at: new Date().toISOString(),
        attempted_by: opts.actor, acting_role_id: role?.id ?? null,
        outcome: result.passed ? 'passed' : overridden ? 'overridden' : 'refused',
        /* The CHECK is exact: a passed gate carries an empty unmet list. */
        unmet: result.passed ? [] : result.unmet.map(u => u.message),
        attribute_snapshot: policyAttributes(db, loan, opts.facts),
        override_by: overridden ? opts.override!.by : null,
        override_role_id: overridden ? db.rows('roles').find(r => String(r.key) === opts.override!.roleKey)?.id ?? null : null,
        override_reason: overridden ? opts.override!.reason : null,
        correlation_id: null, request_id: null,
      });
    });

    if (!result.passed && !opts.override) {
      return {
        ok: false, gate: result, code: result.code,
        message: result.refusal, refusals: [],
      };
    }
  }

  const out = db.as(opts.actor).tx(`Move · ${String(transition.label)}`, t => {
    /* A stage change closes the old instance and opens a new one. The exit
       columns are the only ones append_only_except lets through. */
    if (toStage && loan.stageInstance
      && String(loan.stageInstance.stage_id) !== String(toStage.id)) {
      t.update('loan_stage_instances', db.keyOf('loan_stage_instances', loan.stageInstance), {
        exited_at: new Date().toISOString(), exited_by: opts.actor,
        exited_via_transition_id: transition.id,
        exit_reason: Number(toStage.ordinal) < Number(loan.stage?.ordinal ?? 0) ? 'sent_back' : 'advanced',
      });
    }
    if (toStage && (!loan.stageInstance || String(loan.stageInstance.stage_id) !== String(toStage.id))) {
      const legs = db.rows('loan_stage_instances', { loan_id: loan.loanId })
        .filter(s => String(s.stage_id) === String(toStage.id)).length;
      t.insert('loan_stage_instances', {
        loan_id: loan.loanId, workflow_version_id: loan.versionId,
        stage_id: toStage.id, leg_ordinal: legs + 1,
        entered_at: new Date().toISOString(), entered_by: opts.actor,
        entered_via_transition_id: transition.id,
        owner_role_id: toStage.owner_role_id ?? null, owner_user_id: null,
      });
    }

    const legs = db.rows('loan_status_history', { loan_id: loan.loanId })
      .filter(h => String(h.to_status_id) === String(transition.to_status_id)).length;
    t.insert('loan_status_history', {
      loan_id: loan.loanId,
      from_status_id: transition.from_status_id,
      to_status_id: transition.to_status_id,
      changed_at: new Date().toISOString(), changed_by: opts.actor,
      cause: opts.override ? 'gate_override' : String(transition.trigger_kind) === 'manual' ? 'manual' : String(transition.trigger_kind),
      message_id: null,
      override_reason: opts.override?.reason ?? null,
      override_by: opts.override ? opts.override.by : null,
      override_role_id: opts.override
        ? db.rows('roles').find(r => String(r.key) === opts.override!.roleKey)?.id ?? null
        : null,
      correlation_id: null,
      workflow_version_id: loan.versionId,
      status_transition_id: transition.id,
      stage_instance_id: loan.stageInstance?.id ?? null,
      leg_ordinal: legs + 1,
      gate_evaluation_id: null,
    });
  });

  if (!out.ok) refusals.push(...out.refusals.map(r => ({ constraint: r.constraint, sentence: r.sentence })));
  return {
    ok: out.ok, gate: result, code: null,
    message: out.ok ? `Moved to ${String(to?.name ?? '')}.` : out.refusals[0]?.sentence ?? 'Refused.',
    refusals,
  };
}

/* ── Creating one ──────────────────────────────────────────────────────────── */

export function createLoan(
  db: Db, versionId: string, spec: { loanId: string; dials: Dials; values?: Record<string, unknown>; actor: string },
): { ok: boolean; refusals: { constraint: string; sentence: string }[] } {
  const refusals: { constraint: string; sentence: string }[] = [];
  const collect = (r: { ok: boolean; refusals?: { constraint: string; sentence: string }[] }): void => {
    if (!r.ok && r.refusals) refusals.push(...r.refusals);
  };
  db.stub('loans', spec.loanId);

  const definition = db.rows('workflow_versions', { id: versionId })[0];
  if (!definition) return { ok: false, refusals: [{ constraint: 'no_version', sentence: 'That version is not there.' }] };

  collect(db.as(spec.actor).tx('Create the loan', t => {
    t.insert('loan_workflow_bindings', {
      loan_id: spec.loanId,
      workflow_definition_id: definition.workflow_definition_id,
      workflow_version_id: versionId, workflow_selector_id: null,
      match_reason: 'Created in the loan runner',
      permutation_snapshot: spec.dials,
      is_current: true, bound_at: new Date().toISOString(), bound_by: spec.actor,
    });

    for (const [key, value] of Object.entries(spec.dials)) {
      const dimension = db.rows('permutation_dimensions').find(d => String(d.key) === key);
      if (!dimension) continue;
      /* The CHECK is exact: a row carries a picked value or a count, never
         both — and a flag that is off has no row at all. */
      if (String(dimension.kind) === 'count') {
        t.insert('loan_permutations', {
          loan_id: spec.loanId, dimension_id: dimension.id, value_id: null,
          numeric_value: Number(value), set_by: spec.actor, set_at: new Date().toISOString(),
        });
        continue;
      }
      if (String(dimension.kind) === 'flag') {
        if (value !== true) continue;
        const on = db.rows('permutation_values', { dimension_id: dimension.id })[0];
        if (!on) continue;
        t.insert('loan_permutations', {
          loan_id: spec.loanId, dimension_id: dimension.id, value_id: on.id,
          numeric_value: null, set_by: spec.actor, set_at: new Date().toISOString(),
        });
        continue;
      }
      const picked = db.rows('permutation_values', { dimension_id: dimension.id })
        .find(v => String(v.label) === String(value));
      if (!picked) continue;
      t.insert('loan_permutations', {
        loan_id: spec.loanId, dimension_id: dimension.id, value_id: picked.id,
        numeric_value: null, set_by: spec.actor, set_at: new Date().toISOString(),
      });
    }

    for (const [key, value] of Object.entries(spec.values ?? {})) {
      const field = db.rows('field_definitions', { workflow_version_id: versionId })
        .find(f => String(f.key) === key);
      if (!field) continue;
      t.insert('custom_field_values', {
        loan_id: spec.loanId, entity_type: 'loan', entity_id: spec.loanId,
        instance_ordinal: 1, field_definition_id: field.id,
        value_text: typeof value === 'string' ? value : null,
        value_numeric: typeof value === 'number' ? value : null,
        value_boolean: typeof value === 'boolean' ? value : null,
        updated_by: spec.actor, updated_at: new Date().toISOString(),
      });
    }

    /* The creation move: the one transition that starts from nowhere. */
    const creation = db.rows('status_transitions', { workflow_version_id: versionId })
      .find(x => !x.from_status_id && x.active !== false);
    if (!creation) return;
    const to = db.rows('statuses', { id: creation.to_status_id })[0];
    const stage = to ? db.rows('stages', { id: to.stage_id })[0] : undefined;
    if (stage) {
      t.insert('loan_stage_instances', {
        loan_id: spec.loanId, workflow_version_id: versionId, stage_id: stage.id,
        leg_ordinal: 1, entered_at: new Date().toISOString(), entered_by: spec.actor,
        entered_via_transition_id: creation.id,
        owner_role_id: stage.owner_role_id ?? null, owner_user_id: null,
      });
    }
    t.insert('loan_status_history', {
      loan_id: spec.loanId, from_status_id: null, to_status_id: creation.to_status_id,
      changed_at: new Date().toISOString(), changed_by: spec.actor, cause: 'manual',
      workflow_version_id: versionId, status_transition_id: creation.id,
      leg_ordinal: 1, correlation_id: null,
    });
  }));

  return { ok: refusals.length === 0, refusals };
}

/* ── The Needs List, made real ─────────────────────────────────────────────── */

export function buildNeedsList(
  db: Db, loan: LoanState, opts: { actor: string; trigger?: string },
): { added: number; retired: number; retained: number; kept: number } {
  const list = db.rows('requirement_lists')[0];
  if (!list) return { added: 0, retired: 0, retained: 0, kept: 0 };

  const existing: Existing[] = loan.requirements.map(r => ({
    key: `${String(r.requirement_type_id)}·${r.party_ordinal ?? 'loan'}`,
    label: String(r.label_override ?? ''),
    ordinal: r.party_ordinal === null || r.party_ordinal === undefined ? null : Number(r.party_ordinal),
    touched: Boolean(r.touched_at), submitted: Boolean(r.satisfied_at),
    manual: String(r.origin ?? 'rule') !== 'rule',
    removedReason: r.not_needed_reason ? String(r.not_needed_reason) : null,
    reasonKeys: db.rows('loan_requirement_reasons', { loan_requirement_id: r.id }).map(x => String(x.reason_text)),
  }));

  const produced = generate(db, String(list.id), loan.dials);
  const diff = rebuild(existing, produced.items);
  const run = recordRun(db, loan.loanId, String(list.id), loan.dials, diff, {
    trigger: opts.trigger ?? 'permutations_saved', actor: opts.actor,
  });

  db.as(opts.actor).tx('Write the Needs List', t => {
    const byKey = new Map(loan.requirements.map(r =>
      [`${String(r.requirement_type_id)}·${r.party_ordinal ?? 'loan'}`, r]));

    for (const item of produced.items) {
      const already = byKey.get(item.key);
      if (already) {
        t.update('loan_requirements', db.keyOf('loan_requirements', already), {
          last_run_id: run?.id ?? null,
        });
        continue;
      }
      const made = t.insert('loan_requirements', {
        list_id: list.id, loan_id: loan.loanId,
        requirement_type_id: item.type.id, party_id: null,
        party_ordinal: item.ordinal, counterparty_party_id: null,
        label_override: item.label, package_id: null, routing: item.routing,
        borrower_facing: item.borrowerFacing, locked_to_borrower: false,
        origin: 'rule',
        needs_rule_id: item.reasons[0]?.ruleId || null,
        generated_in_run_id: run?.id ?? null, last_run_id: run?.id ?? null,
        expected_file_count: item.expectedFiles,
        submission_state: 'need', spreo_state: 'not_entered',
        third_party_state: 'not_entered', underwriter_state: 'not_entered',
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      });
      if (!made) continue;
      /* Every reason, not just the first — "the full set of reasons now lives
         in loan_requirement_reasons". */
      for (const reason of item.reasons) {
        /* CHECK (rule_id IS NOT NULL OR added_by IS NOT NULL) — a reason comes
           from a rule or from a person, and never from nowhere. */
        t.insert('loan_requirement_reasons', {
          loan_requirement_id: made.id, rule_id: reason.ruleId || null,
          added_by: reason.ruleId ? null : opts.actor,
          origin: reason.origin,
          reason_text: reason.text,
          dimension_id: reason.dimensionKey
            ? db.rows('permutation_dimensions').find(d => String(d.key) === reason.dimensionKey)?.id ?? null
            : null,
          permutation_value_id: null,
          added_in_run_id: run?.id ?? null, removed_in_run_id: null,
          added_note: null, added_at: new Date().toISOString(),
        });
      }
    }

    /* Retire what no rule asks for and nobody has touched. */
    for (const line of diff.lines) {
      if (line.outcome !== 'retired') continue;
      const row = byKey.get(line.key);
      if (!row) continue;
      t.update('loan_requirements', db.keyOf('loan_requirements', row), {
        retired_at: new Date().toISOString(), retired_in_run_id: run?.id ?? null,
      });
    }
  });

  return { added: diff.added, retired: diff.retired, retained: diff.retained, kept: diff.kept };
}

/* What this role may do with each field on this loan.

   P3 answers whether a field is on the screen at all — the phase gate and the
   conditions. P4 answers what a role may do with it. The loan is where the two
   meet, and until they do, switching role changes the buttons and not the
   fields, which is half an answer.

   The resolver wants the resource, not the field, so the two are matched by
   `permission_resources.field_definition_id`. */
export function fieldEffects(
  db: Db, index: Index, loan: LoanState, roleKey: string,
): Map<string, { effect: string; note: string }> {
  const ctx: ResolveContext = {
    scenario: loan.dials, values: loan.values, role: roleKey, roleKey,
    stageId: loan.stage ? String(loan.stage.id) : null,
    stageOrdinal: loan.stage ? Number(loan.stage.ordinal) : 1,
  };
  const out = new Map<string, { effect: string; note: string }>();
  for (const resource of index.resources) {
    if (String(resource.kind) !== 'field' || !resource.field_definition_id) continue;
    const r = resolveField(db, index, String(resource.id), ctx);
    out.set(String(resource.field_definition_id), { effect: r.effect, note: r.note });
  }
  return out;
}

/** D-013, enforced. A role without the grant sees no button at all. */
export function mayDo(
  db: Db, index: Index, actionKey: string, loan: LoanState, roleKey: string,
): { allowed: boolean; why: string; hint: string | null; renderControl: boolean } {
  const action = db.rows('permission_actions').find(a => String(a.key) === actionKey);
  if (!action) return { allowed: false, why: `${actionKey} is not an action.`, hint: null, renderControl: false };

  const ctx: ResolveContext = {
    scenario: loan.dials, role: roleKey, roleKey,
    stageId: loan.stage ? String(loan.stage.id) : null,
    stageOrdinal: loan.stage ? Number(loan.stage.ordinal) : 1,
  };
  const r = resolveAction(db, index, String(action.id), ctx, loan.versionId);
  const listAction = db.rows('requirement_list_actions')
    .find(a => String(a.action) === actionKey.replace('_needs_item', '_item'));

  return {
    allowed: r.effect === 'allow',
    why: r.note,
    hint: listAction ? (listAction.denied_hint ? String(listAction.denied_hint) : null) : null,
    /* "A role without the grant sees no button at all, because Dan asked for
       the button to go." */
    renderControl: listAction ? listAction.render_control_when_denied === true : true,
  };
}

export { buildIndex };
