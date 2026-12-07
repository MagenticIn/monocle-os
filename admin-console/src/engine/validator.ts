/* The validator.

   `version_validations` records the run; `version_validation_findings` records
   each problem "written in a sentence an administrator can act on and pointing
   at the exact row that caused it". Errors block a publish and cannot be waived
   — CHECK (NOT waived OR severity = 'warning') is what makes that true rather
   than merely intended.

   Rules are a registry, not a language. P1 registers the ones about the version
   spine and the selector; P2 adds the stage machine, P3 the forms, and so on.
   Each rule states which step it arrived in, so the Publish console can say what
   it is not yet checking — a validator that quietly checks less than you think
   is worse than one that says so. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';
import { contentHash } from './hash.ts';
import { chooseWorkflow, type Scenario } from './selector.ts';
import { MACHINE_RULES } from './machine.ts';
import { FORM_RULES } from './forms-rules.ts';
import { RBAC_RULES } from './rbac-rules.ts';
import { RULE_RULES } from './rules-rules.ts';
import { NEEDS_VALIDATOR_RULES } from './needs-rules.ts';
import { COMMS_RULES } from './comms-rules.ts';

export type Severity = 'error' | 'warning';

export interface Finding {
  code: string;
  severity: Severity;
  /** Which step's rule produced it, so a screen can show only its own. */
  step?: string;
  entityType: string;
  entityId: string | null;
  entityKey: string;
  path: string;
  message: string;
}

export interface Rule {
  code: string;
  severity: Severity;
  /** What it looks for, for the rule list on the console. */
  about: string;
  /** The step that registered it. */
  step: string;
  run(db: Db, versionId: string): Finding[];
}

/* ── The version spine ─────────────────────────────────────────────────────── */

/* Property 1, checked rather than assumed. The composite foreign keys make a
   cross-version reference unstorable, so this rule should never fire — and that
   is exactly why it is worth running: it is the assertion that the structural
   guarantee is really doing its job, over real rows rather than one test case. */
const crossVersionReference: Rule = {
  code: 'cross_version_reference', severity: 'error', step: 'P1',
  about: 'A row in this version pointing at a row in another one',
  run(db, versionId) {
    const out: Finding[] = [];
    const owner = new Map<string, string>();            // row id → its version
    for (const t of db.versionedTables()) {
      for (const r of db.rows(t.name)) {
        if (typeof r.id === 'string') owner.set(r.id, String(r.workflow_version_id));
      }
    }
    for (const t of db.versionedTables()) {
      for (const r of db.rows(t.name, { workflow_version_id: versionId })) {
        for (const c of t.columns) {
          if (c.key !== 'fk' || c.name === 'workflow_version_id') continue;
          const v = r[c.name];
          if (typeof v !== 'string') continue;
          const home = owner.get(v);
          if (!home || home === versionId) continue;
          out.push({
            code: 'cross_version_reference', severity: 'error',
            entityType: t.name, entityId: String(r.id), entityKey: String(r.key ?? r.label ?? r.id),
            path: `${t.name}.${c.name}`,
            message: `${t.name} · ${String(r.key ?? r.label ?? r.id)} points at a ${c.ref || 'row'} that belongs to another version. A published version has to be a sealed unit.`,
          });
        }
      }
    }
    return out;
  },
};

const danglingReference: Rule = {
  code: 'dangling_reference', severity: 'error', step: 'P1',
  about: 'A reference to a row that is not there',
  run(db, versionId) {
    const out: Finding[] = [];
    for (const t of db.versionedTables()) {
      for (const r of db.rows(t.name, { workflow_version_id: versionId })) {
        for (const c of t.columns) {
          if (c.key !== 'fk' || !c.ref || c.name === 'workflow_version_id') continue;
          const v = r[c.name];
          if (typeof v !== 'string') continue;
          const target = c.ref.replace(/^[a-z_]+\./, '');
          if (!db.table(target)) continue;                    // audited at extraction
          if (db.rows(target, { id: v }).length) continue;
          out.push({
            code: 'dangling_reference', severity: 'error',
            entityType: t.name, entityId: String(r.id), entityKey: String(r.key ?? r.label ?? r.id),
            path: `${t.name}.${c.name}`,
            message: `${t.name} · ${String(r.key ?? r.label ?? r.id)} names a ${target} that does not exist. Something it depended on was deleted.`,
          });
        }
      }
    }
    return out;
  },
};

const defaultDefinition: Rule = {
  code: 'default_definition', severity: 'error', step: 'P1',
  about: 'Exactly one definition is the fallback',
  run(db) {
    const defs = db.rows('workflow_definitions').filter(d => d.active !== false);
    const on = defs.filter(d => d.is_default === true);
    if (on.length === 1) return [];
    return [{
      code: on.length ? 'multiple_default_definitions' : 'no_default_definition',
      severity: 'error', entityType: 'workflow_definitions', entityId: null,
      entityKey: 'is_default', path: 'workflow_definitions.is_default',
      message: on.length
        ? `${on.length} definitions are marked as the fallback: ${on.map(d => String(d.name)).join(', ')}. A loan that matches no selector would have no workflow to run.`
        : 'No definition is marked as the fallback. A loan that matches no selector would have no workflow to run.',
    }];
  },
};

/* ── The selector ──────────────────────────────────────────────────────────── */

const selectorWithoutTerms: Rule = {
  code: 'selector_without_terms', severity: 'warning', step: 'P1',
  about: 'A selector that matches every loan',
  run(db, versionId) {
    const out: Finding[] = [];
    for (const s of db.rows('workflow_selectors')) {
      if (s.active === false) continue;
      if (db.rows('workflow_selector_terms', { workflow_selector_id: s.id }).length) continue;
      const def = db.rows('workflow_definitions', { id: s.workflow_definition_id })[0];
      out.push({
        code: 'selector_without_terms', severity: 'warning',
        entityType: 'workflow_selectors', entityId: String(s.id), entityKey: String(s.name),
        path: 'workflow_selectors', 
        message: `${String(s.name)} has no terms, so it matches every loan and sends it to ${String(def?.name ?? 'its definition')}. The fallback is what is_default is for.`,
      });
    }
    void versionId;
    return out;
  },
};

const selectorAxisUnknown: Rule = {
  code: 'selector_axis_unknown', severity: 'error', step: 'P1',
  about: 'A selector testing a permutation dimension that does not exist',
  run(db) {
    const axes = new Set(db.rows('permutation_dimensions').map(d => String(d.key)));
    const out: Finding[] = [];
    for (const t of db.rows('workflow_selector_terms')) {
      const axis = String(t.axis_key);
      if (axes.has(axis)) continue;
      const s = db.rows('workflow_selectors', { id: t.workflow_selector_id })[0];
      out.push({
        code: 'selector_axis_unknown', severity: 'error',
        entityType: 'workflow_selector_terms', entityId: String(t.id), entityKey: axis,
        path: `workflow_selector_terms.axis_key`,
        message: `${String(s?.name ?? 'A selector')} tests "${axis}", which is not one of the permutation dimensions. It can never match.`,
      });
    }
    return out;
  },
};

const selectorValueUnknown: Rule = {
  code: 'selector_value_unknown', severity: 'warning', step: 'P1',
  about: 'A selector testing for a value the dimension does not offer',
  run(db) {
    const out: Finding[] = [];
    const dims = db.rows('permutation_dimensions');
    for (const t of db.rows('workflow_selector_terms')) {
      const op = String(t.operator);
      if (op === 'is_true' || op === 'is_false') continue;
      const dim = dims.find(d => String(d.key) === String(t.axis_key));
      if (!dim || dim.kind === 'count' || dim.kind === 'flag') continue;
      const allowed = new Set(db.rows('permutation_values', { dimension_id: dim.id }).map(v => String(v.label)));
      if (!allowed.size) continue;
      const missing = (Array.isArray(t.values) ? t.values : []).map(String).filter(v => !allowed.has(v));
      if (!missing.length) continue;
      const s = db.rows('workflow_selectors', { id: t.workflow_selector_id })[0];
      out.push({
        code: 'selector_value_unknown', severity: 'warning',
        entityType: 'workflow_selector_terms', entityId: String(t.id), entityKey: String(t.axis_key),
        path: 'workflow_selector_terms.values',
        message: `${String(s?.name ?? 'A selector')} tests ${String(t.axis_key)} for ${missing.join(', ')}, which ${String(dim.label)} does not offer. That clause can never be true.`,
      });
    }
    return out;
  },
};

/* Two selectors that both match, with nothing to choose between them. The
   resolution is "most specific wins", so a tie means the answer depends on row
   order — which is not an answer. */
const selectorAmbiguous: Rule = {
  code: 'selector_ambiguous', severity: 'warning', step: 'P1',
  about: 'Two selectors that would tie on the same loan',
  run(db) {
    const out: Finding[] = [];
    const seen = new Set<string>();
    for (const scenario of cornerScenarios(db)) {
      const choice = chooseWorkflow(db, scenario);
      if (!choice.ambiguous) continue;
      const names = choice.ambiguous.map(a => String(a.selector.name)).sort();
      const sig = names.join('|');
      if (seen.has(sig)) continue;
      seen.add(sig);
      out.push({
        code: 'selector_ambiguous', severity: 'warning',
        entityType: 'workflow_selectors', entityId: String(choice.ambiguous[0].selector.id),
        entityKey: names[0], path: 'workflow_selectors.specificity',
        message: `${names.join(' and ')} both match a loan that is ${describe(scenario)}, and neither is more specific. Which one wins would depend on row order.`,
      });
    }
    return out;
  },
};

const definitionWithoutPublishedVersion: Rule = {
  code: 'definition_without_published_version', severity: 'warning', step: 'P1',
  about: 'A definition a loan could be sent to that has nothing published',
  run(db) {
    const out: Finding[] = [];
    for (const d of db.rows('workflow_definitions')) {
      if (d.active === false) continue;
      const published = db.rows('workflow_versions', { workflow_definition_id: d.id })
        .filter(v => v.status === 'published');
      if (published.length) continue;
      out.push({
        code: 'definition_without_published_version', severity: 'warning',
        entityType: 'workflow_definitions', entityId: String(d.id), entityKey: String(d.key),
        path: 'workflow_versions.status',
        message: `${String(d.name)} has no published version. A loan the selector sends here would have nothing to run.`,
      });
    }
    return out;
  },
};

/* The design's own seeded warning, reproduced: "the Workflow tab has no fields"
   — waived, because it is a task list and not a form. */
const tabWithoutFields: Rule = {
  code: 'tab_without_fields', severity: 'warning', step: 'P1',
  about: 'A tab with nothing on it',
  run(db, versionId) {
    const out: Finding[] = [];
    const groups = db.rows('field_groups', { workflow_version_id: versionId });
    const fields = db.rows('field_definitions', { workflow_version_id: versionId });
    const groupsByTab = new Map<string, Row[]>();
    for (const g of groups) {
      const list = groupsByTab.get(String(g.tab_id)) ?? [];
      list.push(g);
      groupsByTab.set(String(g.tab_id), list);
    }
    const fieldsByGroup = new Set(fields.map(f => String(f.field_group_id)));
    for (const tab of db.rows('tabs', { workflow_version_id: versionId })) {
      if (tab.active === false) continue;
      const mine = groupsByTab.get(String(tab.id)) ?? [];
      if (mine.some(g => fieldsByGroup.has(String(g.id)))) continue;
      out.push({
        code: 'tab_without_fields', severity: 'warning',
        entityType: 'tabs', entityId: String(tab.id), entityKey: String(tab.key),
        path: 'tabs',
        message: `The ${String(tab.label)} tab has no fields.`,
      });
    }
    return out;
  },
};

export const RULES: Rule[] = [
  crossVersionReference, danglingReference, defaultDefinition,
  selectorAxisUnknown, selectorWithoutTerms, selectorValueUnknown,
  selectorAmbiguous, definitionWithoutPublishedVersion, tabWithoutFields,
  ...MACHINE_RULES,
  ...FORM_RULES,
  ...RBAC_RULES,
  ...RULE_RULES,
  ...NEEDS_VALIDATOR_RULES,
  ...COMMS_RULES,
];

/** Steps whose rules are not registered yet, so the console can say so. */
export const NOT_YET_CHECKED: { step: string; what: string }[] = [
];

/* ── Running one ───────────────────────────────────────────────────────────── */

export interface ValidationRun {
  run: Row | null;
  findings: Finding[];
  result: 'pass' | 'pass_with_warnings' | 'fail';
  errors: number;
  warnings: number;
  ms: number;
  contentHash: string;
  refusals: { constraint: string; sentence: string }[];
}

export function validate(
  db: Db, versionId: string,
  opts: { trigger?: string; actor: string; record?: boolean } = { actor: 'priya' },
): ValidationRun {
  const t0 = performance.now();
  const findings: Finding[] = RULES.flatMap((r): Finding[] => {
    try { return r.run(db, versionId).map(f => ({ ...f, step: r.step })); }
    catch (e) {
      return [{
        code: `${r.code}_threw`, severity: 'error', step: r.step,
        entityType: '—', entityId: null, entityKey: r.code, path: r.code,
        message: `The ${r.code} rule failed to run: ${e instanceof Error ? e.message : String(e)}`,
      }];
    }
  });

  const errors = findings.filter(f => f.severity === 'error').length;
  const warnings = findings.length - errors;
  const result = errors ? 'fail' : warnings ? 'pass_with_warnings' : 'pass';
  const ms = performance.now() - t0;
  const ch = contentHash(db, versionId);
  const refusals: { constraint: string; sentence: string }[] = [];

  if (opts.record === false) {
    return { run: null, findings, result, errors, warnings, ms, contentHash: ch, refusals };
  }

  let run: Row | null = null;
  const out = db.as(opts.actor).tx(`Validate version`, t => {
    run = t.insert('version_validations', {
      workflow_version_id: versionId, content_hash: ch,
      trigger: opts.trigger ?? 'manual', result,
      error_count: errors, warning_count: warnings,
      ruleset_version: `P7 · ${RULES.length} rules`,
      duration_ms: Math.round(ms), run_at: new Date().toISOString(), run_by: opts.actor,
    });
    if (!run) return;
    for (const f of findings) {
      t.insert('version_validation_findings', {
        validation_id: run.id, severity: f.severity, code: f.code,
        entity_type: f.entityType, entity_id: f.entityId, entity_key: f.entityKey,
        path: f.path, message: f.message, waived: false,
      });
    }
  });
  if (!out.ok) refusals.push(...out.refusals.map(r => ({ constraint: r.constraint, sentence: r.sentence })));

  /* The run is recorded against the version, so a publish can point at it and
     the CHECK on workflow_versions has something to be satisfied by. */
  if (run) {
    db.as(opts.actor).tx('Record the validation on the version', t => {
      t.update('workflow_versions', versionId, {
        last_validation_id: (run as Row).id,
        validated_at: new Date().toISOString(),
        content_hash: ch,
      });
    });
  }

  return { run, findings, result, errors, warnings, ms, contentHash: ch, refusals };
}

/* ── Helpers ───────────────────────────────────────────────────────────────── */

/** One scenario per value of every dimension, which is enough to find a tie
    without walking the whole product of six dimensions and eleven flags. */
function cornerScenarios(db: Db): Scenario[] {
  const dims = db.rows('permutation_dimensions').filter(d => d.active !== false);
  const base: Scenario = {};
  for (const d of dims) {
    const values = db.rows('permutation_values', { dimension_id: d.id });
    base[String(d.key)] = d.kind === 'flag' ? false : d.kind === 'count' ? 1 : String(values[0]?.label ?? '');
  }
  const out: Scenario[] = [{ ...base }];
  for (const d of dims) {
    const key = String(d.key);
    if (d.kind === 'flag') { out.push({ ...base, [key]: true }); continue; }
    for (const v of db.rows('permutation_values', { dimension_id: d.id }).slice(1)) {
      out.push({ ...base, [key]: String(v.label) });
    }
  }
  return out;
}

function describe(s: Scenario): string {
  const bits = Object.entries(s)
    .filter(([, v]) => v !== false && v !== null && v !== '')
    .slice(0, 4)
    .map(([k, v]) => `${k.replace(/_/g, ' ')} ${v === true ? 'yes' : String(v)}`);
  return bits.join(', ');
}
