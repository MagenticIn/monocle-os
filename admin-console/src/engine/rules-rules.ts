/* The condition language's own validator rules.

   Four separately-designed condition tables were merged into one — the design
   is explicit that "field visibility and Needs List rules point at the same
   condition language" — and these are the checks that keep the one language
   coherent once an administrator can edit it. */

import type { Finding, Rule } from './validator.ts';

const find = (
  code: string, severity: 'error' | 'warning', entityType: string,
  entityId: string | null, key: string, path: string, message: string,
): Finding => ({ code, severity, entityType, entityId, entityKey: key, path, message });

/* A condition is a tree. A node whose parent is gone, or a tree with no root,
   is a rule that will evaluate to something nobody intended. */
const conditionShape: Rule = {
  code: 'condition_shape', severity: 'error', step: 'P5',
  about: 'Every condition is one tree, with a root and no stranded clauses',
  run(db, versionId) {
    const out: Finding[] = [];
    for (const c of db.rows('conditions', { workflow_version_id: versionId })) {
      if (c.active === false) continue;
      const nodes = db.rows('condition_nodes', { condition_id: c.id });
      const key = String(c.key);
      const path = `conditions.${key}`;

      if (!nodes.length) {
        out.push(find('condition_without_clauses', 'warning', 'conditions', String(c.id), key, path,
          `${String(c.label)} has no clauses, so it is always true. Anything it guards is unguarded.`));
        continue;
      }
      const ids = new Set(nodes.map(n => String(n.id)));
      const root = nodes.find(n => String(n.id) === String(c.root_node_id)) ?? nodes.find(n => !n.parent_id);
      if (!root) {
        out.push(find('condition_without_root', 'error', 'conditions', String(c.id), key, path,
          `${String(c.label)} has ${nodes.length} clauses and no root, so nothing knows where to start.`));
      }
      for (const n of nodes) {
        if (!n.parent_id) continue;
        if (ids.has(String(n.parent_id))) continue;
        out.push(find('condition_node_stranded', 'error', 'condition_nodes', String(n.id),
          String(n.node_type), path,
          `A ${String(n.node_type)} clause in ${String(c.label)} hangs off a clause that is gone.`));
      }
      const max = Number(c.max_nodes ?? 256);
      if (nodes.length > max) {
        out.push(find('condition_too_large', 'error', 'conditions', String(c.id), key, path,
          `${String(c.label)} has ${nodes.length} clauses and a ceiling of ${max}. The ceiling is there so one condition cannot quietly become a program.`));
      }
    }
    return out;
  },
};

/* "A condition naming a field this draft deleted" — the design's own example of
   what the validator has to catch before a publish. */
const conditionReferences: Rule = {
  code: 'condition_references', severity: 'error', step: 'P5',
  about: 'Every clause names a variable, and every variable still resolves',
  run(db, versionId) {
    const out: Finding[] = [];
    /* A variable is matched to a field by KEY, not by id.

       `condition_variables` has no `workflow_version_id` and carries
       UNIQUE (key), so it is global — and it also carries
       `field_definition_id`, which points at a field that is versioned. The two
       cannot both be true: the moment a version is cloned, every variable in
       the shared list points at the ORIGINAL version's field, and every
       condition in the new draft would read a field "this draft no longer has".

       Resolving by key is what a real implementation would have to do, and the
       gap is recorded on the Audit screen rather than papered over. */
    const byId = new Map(
      db.rows('field_definitions').map(f => [String(f.id), f]),
    );
    const keysHere = new Set(
      db.rows('field_definitions', { workflow_version_id: versionId })
        .filter(f => f.active !== false).map(f => String(f.key)),
    );
    const variables = new Map(db.rows('condition_variables').map(v => [String(v.id), v]));

    for (const c of db.rows('conditions', { workflow_version_id: versionId })) {
      if (c.active === false) continue;
      for (const n of db.rows('condition_nodes', { condition_id: c.id })) {
        if (String(n.node_type) !== 'compare') continue;
        const key = String(c.key);
        const path = `conditions.${key}`;
        const variable = n.variable_id ? variables.get(String(n.variable_id)) : undefined;
        if (!variable) {
          out.push(find('condition_clause_without_variable', 'error', 'condition_nodes', String(n.id),
            key, path, `A clause in ${String(c.label)} compares nothing to ${fmt(n.value_json)}.`));
          continue;
        }
        if (variable.active === false) {
          out.push(find('condition_variable_retired', 'error', 'condition_nodes', String(n.id),
            String(variable.key), path,
            `${String(c.label)} reads ${String(variable.label)}, which is retired.`));
        }
        if (variable.field_definition_id) {
          const named = byId.get(String(variable.field_definition_id));
          const key = String(named?.key ?? variable.key);
          if (!keysHere.has(key)) {
            out.push(find('condition_names_deleted_field', 'error', 'condition_variables',
              String(variable.id), String(variable.key), path,
              `${String(c.label)} reads ${String(variable.label)}, which is a field this draft no longer has. The rule cannot evaluate, and nothing on the matrix says so.`));
          }
        }
      }
    }
    return out;
  },
};

/* A blocking gate the client can hit needs wording the client can read.
   "Findings never go to the client" is the reason this is a warning rather than
   an error — some refusals correctly have no client wording at all. */
const gateWording: Rule = {
  code: 'gate_wording', severity: 'warning', step: 'P5',
  about: 'A refusal is explained in the audience’s own words',
  run(db, versionId) {
    const out: Finding[] = [];
    const messages = db.rows('condition_messages');
    for (const g of db.rows('gate_definitions', { workflow_version_id: versionId })) {
      if (g.active === false) continue;
      if (!g.condition_id) {
        out.push(find('gate_without_condition', 'error', 'gate_definitions', String(g.id),
          String(g.key), `gate_definitions.${String(g.key)}`,
          `${String(g.label)} guards ${String(g.guarded_ref)} and has no condition, so it lets everything through.`));
        continue;
      }
      const condition = db.rows('conditions', { id: g.condition_id })[0];
      if (!condition) continue;
      const own = messages.filter(m => String(m.condition_id) === String(condition.id));
      if (!own.some(m => String(m.audience) === 'staff') && !condition.default_message) {
        out.push(find('gate_without_staff_wording', 'error', 'conditions', String(condition.id),
          String(g.key), `conditions.${String(condition.key)}`,
          `${String(g.label)} refuses without saying why. The record insists the platform names what is unmet.`));
      }
      /* Which clauses are missing the client's wording, when the gate has any. */
      if (!own.some(m => String(m.audience) === 'borrower')) continue;
      const nodes = db.rows('condition_nodes', { condition_id: condition.id })
        .filter(n => String(n.node_type) === 'compare');
      const silent = nodes.filter(n =>
        !messages.some(m => String(m.condition_node_id) === String(n.id) && String(m.audience) === 'borrower'));
      if (!silent.length) continue;
      out.push(find('clause_without_client_wording', 'warning', 'conditions', String(condition.id),
        String(g.key), `condition_messages.${String(condition.key)}`,
        `${String(g.label)} is explained to the borrower, but ${silent.length} of its ${nodes.length} clauses are not. Those clauses say nothing to the client rather than saying the staff sentence — which is right, and is also a gap.`));
    }
    return out;
  },
};

const overridePolicies: Rule = {
  code: 'override_policies', severity: 'error', step: 'P5',
  about: 'An override names who may grant it and demands a reason',
  run(db) {
    const out: Finding[] = [];
    const roles = new Map(db.rows('roles').map(r => [String(r.id), r]));
    for (const p of db.rows('override_policies')) {
      if (p.active === false) continue;
      const allowed = Array.isArray(p.allowed_role_ids) ? p.allowed_role_ids.map(String) : [];
      const missing = allowed.filter(id => !roles.has(id) || roles.get(id)!.active === false);
      if (missing.length) {
        out.push(find('override_policy_names_missing_role', 'error', 'override_policies', String(p.id),
          String(p.key), `override_policies.${String(p.key)}`,
          `${String(p.label)} may be granted by ${missing.length} role${missing.length === 1 ? '' : 's'} that no longer exist. An array cannot carry a foreign key, which is why this is checked rather than enforced.`));
      }
      if (p.reason_required === true && Number(p.reason_min_length ?? 0) < 3) {
        out.push(find('override_reason_too_short', 'warning', 'override_policies', String(p.id),
          String(p.key), `override_policies.${String(p.key)}`,
          `${String(p.label)} requires a reason but accepts one of ${String(p.reason_min_length)} characters. "ok" is not a reason.`));
      }
    }
    return out;
  },
};

/* A condition nothing points at is not wrong, but it is almost always a leftover
   from an edit — and it is the thing an administrator most often cannot find. */
const unusedConditions: Rule = {
  code: 'unused_conditions', severity: 'warning', step: 'P5',
  about: 'Every condition is used by something',
  run(db, versionId) {
    const used = new Set<string>();
    const note = (v: unknown): void => { if (v) used.add(String(v)); };
    for (const table of ['field_definitions', 'field_groups', 'tabs', 'permission_grants', 'gate_definitions']) {
      const meta = db.table(table);
      if (!meta) continue;
      const rows = meta.columns.some(c => c.name === 'workflow_version_id')
        ? db.rows(table, { workflow_version_id: versionId })
        : db.rows(table);
      for (const r of rows) note(r.condition_id);
    }
    for (const n of db.rows('condition_nodes')) note(n.ref_condition_id);
    for (const r of db.rows('option_values')) note(r.condition_id);
    /* A Needs List rule names its condition inside a jsonb column, because
       `needs_rules` has no column for it — its own note points the evaluator at
       `needs_rule_conditions`, which the consolidation merged away. Looking
       only at `condition_id` columns would report every one of these as
       unused, which is how this rule found the gap. */
    for (const r of db.rows('needs_rules')) {
      note((r.condition as { condition_id?: string } | null)?.condition_id);
    }

    return db.rows('conditions', { workflow_version_id: versionId })
      .filter(c => c.active !== false && !used.has(String(c.id)) && String(c.purpose) !== 'row_scope')
      .map(c => find('condition_unused', 'warning', 'conditions', String(c.id), String(c.key),
        `conditions.${String(c.key)}`,
        `Nothing uses ${String(c.label)}. It evaluates for nobody.`));
  },
};

const fmt = (v: unknown): string => (v === null || v === undefined ? 'nothing' : JSON.stringify(v));

export const RULE_RULES: Rule[] = [
  conditionShape, conditionReferences, gateWording, overridePolicies, unusedConditions,
];
