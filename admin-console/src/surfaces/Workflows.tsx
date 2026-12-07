/* Workflows — admin_surfaces.key = workflow_builder.

   Definitions, their versions, and the one operation that makes every later
   change safe: cloning a published version into a draft. The clone is the path
   that touches every table at once, so it is also the path that would produce a
   cross-version reference if the keys were not composite. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { useCommit, EditableText, EditableBool, Field } from '../lib/edit.tsx';
import { Stat } from './SchemaBrowser.tsx';
import { diffVersions } from '../engine/diff.ts';
import { copyVersion, relinkVersion } from '../engine/clone.ts';
import type { Row } from '../db/types.ts';

export function Workflows({ go }: { go(v: string): void }) {
  const { db, version, versionId, setVersionId, seeded, user } = useApp();
  const commit = useCommit();
  const [selected, setSelected] = useState<string | null>(null);

  const definitions = useMemo(() => db.rows('workflow_definitions'), [db, version]);
  const current = db.rows('workflow_versions', { id: versionId })[0];
  const definitionId = selected ?? String(current?.workflow_definition_id ?? definitions[0]?.id ?? '');
  const definition = definitions.find(d => String(d.id) === definitionId);
  const versions = useMemo(
    () => db.rows('workflow_versions', { workflow_definition_id: definitionId })
      .sort((a, b) => Number(b.version) - Number(a.version)),
    [db, version, definitionId],
  );
  const canEdit = user !== 'dan';

  const clone = (from: Row): void => {
    const next = Math.max(...versions.map(v => Number(v.version))) + 1;
    let newId = '';
    const ok = commit(`Clone v${String(from.version)} → v${next} draft`, t => {
      const v2 = t.insert('workflow_versions', {
        workflow_definition_id: from.workflow_definition_id,
        version: next, status: 'draft',
        label: `Draft — cloned from v${String(from.version)}`,
        cloned_from_version_id: from.id, created_by: 'u-priya',
      });
      if (!v2) return;
      newId = String(v2.id);
      const map = copyVersion(db, t, String(from.id), newId);
      relinkVersion(db, t, map, String(from.id));
    });
    if (ok && newId) setVersionId(newId);
  };

  const retire = (v: Row): void => {
    commit(`Retire v${String(v.version)}`, t => {
      t.update('workflow_versions', db.keyOf('workflow_versions', v), {
        status: 'retired', retired_at: new Date().toISOString(),
        retired_by: 'u-priya', retire_reason: 'Retired from the Workflows screen',
      });
    });
  };

  const published = versions.find(v => v.status === 'published');
  const draft = versions.find(v => v.status === 'draft');
  const drift = published && draft ? diffVersions(db, String(published.id), String(draft.id)) : null;

  return (
    <div className="pane">

      <div className="cards">
        <Stat n={definitions.length} k="processes" sub={`${definitions.filter(d => d.is_default).length} is the fallback`} />
        <Stat n={db.count('workflow_versions')} k="versions" sub={`${db.rows('workflow_versions').filter(v => v.status === 'published').length} live`} />
        <Stat n={db.count('workflow_selectors')} k="ways a loan is routed" sub={`${db.count('workflow_selector_terms')} conditions`} />
        <Stat n={db.count('loan_workflow_bindings')} k="loans pinned to a version" />
      </div>

      <table className="grid">
        <thead>
          <tr>
            <th>Process</th><th style={{ width: 150 }} className="tech">Key</th>
            <th style={{ width: 90 }}>Fallback</th><th style={{ width: 90 }}>Versions</th><th></th>
          </tr>
        </thead>
        <tbody>
          {definitions.map(d => (
            <tr key={String(d.id)} style={String(d.id) === definitionId ? { background: 'var(--accent-wash)' } : undefined}>
              <td>
                <EditableText
                  value={String(d.name)} disabled={!canEdit}
                  title={canEdit ? undefined : 'Dan holds read only'}
                  onSave={name => commit(`Rename ${String(d.name)}`, t => {
                    t.update('workflow_definitions', db.keyOf('workflow_definitions', d), { name });
                  })}
                />
                <div className="small muted" style={{ paddingLeft: 6 }}>{String(d.description ?? '')}</div>
              </td>
              <td className="tech">
                <EditableText
                  mono value={String(d.key)} disabled={!canEdit}
                  onSave={key => commit(`Rekey ${String(d.name)}`, t => {
                    t.update('workflow_definitions', db.keyOf('workflow_definitions', d), { key });
                  })}
                />
              </td>
              <td>
                <EditableBool
                  value={d.is_default === true} disabled={!canEdit}
                  onSave={on => commit(`${on ? 'Make' : 'Unmake'} ${String(d.name)} the fallback`, t => {
                    t.update('workflow_definitions', db.keyOf('workflow_definitions', d), { is_default: on });
                  })}
                />
              </td>
              <td className="tnum muted">
                {db.rows('workflow_versions', { workflow_definition_id: d.id }).length}
              </td>
              <td>
                <button className="btn" onClick={() => setSelected(String(d.id))}>Versions</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small muted" style={{ marginTop: 8 }}>
        Exactly one process is the fallback — the one a loan runs when nothing else claims it.
        Try ticking a second and see what happens.
      </p>
      <p className="small muted tech" style={{ marginTop: 6 }}>
        Refused by <code>workflow_definitions_one_default</code> at the end of the transaction,
        not while you are typing — a deferred check, because there is a moment mid-edit when
        two are true.
      </p>

      <hr className="rule" />
      <div className="two">
        <div>
          <h2>{String(definition?.name ?? '—')} · versions</h2>
          <p className="small muted" style={{ margin: '2px 0 10px' }}>
            draft → validating → published → retired, and never backwards.
          </p>
          <div className="timeline">
            {versions.map(v => (
              <div key={String(v.id)} className={`tl ${String(v.id) === versionId ? 'on' : ''}`}>
                <span className="v">v{String(v.version)}</span>
                <div>
                  <span className={`chip ${v.status === 'published' ? 'good' : v.status === 'draft' ? 'config' : 'runtime'}`}>
                    {String(v.status)}
                  </span>
                  {/* Disabled on a published version as a courtesy; refused by
                      workflow_versions_version_content_frozen either way. */}
                  <div className="lab">
                    <EditableText
                      wide value={String(v.label ?? '')} placeholder="no label"
                      disabled={!canEdit || v.status !== 'draft'}
                      title={v.status === 'draft' ? undefined
                        : `v${String(v.version)} is ${String(v.status)}. Its label is frozen — clone it to a new draft.`}
                      onSave={label => commit(`Relabel v${String(v.version)}`, t => {
                        t.update('workflow_versions', db.keyOf('workflow_versions', v), { label });
                      })}
                    />
                  </div>
                  {v.content_hash !== null && v.content_hash !== undefined && (
                    <div className="small muted mono">{String(v.content_hash)}</div>
                  )}
                </div>
                <div className="row">
                  {String(v.id) !== versionId && (
                    <button className="btn" onClick={() => setVersionId(String(v.id))}>Open</button>
                  )}
                  {canEdit && v.status === 'published' && (
                    <button className="btn" onClick={() => clone(v)}>Clone to draft</button>
                  )}
                  {canEdit && v.status === 'draft' && (
                    <button className="btn" onClick={() => retire(v)}>Retire</button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {drift && (
            <p className="small" style={{ marginTop: 12 }}>
              {drift.tables.length === 0
                ? <>The draft is <strong>identical</strong> to what is live — which is what a faithful clone looks like. </>
                : <>
                    The draft differs from what is live by{' '}
                    <strong>{drift.added} added, {drift.changed} changed, {drift.removed} removed</strong>{' '}
                    across {drift.tables.length} table{drift.tables.length === 1 ? '' : 's'}.{' '}
                  </>}
              <button className="btn" onClick={() => go('publish')}>Open the publish console</button>
            </p>
          )}
        </div>

        {/* The seven places the record contradicts itself. True, and not what
            somebody came to this screen for — it is on "What the design left
            open" in full, and here only at Full detail. */}
        <div className="tech">
          <h2>What the seed could not resolve</h2>
          <p className="small muted" style={{ margin: '2px 0 10px' }}>
            Numbers the record states twice and differently. Recorded, not resolved.
          </p>
          {seeded.findings.map(f => (
            <div className="finding" key={f.about}>
              <h3>{f.about}</h3>
              <ul>{f.says.map(s => <li key={s}>{s}</li>)}</ul>
              <p className="small"><strong>Seeded:</strong> {f.seeded}</p>
              {f.question && <p className="small muted" style={{ marginTop: 3 }}>{f.question}</p>}
            </div>
          ))}
          <Field label="Loans in flight" >
            <span className="small dim">
              {db.rows('loan_workflow_bindings').map(b => {
                const v = db.rows('workflow_versions', { id: b.workflow_version_id })[0];
                return (
                  <div key={String(b.id)} style={{ marginBottom: 4 }}>
                    <code>{String(b.loan_id)}</code> → v{String(v?.version)} ({String(v?.status)})
                    <div className="muted">{String(b.match_reason)}</div>
                  </div>
                );
              })}
            </span>
          </Field>
        </div>
      </div>
    </div>
  );
}
