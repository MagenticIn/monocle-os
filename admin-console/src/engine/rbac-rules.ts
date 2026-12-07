/* The permission matrix's validator rules, and the policy tests.

   `permission_policy_tests` gates the publish with assertions in the client's
   own terms — *"a client manager cannot remove a Needs List item"* — so a matrix
   edit that breaks a rule the record already settled cannot reach production.
   That is a different kind of check from the rest of the validator: the others
   ask whether the configuration is coherent, and these ask whether it still
   does what the client said. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';
import type { Finding, Rule } from './validator.ts';
import { buildIndex, resolve, resolveAction, type ResolveContext } from './resolver.ts';

const find = (
  code: string, severity: 'error' | 'warning', entityType: string,
  entityId: string | null, key: string, path: string, message: string,
): Finding => ({ code, severity, entityType, entityId, entityKey: key, path, message });

/* The design's own second seeded finding: "permission grant #118 names the role
   internal_pre_approval_reviewer, which this draft deleted." A role cannot in
   fact be deleted — the foreign key refuses it while a grant points at it — so
   the way it happens is deactivation, and the effect is the same: the grant
   stops resolving and nobody notices. */
const orphanGrants: Rule = {
  code: 'orphan_grants', severity: 'error', step: 'P4',
  about: 'Every grant names a role, a resource and an action that still resolve',
  run(db, versionId) {
    const out: Finding[] = [];
    const roles = new Map(db.rows('roles').map(r => [String(r.id), r]));
    const resources = new Map(db.rows('permission_resources').map(r => [String(r.id), r]));
    const actions = new Map(db.rows('permission_actions').map(r => [String(r.id), r]));

    for (const g of db.rows('permission_grants', { workflow_version_id: versionId })) {
      if (g.active === false) continue;
      const id = String(g.id);
      const role = g.role_id ? roles.get(String(g.role_id)) : undefined;
      if (g.role_id && (!role || role.active === false)) {
        out.push(find('orphan_grant', 'error', 'permission_grants', id,
          String(role?.key ?? g.role_id), 'permission_grants.role_id',
          `A grant names the role ${String(role?.name ?? g.role_id)}, which is ${role ? 'retired' : 'gone'}. It grants nothing to anybody, and nothing says so on the matrix.`));
      }
      const resource = resources.get(String(g.resource_id));
      if (!resource || resource.active === false) {
        out.push(find('orphan_grant', 'error', 'permission_grants', id,
          String(resource?.key ?? g.resource_id), 'permission_grants.resource_id',
          `A grant is written against ${String(resource?.label ?? 'a resource')} that is ${resource ? 'retired' : 'gone'}.`));
      }
      if (g.action_id) {
        const action = actions.get(String(g.action_id));
        if (!action || action.active === false) {
          out.push(find('orphan_grant', 'error', 'permission_grants', id,
            String(action?.key ?? g.action_id), 'permission_grants.action_id',
            `A grant names the action ${String(action?.name ?? g.action_id)}, which is ${action ? 'retired' : 'gone'}.`));
        }
      }
    }
    return out;
  },
};

/* "A publish that would produce a row with effect 'edit' or 'allow' on a
   resource marked is_sensitive, for a role with no explicit grant, is refused."
   The design states it as a rule on the materialization; it is checked here
   against the authored grants, which is where it can still be fixed. */
const sensitiveResources: Rule = {
  code: 'sensitive_resources', severity: 'error', step: 'P4',
  about: 'Nothing writes to a sensitive field by inheriting a grant from above',
  run(db, versionId) {
    const out: Finding[] = [];
    const index = buildIndex(db, versionId);
    const sensitive = index.resources.filter(r => r.is_sensitive === true && r.active !== false);
    if (!sensitive.length) return out;
    const roles = db.rows('roles').filter(r => r.active !== false);

    for (const resource of sensitive) {
      const own = index.grantsByResource.get(String(resource.id)) ?? [];
      for (const role of roles) {
        const ctx: ResolveContext = {
          scenario: {}, role: String(role.key), roleKey: String(role.key),
          stageId: null, stageOrdinal: 1,
        };
        const r = resolve(db, index, String(resource.id), ctx);
        if (r.effect !== 'edit' && r.effect !== 'required') continue;
        const explicit = own.some(g => String(g.role_id) === String(role.id));
        if (explicit) continue;
        out.push(find('sensitive_resource_inherited', 'error', 'permission_grants',
          r.winner ? String(r.winner.grant.id) : null, String(resource.key),
          `permission_resources.${String(resource.key)}`,
          `${String(role.name)} can edit ${String(resource.label)}, which is marked sensitive, from a grant written ${r.winner ? `on ${String(r.winner.at.label)}` : 'somewhere above it'}. A sensitive resource is sealed — it needs a grant of its own or none at all.`));
      }
    }
    return out;
  },
};

/* A test that names something that is not there passes for the wrong reason,
   which is worse than failing. */
const policyTestsResolve: Rule = {
  code: 'policy_tests_resolve', severity: 'warning', step: 'P4',
  about: 'Every policy test names something that exists',
  run(db, versionId) {
    const out: Finding[] = [];
    const resources = new Set(db.rows('permission_resources').map(r => String(r.key)));
    const actions = new Set(db.rows('permission_actions').map(r => String(r.key)));
    const roles = new Set(db.rows('roles').map(r => String(r.key)));
    for (const t of db.rows('permission_policy_tests')) {
      if (t.active === false) continue;
      const named = Array.isArray(t.principal_role_keys) ? t.principal_role_keys.map(String) : [];
      for (const r of named) {
        if (roles.has(r)) continue;
        out.push(find('policy_test_names_nothing', 'warning', 'permission_policy_tests', String(t.id),
          String(t.key), 'permission_policy_tests.principal_role_keys',
          `"${String(t.name)}" is about a role called ${r}, which does not exist. The test would pass for the wrong reason.`));
      }
      if (t.resource_key && !resources.has(String(t.resource_key))) {
        out.push(find('policy_test_names_nothing', 'warning', 'permission_policy_tests', String(t.id),
          String(t.key), 'permission_policy_tests.resource_key',
          `"${String(t.name)}" reaches for ${String(t.resource_key)}, which is not a resource in this workflow.`));
      }
      if (t.action_key && !actions.has(String(t.action_key))) {
        out.push(find('policy_test_names_nothing', 'warning', 'permission_policy_tests', String(t.id),
          String(t.key), 'permission_policy_tests.action_key',
          `"${String(t.name)}" tries ${String(t.action_key)}, which is not an action in this workflow.`));
      }
    }
    void versionId;
    return out;
  },
};

/* ── Running the tests ─────────────────────────────────────────────────────── */

export interface PolicyResult {
  test: Row;
  passed: boolean;
  got: string;
  expected: string;
  note: string;
}

export function runPolicyTests(db: Db, versionId: string): PolicyResult[] {
  const index = buildIndex(db, versionId);
  const out: PolicyResult[] = [];

  for (const test of db.rows('permission_policy_tests')) {
    if (test.active === false) continue;
    const roleKeys = Array.isArray(test.principal_role_keys) ? test.principal_role_keys.map(String) : [];
    const expected = String(test.expect_effect);

    /* Several roles, when the test is about a person accumulating access from
       two of them — so the most permissive answer is the one to check. */
    let got = 'hidden';
    let note = '';
    for (const roleKey of roleKeys) {
      const ctx: ResolveContext = {
        scenario: (test.loan_fixture as Record<string, unknown>) ?? {},
        role: roleKey, roleKey, stageId: null, stageOrdinal: 4,
      };
      if (test.action_key) {
        const action = db.rows('permission_actions').find(a => String(a.key) === String(test.action_key));
        if (!action) { note = `The action ${String(test.action_key)} does not exist.`; got = 'deny'; continue; }
        const r = resolveAction(db, index, String(action.id), ctx, versionId);
        if (r.effect === 'allow') { got = 'allow'; note = r.note; } else if (got !== 'allow') { got = 'deny'; note = r.note; }
      } else if (test.resource_key) {
        const resource = index.resources.find(x => String(x.key) === String(test.resource_key));
        if (!resource) { note = `The resource ${String(test.resource_key)} does not exist.`; continue; }
        const r = resolve(db, index, String(resource.id), ctx);
        if ((RANKING[r.effect] ?? 0) > (RANKING[got] ?? 0)) { got = r.effect; note = r.note; }
        else if (!note) note = r.note;
      }
    }
    out.push({ test, passed: got === expected, got, expected, note });
  }
  return out;
}

const RANKING: Record<string, number> = { hidden: 0, deny: 0, read: 1, allow: 1, edit: 2, required: 3 };

/* The publish gate. "A workflow version cannot move to state 'published' unless
   every active must_pass test for that workflow passed in the run recorded
   against it." */
const policyTestsPass: Rule = {
  code: 'policy_tests_pass', severity: 'error', step: 'P4',
  about: 'The rules the record already settled still hold',
  run(db, versionId) {
    return runPolicyTests(db, versionId)
      .filter(r => !r.passed && r.test.must_pass !== false)
      .map(r => find('policy_test_failed', 'error', 'permission_policy_tests', String(r.test.id),
        String(r.test.key), `permission_policy_tests.${String(r.test.key)}`,
        `"${String(r.test.name)}" — expected ${r.expected}, got ${r.got}. ${r.note} This is a rule the record already settled; a matrix edit that breaks it cannot reach production.`));
  },
};

export const RBAC_RULES: Rule[] = [
  orphanGrants, sensitiveResources, policyTestsResolve, policyTestsPass,
];
