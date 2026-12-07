/* The dry run.

   `rule_simulations` holds "the hypothetical loan: the dials, the add-on flags,
   the related-row states and counts, the dates" and what came out — which roles
   see which fields, which gates passed and which failed.

   Two things about it are worth stating. **A simulation never writes to loans,
   never sends, never generates** — the design says so outright, and here it is
   true because the evaluator has nothing to write with. And it runs against a
   **draft**, which is the point: the question is what a change would do before
   it is published, not after. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';
import { evaluateGate, type Audience, type GateResult } from './gates.ts';
import { buildIndex, resolve, type ResolveContext } from './resolver.ts';
import { renderForm } from './form.ts';
import { chooseWorkflow } from './selector.ts';

export interface Fixture {
  /** The permutation dials. */
  scenario: Record<string, unknown>;
  /** The related-row states and counts the gates read. */
  values: Record<string, unknown>;
  stageOrdinal: number;
  guarantors: number;
  roles: string[];
  audience: Audience;
}

export interface FieldAccessSummary {
  roleKey: string;
  roleName: string;
  hidden: number; read: number; edit: number; required: number;
}

export interface SimulationResult {
  gates: GateResult[];
  access: FieldAccessSummary[];
  /** Tabs and groups the fixture would see. */
  tabsVisible: number; tabsTotal: number;
  groupsVisible: number; groupsTotal: number;
  workflow: string;
  ms: number;
  /** The row written, when the run was recorded. */
  row: Row | null;
}

export function simulate(
  db: Db, versionId: string, fixture: Fixture,
  opts: { record?: boolean; actor?: string; label?: string } = {},
): SimulationResult {
  const t0 = performance.now();
  const ctx = { scenario: fixture.scenario, values: fixture.values };

  const gates = db.rows('gate_definitions', { workflow_version_id: versionId })
    .filter(g => g.active !== false)
    .map(g => evaluateGate(db, g, ctx, fixture.audience));

  const index = buildIndex(db, versionId);
  const stage = index.stages.find(s => Number(s.ordinal) === fixture.stageOrdinal) ?? index.stages[0];
  const fields = index.resources.filter(r => String(r.kind) === 'field' && r.active !== false);

  /* "The studio runs all twelve at once for a field-access preview" — so the
     answer is a column per role rather than one role at a time. */
  const access: FieldAccessSummary[] = [];
  for (const roleKey of fixture.roles) {
    const role = index.rolesByKey.get(roleKey);
    if (!role) continue;
    const rctx: ResolveContext = {
      ...ctx, role: roleKey, roleKey,
      stageId: stage ? String(stage.id) : null,
      stageOrdinal: fixture.stageOrdinal,
    };
    const tally = { hidden: 0, read: 0, edit: 0, required: 0 };
    for (const f of fields) {
      const r = resolve(db, index, String(f.id), rctx);
      if (r.effect in tally) tally[r.effect as keyof typeof tally]++;
    }
    access.push({ roleKey, roleName: String(role.name), ...tally });
  }

  const form = renderForm(db, versionId, {
    scenario: fixture.scenario, values: fixture.values,
    role: fixture.roles[0] ?? 'credit',
    stageOrdinal: fixture.stageOrdinal, guarantors: fixture.guarantors,
  });
  const groups = form.flatMap(t => t.groups);
  const choice = chooseWorkflow(db, fixture.scenario as Record<string, string | number | boolean | null>);

  const ms = performance.now() - t0;
  const result: Omit<SimulationResult, 'row'> = {
    gates, access,
    tabsVisible: form.filter(t => t.visible).length, tabsTotal: form.length,
    groupsVisible: groups.filter(g => g.visible).length, groupsTotal: groups.length,
    workflow: String(choice.chosen?.name ?? '—'), ms,
  };

  let row: Row | null = null;
  if (opts.record) {
    db.as(opts.actor ?? 'u-priya').tx('Run a simulation', t => {
      row = t.insert('rule_simulations', {
        key: null, label: opts.label ?? 'Dry run',
        workflow_version_id: versionId, source: 'fixture', source_loan_id: null,
        fixture: { ...fixture },
        actor_user_id: opts.actor ?? 'u-priya',
        actor_role_keys: fixture.roles,
        as_of: new Date().toISOString(),
        rule_set_ids: [],
        result: {
          gates: gates.map(g => ({ key: String(g.gate.key), passed: g.passed, unmet: g.unmet.map(u => u.message) })),
          access, tabs: result.tabsVisible, groups: result.groupsVisible,
        },
        is_regression_fixture: false, expected_result: null,
        created_by: opts.actor ?? 'u-priya',
      });
    });
  }

  return { ...result, row };
}
