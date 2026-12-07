/* The permission matrix — admin_surfaces.key = permission_matrix.

   The design calls this its own centre, and the reason is Property 2: one grant
   table answers "field X, in group G, at stage S, in workflow W, for role R →
   hidden, read, edit or required", and the same table answers the action
   question. Both axes — role AND stage — in one table.

   The matrix is impossible to reason about as a list of rows and obvious as a
   grid, which is the whole argument for the screen. Rows are the resource tree;
   columns are role × stage. A cell cycles hidden → read → edit → required.

   **Every assumed grant renders as an assumption** — hatched, with its reason
   on hover. That is not decoration. Dan still owes the stage axis of this
   matrix, and an assumption that looks like a fact is worse than a gap. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { useCommit, useEditable, SealedBanner } from '../lib/edit.tsx';
import { buildIndex, resolve, RANK, type ResolveContext, type Resolution } from '../engine/resolver.ts';
import { expand, isStale } from '../engine/expander.ts';
import { runPolicyTests } from '../engine/rbac-rules.ts';
import { Stat } from './SchemaBrowser.tsx';
import type { Row } from '../db/types.ts';

const CYCLE = ['hidden', 'read', 'edit', 'required'] as const;

export function PermissionMatrix() {
  const { db, version, versionId, user } = useApp();
  const commit = useCommit();
  const { editable, reason } = useEditable();
  const canEdit = editable && user !== 'dan';

  const [stageFilter, setStageFilter] = useState<string>('all');
  const [tabFilter, setTabFilter] = useState<string>('');
  const [selected, setSelected] = useState<{ resource: string; role: string } | null>(null);
  const [expansion, setExpansion] = useState<ReturnType<typeof expand> | null>(null);

  const index = useMemo(() => buildIndex(db, versionId), [db, version, versionId]);
  const roles = useMemo(
    () => db.rows('roles').filter(r => r.active !== false).sort((a, b) => Number(a.rank) - Number(b.rank)),
    [db, version],
  );
  const stages = index.stages;
  const tabs = useMemo(
    () => db.rows('tabs', { workflow_version_id: versionId }).sort((a, b) => Number(a.ordinal) - Number(b.ordinal)),
    [db, version, versionId],
  );

  /* The tree, flattened: tab → group → field, in the order they render. */
  const rows = useMemo(() => {
    const out: { resource: Row; depth: number; kind: string }[] = [];
    const byParent = new Map<string, Row[]>();
    for (const r of index.resources) {
      const k = String(r.parent_id ?? '');
      byParent.set(k, [...(byParent.get(k) ?? []), r]);
    }
    const walk = (parent: Row): void => {
      for (const child of byParent.get(String(parent.id)) ?? []) {
        if (String(child.kind) === 'surface') continue;
        out.push({ resource: child, depth: Number(child.depth), kind: String(child.kind) });
        walk(child);
      }
    };
    const root = index.resources.find(r => String(r.kind) === 'workflow');
    if (root) walk(root);
    if (!tabFilter) return out;
    /* Keep the chosen tab's whole subtree. */
    const wanted = new Set<string>();
    const tab = out.find(x => x.kind === 'tab' && String(x.resource.key) === tabFilter);
    if (!tab) return out;
    const collect = (r: Row): void => {
      wanted.add(String(r.id));
      for (const c of byParent.get(String(r.id)) ?? []) collect(c);
    };
    collect(tab.resource);
    return out.filter(x => wanted.has(String(x.resource.id)));
  }, [index, tabFilter]);

  const shownStages = stageFilter === 'all' ? stages : stages.filter(s => String(s.id) === stageFilter);

  const cell = (resourceId: string, roleKey: string, stage: Row): Resolution => {
    const ctx: ResolveContext = {
      scenario: {}, role: roleKey, roleKey,
      stageId: String(stage.id), stageOrdinal: Number(stage.ordinal),
    };
    return resolve(db, index, resourceId, ctx);
  };

  /* One click is one commit, which is what makes ⌘Z work here. Writing a grant
     also writes its revision — "a permission change with no stated reason is
     refused, because this table is what a capital partner is shown". */
  const cycle = (resourceId: string, role: Row, stage: Row, current: Resolution): void => {
    const next = CYCLE[(CYCLE.indexOf(current.effect as typeof CYCLE[number]) + 1) % CYCLE.length];
    const own = (index.grantsByResource.get(resourceId) ?? [])
      .find(g => String(g.role_id) === String(role.id)
        && String(g.grant_kind) === 'field'
        && (stageFilter === 'all' ? g.stage_scope === 'any' : String(g.stage_id) === String(stage.id)));
    const resource = index.byId.get(resourceId);
    const label = `${String(role.name)} · ${String(resource?.label ?? '')} → ${next}`;

    commit(label, t => {
      if (own) {
        const before = { ...own };
        const after = t.update('permission_grants', db.keyOf('permission_grants', own), {
          effect: next, effect_rank: RANK[next],
          /* Touching an assumed grant makes it a decision. */
          is_assumption: false, updated_by: 'u-priya', updated_at: new Date().toISOString(),
        });
        if (after) {
          t.insert('permission_grant_revisions', {
            grant_id: own.id, workflow_version_id: versionId, change_kind: 'amended',
            before, after, actor_user_id: 'u-priya',
            reason: `Changed on the matrix from ${String(own.effect)} to ${next}`,
            occurred_at: new Date().toISOString(),
          });
        }
        return;
      }
      const made = t.insert('permission_grants', {
        workflow_version_id: versionId, grant_kind: 'field', subject_kind: 'role',
        role_id: role.id, action_id: null, resource_id: resourceId,
        stage_id: stageFilter === 'all' ? null : stage.id,
        stage_scope: stageFilter === 'all' ? 'any' : 'at',
        effect: next, effect_rank: RANK[next],
        row_scope: false, is_override: false, exempt_from_stage_downgrade: false,
        priority: 900, subject_specificity: 2,
        reason: 'Written on the matrix', source_note: 'Written on the matrix',
        is_assumption: false, active: true, created_by: 'u-priya',
      });
      if (made) {
        t.insert('permission_grant_revisions', {
          grant_id: made.id, workflow_version_id: versionId, change_kind: 'created',
          before: null, after: made, actor_user_id: 'u-priya',
          reason: `Written on the matrix as ${next}`, occurred_at: new Date().toISOString(),
        });
      }
    });
  };

  const grants = db.rows('permission_grants', { workflow_version_id: versionId });
  const assumed = grants.filter(g => g.is_assumption === true).length;
  const stale = isStale(db, versionId);
  const policy = useMemo(() => runPolicyTests(db, versionId), [db, version, versionId]);
  const failing = policy.filter(p => !p.passed).length;

  return (
    <div className="matrix">
      <div>
        <div className="topbar">
          <select className="control" value={tabFilter} onChange={e => setTabFilter(e.target.value)}>
            <option value="">every tab</option>
            {tabs.map(t => <option key={String(t.id)} value={String(t.key)}>{String(t.label)}</option>)}
          </select>
          <select className="control" value={stageFilter} onChange={e => setStageFilter(e.target.value)}>
            <option value="all">every stage (unscoped grants)</option>
            {stages.map(s => <option key={String(s.id)} value={String(s.id)}>{String(s.name)}</option>)}
          </select>
          <span className="grow" />
          <button
            className="btn primary"
            onClick={() => setExpansion(expand(db, versionId, { actor: 'u-priya' }))}
          >
            Expand
          </button>
          {expansion && (
            <span className="small muted tnum">
              {expansion.rows.toLocaleString()} rows · {expansion.ms.toFixed(0)}ms
            </span>
          )}
        </div>

        <div className="cards" style={{ margin: '12px 14px 4px' }}>
          <Stat n={grants.length} k="rules written" sub={`${grants.filter(g => g.grant_kind === 'field').length} field · ${grants.filter(g => g.grant_kind === 'action').length} action`} />
          <Stat
            n={expansion ? expansion.rows : db.count('effective_permissions')}
            k="answers worked out"
            sub={expansion ? `${expansion.ms.toFixed(0)}ms · ${roles.length}×${stages.length}×${index.resources.filter(r => r.kind === 'field').length}` : stale.stale ? 'not expanded yet' : 'current'}
          />
          <Stat n={assumed} k="not confirmed" sub="the client has not said" />
          <Stat n={`${policy.length - failing}/${policy.length}`} k="checks passing" sub={failing ? 'a publish would be refused' : 'all passing'} />
        </div>

        {!editable && <div style={{ padding: '0 14px' }}><SealedBanner reason={reason} /></div>}

        <p className="small muted" style={{ padding: '0 14px 8px' }}>
          Click a cell to cycle it: <strong>hidden → read-only → editable → required</strong>.
          Striped cells are ones nobody has confirmed.
          {stageFilter === 'all'
            ? ' Editing here writes an unscoped grant, which every stage then inherits.'
            : ' Editing here writes a grant scoped to that stage alone — which is the axis the record is missing.'}
        </p>
        <p className="small muted" style={{ padding: '0 14px 4px' }}>
          An edit here <strong>cannot be undone</strong> — the history keeps both answers.
          To change your mind, click the cell round again.
        </p>
        <p className="small muted tech" style={{ padding: '0 14px 10px' }}>
          Every edit also writes a <code>permission_grant_revisions</code> row, which is why
          an edit here <strong>cannot be undone</strong>: the revision holds a foreign key to
          the grant <code>ON DELETE RESTRICT</code>, so "grants are deactivated, never
          removed, and the history never dangles". Cycle the cell back instead — and that
          writes a second revision, which is the point.
        </p>
      </div>

      <div className="matrix-scroll">
        <table className="mx">
          <thead>
            <tr>
              <th className="rowhead" rowSpan={2}>Resource</th>
              {roles.map(r => (
                <th key={String(r.id)} colSpan={shownStages.length} className="rolecol" title={String(r.description ?? '')}>
                  {String(r.name)}
                  {r.is_assumption === true && <span className="tag assumed" style={{ marginLeft: 4 }}>new</span>}
                </th>
              ))}
            </tr>
            <tr>
              {roles.flatMap(r => shownStages.map((s, i) => (
                <th key={`${String(r.id)}-${String(s.id)}`} className={i === 0 ? 'rolecol' : ''}>
                  {shownStages.length === 1 ? String(s.name).slice(0, 8) : String(s.short_name ?? s.name).slice(0, 3)}
                </th>
              )))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ resource, kind }) => (
              <tr key={String(resource.id)} className={kind === 'tab' ? 'depth-tab' : ''}>
                <th className={`rowhead ${kind}`} title={String(resource.path)}>
                  {String(resource.label)}
                  {resource.is_sensitive === true && <span className="tag restricted" style={{ marginLeft: 5 }}>sealed</span>}
                </th>
                {roles.flatMap(role => shownStages.map((stage, i) => {
                  const r = cell(String(resource.id), String(role.key), stage);
                  const isAssumed = r.winner?.grant.is_assumption === true;
                  const on = selected?.resource === String(resource.id) && selected.role === String(role.key);
                  return (
                    <td
                      key={`${String(resource.id)}-${String(role.id)}-${String(stage.id)}`}
                      className={`cell ${isAssumed ? 'assumed' : ''} ${on ? 'on' : ''} ${i === 0 ? 'rolecol' : ''}`}
                      title={`${String(role.name)} · ${String(stage.name)} — ${r.note}`}
                    >
                      <button
                        className={`e-${r.effect}`}
                        onClick={() => {
                          setSelected({ resource: String(resource.id), role: String(role.key) });
                          if (canEdit) cycle(String(resource.id), role, stage, r);
                        }}
                      >
                        {r.effect === 'hidden' ? '·' : r.effect.slice(0, 1)}
                      </button>
                    </td>
                  );
                }))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
