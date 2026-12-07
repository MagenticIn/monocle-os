/* The permission explorer.

   *"Why can I not see this?"* is the question the whole access layer exists to
   answer, and the design is specific about what a good answer contains: the
   grant that won, **and the grant it beat**. A screen that says "hidden" has
   not answered anything.

   It also answers the design's own hardest case honestly: when nothing reaches
   a field, it says **deny by default** — because the floor is a row rather than
   an absence — instead of showing an empty panel. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { useTourCommands } from '../lib/tour.tsx';
import { buildIndex, resolve, resolveAction, type ResolveContext } from '../engine/resolver.ts';
import { runPolicyTests } from '../engine/rbac-rules.ts';
import { conditionToText } from '../engine/conditions.ts';
import { Stat } from './SchemaBrowser.tsx';
import type { Row } from '../db/types.ts';

export function PermissionExplorer() {
  const { db, version, versionId } = useApp();
  const index = useMemo(() => buildIndex(db, versionId), [db, version, versionId]);

  const roles = useMemo(
    () => db.rows('roles').filter(r => r.active !== false).sort((a, b) => Number(a.rank) - Number(b.rank)),
    [db, version],
  );
  const fields = useMemo(
    () => index.resources.filter(r => String(r.kind) === 'field')
      .sort((a, b) => String(a.path).localeCompare(String(b.path))),
    [index],
  );
  const actions = useMemo(
    () => db.rows('permission_actions').sort((a, b) => String(a.name).localeCompare(String(b.name))),
    [db, version],
  );
  const definitions = useMemo(() => db.rows('workflow_definitions'), [db, version]);
  const current = db.rows('workflow_versions', { id: versionId })[0];

  const [roleKey, setRoleKey] = useState('client_management');
  const [stageId, setStageId] = useState(() => String(index.stages[0]?.id ?? ''));
  const [resourceId, setResourceId] = useState(() => String(fields[0]?.id ?? ''));
  const [actionKey, setActionKey] = useState('remove_needs_item');
  const [mode, setMode] = useState<'field' | 'action'>('field');

  const stage = index.stages.find(s => String(s.id) === stageId) ?? index.stages[0];
  const ctx: ResolveContext = {
    scenario: {}, role: roleKey, roleKey,
    stageId: stage ? String(stage.id) : null,
    stageOrdinal: stage ? Number(stage.ordinal) : 1,
  };

  const answer = mode === 'field' && resourceId ? resolve(db, index, resourceId, ctx) : null;
  const action = actions.find(a => String(a.key) === actionKey);
  const actionAnswer = mode === 'action' && action ? resolveAction(db, index, String(action.id), ctx, versionId) : null;
  const role = roles.find(r => String(r.key) === roleKey);
  const scope = role ? scopeOf(db, versionId, role) : null;
  const policy = useMemo(() => runPolicyTests(db, versionId), [db, version, versionId]);

  /* The tour sets three dropdowns at once. Doing it with synthesised keystrokes
     would be slow to watch and would break the first time one moved. */
  useTourCommands({
    'access.explain': (args) => {
      const a = args as { role?: string; field?: string; stage?: string };
      setMode('field');
      if (a.role) setRoleKey(a.role);
      if (a.stage) {
        const hit = index.stages.find(s => String(s.key) === a.stage);
        if (hit) setStageId(String(hit.id));
      }
      if (a.field) {
        const hit = fields.find(f => String(f.path).endsWith(a.field!) || String(f.key) === a.field);
        if (hit) setResourceId(String(hit.id));
      }
    },
  });

  return (
    <div className="pane" style={{ maxWidth: 1240 }}>

      <div className="row" style={{ marginBottom: 14, flexWrap: 'wrap' }} data-tour="explain-controls">
        <button className={`btn ${mode === 'field' ? 'primary' : ''}`} onClick={() => setMode('field')}>A field</button>
        <button className={`btn ${mode === 'action' ? 'primary' : ''}`} onClick={() => setMode('action')}>An action</button>
        <select className="control" value={roleKey} onChange={e => setRoleKey(e.target.value)}>
          {roles.map(r => <option key={String(r.id)} value={String(r.key)}>{String(r.name)}</option>)}
        </select>
        <select className="control" value={stageId} onChange={e => setStageId(e.target.value)}>
          {index.stages.map(s => <option key={String(s.id)} value={String(s.id)}>{String(s.name)}</option>)}
        </select>
        {mode === 'field' ? (
          <select className="control" style={{ minWidth: 260 }} value={resourceId} onChange={e => setResourceId(e.target.value)}>
            {fields.map(f => <option key={String(f.id)} value={String(f.id)}>{String(f.label)} — {String(f.path).split('.').slice(1, 3).join(' · ')}</option>)}
          </select>
        ) : (
          <select className="control" style={{ minWidth: 220 }} value={actionKey} onChange={e => setActionKey(e.target.value)}>
            {actions.map(a => <option key={String(a.id)} value={String(a.key)}>{String(a.name)}</option>)}
          </select>
        )}
        <span className="small muted">
          under {String(definitions.find(d => String(d.id) === String(current?.workflow_definition_id))?.name ?? '')} v{String(current?.version)}
        </span>
      </div>

      {answer && (
        <>
          <div
            className={`verdict ${answer.effect === 'hidden' ? 'fail' : answer.effect === 'read' ? 'pass_with_warnings' : 'pass'}`}
            data-tour="explain-verdict"
          >
            <div>
              <div className="big">{answer.effect}</div>
              <div className="small">{answer.note}</div>
            </div>
            <span className="grow" />
            {answer.reason === 'default' && <span className="chip warn">deny by default</span>}
            {answer.sealedAt && <span className="chip bad">sealed at {String(answer.sealedAt.label)}</span>}
          </div>

          <div className="cards">
            <Stat n={answer.chain.length} k="grants that could apply" />
            <Stat n={answer.chain.filter(c => c.applies).length} k="that did" />
            <Stat n={answer.depth < 0 ? '—' : answer.depth} k="depth of the winner" sub="deeper beats shallower" />
            <Stat n={answer.rowScope ? 'yes' : 'no'} k="row scope" sub={answer.rowScope ? 'compiled into the WHERE' : 'checked per row'} />
          </div>

          <h2 data-tour="explain-chain">The chain</h2>
          <p className="small muted" style={{ margin: '2px 0 8px' }}>
            Deeper first; then the narrower subject; then a stage-scoped grant over an unscoped
            one; then the author's priority; then the more restrictive.
          </p>
          {answer.chain.map((c, i) => {
            const won = c === answer.winner;
            const beat = c === answer.beaten;
            return (
              <div className={`chainrow ${won ? 'won' : beat ? 'beat' : ''}`} key={`${String(c.grant.id)}-${i}`}>
                <span className="verdict">
                  {won ? 'won' : beat ? 'beaten' : c.applies ? 'applied' : 'no'}
                </span>
                <div>
                  <strong>{String(c.grant.effect)}</strong>
                  {' on '}
                  <span className="mono">{String(c.at.kind)} · {String(c.at.label)}</span>
                  <span className="muted"> · depth {c.depth}</span>
                  {c.grant.stage_scope !== 'any' && <span className="muted"> · {String(c.grant.stage_scope)} a stage</span>}
                  {c.grant.is_assumption === true && <span className="tag assumed" style={{ marginLeft: 6 }}>assumed</span>}
                  {c.why && <div className="small muted">{c.why}</div>}
                  {c.grant.reason !== null && c.grant.reason !== undefined && (
                    <div className="small muted">{String(c.grant.reason)}</div>
                  )}
                  {c.grant.condition_id !== null && c.grant.condition_id !== undefined && (
                    <div className="small mono muted">{conditionToText(db, String(c.grant.condition_id))}</div>
                  )}
                </div>
              </div>
            );
          })}
        </>
      )}

      {actionAnswer && (
        <>
          <div className={`verdict ${actionAnswer.effect === 'allow' ? 'pass' : 'fail'}`}>
            <div>
              <div className="big">{actionAnswer.effect}</div>
              <div className="small">{actionAnswer.note}</div>
            </div>
            <span className="grow" />
            {actionAnswer.gate && <span className="chip warn">gated</span>}
          </div>
          {action && (
            <p className="small dim">
              {String(action.name)} refuses with <code>{String(action.refusal_code)}</code>.{' '}
              {String(action.key) === 'remove_needs_item'
                ? 'D-013: "I don’t want a button… it’s distracting." A CM gets 403 by design.'
                : String(action.source_note ?? '')}
            </p>
          )}
        </>
      )}

      <hr className="rule" />
      <h2>{String(role?.name ?? '')} — the row scope</h2>
      <p className="small muted" style={{ margin: '2px 0 8px' }}>
        Not what this role may see on one loan, but which loans it sees at all. The design is
        pointed about it: compiled into the list query's <code>WHERE</code> clause rather than
        filtered after the fact.
      </p>
      {scope ? <pre className="scopebox">{scope}</pre> : <p className="small dim">Every loan.</p>}

      <hr className="rule" />
      <h2>Policy tests</h2>
      <p className="small muted" style={{ margin: '2px 0 8px' }}>
        Assertions in the client's own terms. A publish is refused while any <code>must_pass</code>
        test fails, so a matrix edit that breaks a rule the record already settled cannot reach
        production.
      </p>
      {policy.map(p => (
        <div className="find" key={String(p.test.id)}>
          <span className={`sev ${p.passed ? 'warning' : 'error'}`} style={p.passed ? { color: 'var(--good-ink)' } : undefined}>
            {p.passed ? 'pass' : 'fail'}
          </span>
          <div>
            <div>{String(p.test.name)}</div>
            <div className="small muted">
              expected <strong>{p.expected}</strong>, got <strong>{p.got}</strong>
              {' · '}{String(p.test.source_note)}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** The compiled WHERE fragment, from the condition the role's grant carries. */
function scopeOf(db: Db, versionId: string, role: Row): string | null {
  const grant = db.rows('permission_grants', { workflow_version_id: versionId })
    .find(g => String(g.role_id) === String(role.id) && g.row_scope === true && g.condition_id);
  if (!grant) return null;
  const condition = db.rows('conditions', { id: grant.condition_id })[0];
  const ast = condition?.compiled_ast as { where?: string } | undefined;
  if (!ast?.where) return null;
  return `SELECT … FROM loans l\n WHERE ${ast.where}`;
}

type Db = ReturnType<typeof useApp>['db'];
