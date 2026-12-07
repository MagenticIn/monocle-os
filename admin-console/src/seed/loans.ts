/* The loans in flight.

   P8 creates one loan and walks it. A migration needs several, standing in
   different places, because the whole question a migration answers is *which of
   the loans running the old version can move and which cannot* — and with every
   loan in the same status there is nothing to tell apart.

   These are backfills rather than replays: each loan is created through the
   real creation transition and then walked forward along real transitions, one
   `loan_status_history` row and one `loan_stage_instances` leg per hop. The
   gates are not evaluated, exactly as they are not evaluated when a loan is
   imported from the system that ran the process before this one. That is the
   difference between a history and a simulation, and it is stated here rather
   than implied. */

import type { Db } from '../db/kernel.ts';
import type { Refusal, Row } from '../db/types.ts';
import { createLoan, readLoan, buildNeedsList } from '../engine/loan.ts';
import type { Dials } from '../engine/needs.ts';

export interface LoanSpec {
  id: string;
  name: string;
  /** Where it stands now — a `statuses.key` in the published version. */
  at: string;
  scenario: string;
  dials: Dials;
  values?: Record<string, unknown>;
}

/* Six loans across five of the six stages. The two the design's own record
   names keep their numbers; the other four are the spread a migration needs. */
export const LOANS_IN_FLIGHT: LoanSpec[] = [
  {
    id: 'l-2411', name: '24-1104 · 812 Mesquite', at: 'pre_approval.loi_signed',
    scenario: 'Direct · Purchase · SFR · Bridge · Fortress',
    dials: { channel: 'Direct', transaction_type: 'Purchase', property_type: 'SFR', loan_type: 'Bridge', capital_source: 'Fortress', guarantors: 2 },
    values: { appraisal_status: 'Requested', track_record: 'No Initial' },
  },
  {
    id: 'l-2417', name: '24-1117 · Churchill portfolio', at: 'processing.processing',
    scenario: 'Broker · C/O · MFR · DSCR · Churchill',
    dials: { channel: 'Broker', transaction_type: 'Cash-Out Refinance', property_type: 'MFR', loan_type: 'DSCR', capital_source: 'Churchill', guarantors: 1 },
    values: { appraisal_status: 'Received', track_record: 'Tier 2' },
  },
  {
    id: 'l-2422', name: '24-1122 · Ridgeline duplex', at: 'pre_approval.credit_review',
    scenario: 'Direct · Purchase · MFR · Bridge · Fortress',
    dials: { channel: 'Direct', transaction_type: 'Purchase', property_type: 'MFR', loan_type: 'Bridge', capital_source: 'Fortress', guarantors: 1 },
  },
  {
    id: 'l-2428', name: '24-1128 · Alder Street rehab', at: 'pre_processing.pre_processing',
    scenario: 'Broker · Purchase · SFR · Bridge · Fortress',
    dials: { channel: 'Broker', transaction_type: 'Purchase', property_type: 'SFR', loan_type: 'Bridge', capital_source: 'Fortress', guarantors: 2 },
    values: { appraisal_status: 'Requested' },
  },
  {
    id: 'l-2431', name: '24-1131 · Harbour Row', at: 'internal_review.items_requested',
    scenario: 'Direct · R/T · SFR · DSCR · Churchill',
    dials: { channel: 'Direct', transaction_type: 'Rate & Term Refinance', property_type: 'SFR', loan_type: 'DSCR', capital_source: 'Churchill', guarantors: 1 },
    values: { appraisal_status: 'Received', track_record: 'Tier 1' },
  },
  {
    id: 'l-2436', name: '24-1136 · Oakfield portfolio', at: 'investor_review.items_requested',
    scenario: 'Broker · C/O · MFR · DSCR · Churchill',
    dials: { channel: 'Broker', transaction_type: 'Cash-Out Refinance', property_type: 'MFR', loan_type: 'DSCR', capital_source: 'Churchill', guarantors: 3 },
    values: { appraisal_status: 'Received', track_record: 'Tier 2' },
  },
];

/** Shortest route through the real transitions, so a backfilled history is a
    sequence the machine would actually have allowed. */
function route(db: Db, versionId: string, fromStatusId: string, toStatusId: string): Row[] {
  if (fromStatusId === toStatusId) return [];
  const moves = db.rows('status_transitions', { workflow_version_id: versionId })
    .filter(t => t.active !== false && t.from_status_id);
  const out = new Map<string, Row[]>();
  for (const m of moves) {
    const k = String(m.from_status_id);
    (out.get(k) ?? out.set(k, []).get(k)!).push(m);
  }
  const seen = new Set([fromStatusId]);
  let edge: { at: string; path: Row[] }[] = [{ at: fromStatusId, path: [] }];
  while (edge.length) {
    const next: { at: string; path: Row[] }[] = [];
    for (const node of edge) {
      for (const m of out.get(node.at) ?? []) {
        const to = String(m.to_status_id);
        if (seen.has(to)) continue;
        const path = [...node.path, m];
        if (to === toStatusId) return path;
        seen.add(to);
        next.push({ at: to, path });
      }
    }
    edge = next;
  }
  return [];
}

export function seedLoansInFlight(
  db: Db, versionId: string, actor: string,
  collect: (r: { ok: boolean; refusals?: Refusal[] }) => void,
): number {
  const statuses = db.rows('statuses', { workflow_version_id: versionId });
  const byKey = new Map(statuses.map(s => [String(s.key), s]));
  let placed = 0;

  for (const spec of LOANS_IN_FLIGHT) {
    /* The seed bound two of these to the version before P9 existed. The
       binding is what `createLoan` checks for, so drop it and let the loan be
       created properly — a binding with no history is not a loan. */
    for (const b of db.rows('loan_workflow_bindings', { loan_id: spec.id })) {
      collect(db.as(actor).tx('seed · drop a binding with no history', t => {
        t.delete('loan_workflow_bindings', db.keyOf('loan_workflow_bindings', b));
      }));
    }

    const created = createLoan(db, versionId, {
      loanId: spec.id, dials: spec.dials, values: spec.values, actor,
    });
    if (!created.ok) {
      collect({ ok: false, refusals: created.refusals.map(r => ({
        table: 'loans', constraint: r.constraint, kind: 'note', sentence: r.sentence, ddl: '',
      })) });
      continue;
    }

    const loan = readLoan(db, spec.id);
    const target = byKey.get(spec.at);
    if (loan && target && loan.status && String(loan.status.id) !== String(target.id)) {
      walk(db, versionId, spec.id, route(db, versionId, String(loan.status.id), String(target.id)), actor, collect);
    }

    const fresh = readLoan(db, spec.id);
    if (fresh) buildNeedsList(db, fresh, { actor, trigger: 'permutations_saved' });
    placed++;
  }
  return placed;
}

/** One history row and, where the stage changes, one closed leg per hop. */
function walk(
  db: Db, versionId: string, loanId: string, path: Row[], actor: string,
  collect: (r: { ok: boolean; refusals?: Refusal[] }) => void,
): void {
  if (!path.length) return;
  collect(db.as(actor).tx(`seed · place ${loanId}`, t => {
    for (const hop of path) {
      const from = t.rows('statuses', { id: hop.from_status_id })[0];
      const to = t.rows('statuses', { id: hop.to_status_id })[0];
      if (!to) continue;
      const fromStage = from ? String(from.stage_id) : null;
      const toStage = String(to.stage_id);
      const at = new Date().toISOString();

      if (fromStage && fromStage !== toStage) {
        const open = t.rows('loan_stage_instances', { loan_id: loanId })
          .find(s => String(s.stage_id) === fromStage && !s.exited_at);
        if (open) {
          t.update('loan_stage_instances', db.keyOf('loan_stage_instances', open), {
            exited_at: at, exited_by: actor,
            exited_via_transition_id: hop.id, exit_reason: 'advanced',
          });
        }
        const legs = t.rows('loan_stage_instances', { loan_id: loanId })
          .filter(s => String(s.stage_id) === toStage).length;
        const stage = t.rows('stages', { id: toStage })[0];
        t.insert('loan_stage_instances', {
          loan_id: loanId, workflow_version_id: versionId, stage_id: toStage,
          leg_ordinal: legs + 1, entered_at: at, entered_by: actor,
          entered_via_transition_id: hop.id,
          owner_role_id: stage?.owner_role_id ?? null, owner_user_id: null,
        });
      }

      const leg = t.rows('loan_stage_instances', { loan_id: loanId })
        .filter(s => String(s.stage_id) === toStage).length;
      t.insert('loan_status_history', {
        loan_id: loanId, from_status_id: hop.from_status_id ?? null,
        to_status_id: hop.to_status_id, changed_at: at, changed_by: actor,
        cause: 'manual', workflow_version_id: versionId,
        status_transition_id: hop.id, leg_ordinal: leg || 1, correlation_id: null,
      });
    }
  }));
}
