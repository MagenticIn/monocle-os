/* The publish console — admin_surfaces.key = publish_console.

   P1 built the gate: a version cannot reach `published` without a recorded
   validation run, and an error cannot be waived, because both are constraints
   on the rows rather than behaviour of a button. P9 adds the button.

   Publishing is one transaction that writes the snapshot, moves the version's
   lifecycle and retires the one it supersedes — and then rebuilds
   `effective_permissions` for every version a loan is still running, which is
   what makes it slow enough to be worth a progress line.

   The rule list at the bottom says what is NOT being checked. A validator that
   quietly checks less than you think is worse than one that tells you. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { useCommit } from '../lib/edit.tsx';
import { Stat } from './SchemaBrowser.tsx';
import { diffVersions } from '../engine/diff.ts';
import { validate, RULES, NOT_YET_CHECKED, type ValidationRun } from '../engine/validator.ts';
import { publishVersion, nextVersionNumber, type PublishResult } from '../engine/publish.ts';
import { copyVersion, relinkVersion } from '../engine/clone.ts';
import { contentHash } from '../engine/hash.ts';
import type { Row } from '../db/types.ts';

export function PublishConsole() {
  const { db, version, versionId, user, show, setVersionId } = useApp();
  const commit = useCommit();
  const [run, setRun] = useState<ValidationRun | null>(null);
  const [tab, setTab] = useState<'findings' | 'diff' | 'rules'>('findings');
  const [published, setPublished] = useState<PublishResult | null>(null);

  const draft = db.rows('workflow_versions', { id: versionId })[0];
  const live = useMemo(() => {
    if (!draft) return null;
    return db.rows('workflow_versions', { workflow_definition_id: draft.workflow_definition_id })
      .filter(v => v.status === 'published')
      .sort((a, b) => Number(b.version) - Number(a.version))[0] ?? null;
  }, [db, version, draft]);

  const diff = useMemo(
    () => (draft && live ? diffVersions(db, String(live.id), String(draft.id)) : null),
    [db, version, draft, live],
  );

  const hash = draft ? contentHash(db, String(draft.id)) : '';
  /* The last run is only meaningful against the content it ran on. This is the
     reason publishing re-runs the validator itself rather than trusting the run
     already on the version. */
  const recordedRun = draft?.last_validation_id
    ? db.rows('version_validations', { id: draft.last_validation_id })[0] ?? null
    : null;
  const stale = recordedRun ? String(recordedRun.content_hash) !== hash : false;

  /* Always the findings that were WRITTEN, never the ones that were computed.
     They are the same list, but only the written ones have an id — and without
     an id there is nothing to waive, which is how the waiver button came to be
     missing the first time round. Reading back what was recorded also means the
     screen shows what a colleague would see. */
  const list = recordedRun
    ? db.rows('version_validation_findings', { validation_id: recordedRun.id })
    : [];

  const runNow = (): void => {
    if (!draft) return;
    const actor = user === 'dan' ? 'u-dan' : user === 'sam' ? 'u-sam' : 'u-priya';
    const out = validate(db, String(draft.id), { trigger: 'manual', actor });
    setRun(out);
    setTab(out.findings.length ? 'findings' : 'diff');
    if (out.refusals.length) {
      show(out.refusals.map(r => ({
        table: 'version_validations', constraint: r.constraint, kind: 'check' as const,
        sentence: r.sentence, ddl: '',
      })));
    }
  };

  /* Publishing is refused while an error stands, so the button does not need
     to be disabled for it — the refusal says which errors, which is more use
     than a control that will not click. */
  const goLive = (): void => {
    const actor = user === 'dan' ? 'u-dan' : user === 'sam' ? 'u-sam' : 'u-priya';
    const out = publishVersion(db, String(draft?.id), { actor });
    setPublished(out);
    if (!out.ok && out.validation) { setRun(out.validation); setTab('findings'); }
    if (out.refusals.length) {
      show(out.refusals.map(r => ({
        table: 'workflow_versions', constraint: r.constraint, kind: 'trigger' as const,
        sentence: r.sentence, ddl: '',
      })));
    }
  };

  /* Publishing leaves nothing editable. Offering the next draft here is not a
     convenience — without it every screen is sealed and nothing says what to do
     about it. */
  const startNextDraft = (): void => {
    if (!draft) return;
    const next = nextVersionNumber(db, String(draft.workflow_definition_id));
    let id = '';
    const ok = commit(`Start v${next}`, t => {
      const made = t.insert('workflow_versions', {
        workflow_definition_id: draft.workflow_definition_id,
        version: next, status: 'draft',
        label: `Draft — cloned from v${String(draft.version)}`,
        cloned_from_version_id: draft.id, created_by: 'u-priya',
      });
      if (!made) return;
      id = String(made.id);
      const map = copyVersion(db, t, String(draft.id), id);
      relinkVersion(db, t, map, String(draft.id));
    });
    if (ok && id) { setVersionId(id); setPublished(null); }
  };

  const waive = (f: Row): void => {
    const reason = prompt(
      'A warning can be accepted, but only with a reason.\n\nCHECK (NOT waived OR waiver_reason IS NOT NULL) — so the prompt is not a formality.',
      '',
    );
    if (!reason) return;
    commit(`Waive · ${String(f.code)}`, t => {
      t.update('version_validation_findings', db.keyOf('version_validation_findings', f), {
        waived: true, waived_by: 'u-priya', waived_at: new Date().toISOString(), waiver_reason: reason,
      });
    });
  };

  if (!draft) return <div className="pane"><p>No version selected.</p></div>;

  const isDraft = String(draft.status) === 'draft';

  const verdict = recordedRun ? String(recordedRun.result) : run?.result ?? null;
  const errors = list.filter(f => f.severity === 'error').length;
  const standing = list.filter(f => f.severity === 'warning' && f.waived !== true).length;
  const waived = list.filter(f => f.waived === true).length;

  return (
    <div className="pane" style={{ maxWidth: 1240 }}>

      <div className="cards">
        <Stat n={`v${String(draft.version)}`} k={String(draft.status)} sub={String(draft.label ?? '')} />
        <Stat n={live ? `v${String(live.version)}` : '—'} k="live" sub={live ? 'published' : 'nothing published yet'} />
        <Stat
          n={diff ? diff.added + diff.changed + diff.removed : 0} k="changes against live"
          sub={diff ? `${diff.added} added · ${diff.changed} changed · ${diff.removed} removed` : undefined}
        />
        <Stat
          n={errors} k="things that would stop a publish"
          sub={`${standing} question${standing === 1 ? '' : 's'} standing${waived ? ` · ${waived} accepted` : ''}`}
        />
      </div>

      {published && (
        <div className={`verdict ${published.ok ? 'pass' : 'fail'}`} data-tour="publish-result">
          <div>
            <div className="big">
              {published.ok
                ? `Version ${String(published.published?.version)} is live`
                : 'Not published'}
            </div>
            <div className="small">
              {published.ok
                ? <>
                    {published.retired
                      ? <>Version {String(published.retired.version)} is retired — <strong>no loan running it moved</strong>. </>
                      : <>Nothing was live before this. </>}
                    The snapshot is {published.snapshot ? (published.snapshot.bytes / 1024).toFixed(0) : '?'} kB over{' '}
                    {published.snapshot?.tables ?? 0} tables, and{' '}
                    {published.permissions?.rows.toLocaleString() ?? 0} permission answers were rebuilt across{' '}
                    {published.permissions?.versions ?? 0} versions in {published.permissions?.ms.toFixed(0) ?? 0}ms.
                  </>
                : published.why}
            </div>
          </div>
          {published.ok && (
            <div className="row" style={{ marginLeft: 'auto', gap: 6 }}>
              <button className="btn" onClick={startNextDraft}>
                Start version {nextVersionNumber(db, String(draft.workflow_definition_id))}
              </button>
              <button className="btn" onClick={() => { location.hash = '#/migrate'; }}>
                Move the loans in flight
              </button>
            </div>
          )}
        </div>
      )}

      {verdict && (
        <div className={`verdict ${verdict}`}>
          <div>
            <div className="big">
              {verdict === 'pass' ? 'Passes' : verdict === 'pass_with_warnings' ? 'Passes with warnings' : 'Fails'}
            </div>
            <div className="small">
              {errors > 0
                ? `Publishing is refused while ${errors} error${errors === 1 ? '' : 's'} stand${errors === 1 ? 's' : ''}. An error cannot be waived.`
                : standing > 0
                  ? `${standing} warning${standing === 1 ? '' : 's'} standing${waived ? `, ${waived} waived` : ''}. Each can be accepted, with a reason.`
                  : waived > 0
                    ? `All ${waived} warnings waived, each with a reason.`
                    : 'Nothing to fix.'}
            </div>
          </div>
          <span className="mono small muted" style={{ marginLeft: 'auto' }}>{hash}</span>
        </div>
      )}

      {stale && (
        <div className="sealed">
          The recorded run was against content hash <code>{String(recordedRun?.content_hash)}</code>;
          the draft is now <code>{hash}</code>. This is why publishing re-runs the validator
          itself rather than trusting the run on the version.
        </div>
      )}

      <div className="row" style={{ marginBottom: 14 }}>
        <button className="btn primary" onClick={runNow} data-tour="validate">Check this draft</button>
        <button
          className="btn" disabled={!isDraft}
          data-tour="publish"
          title={isDraft
            ? 'Writes the snapshot, retires the version it supersedes, and rebuilds every worked-out permission. One transaction.'
            : `Version ${String(draft.version)} is ${String(draft.status)} — there is nothing to publish.`}
          onClick={goLive}
        >
          Publish version {String(draft.version)}
        </button>
        <span className="small muted">
          {run
            ? `${RULES.length} checks in ${run.ms.toFixed(1)}ms`
            : recordedRun
              ? `last checked ${String(recordedRun.ruleset_version)}`
              : 'not checked yet'}
        </span>
      </div>

      <div className="row" style={{ marginBottom: 10 }}>
        <button className={`btn ${tab === 'findings' ? 'primary' : ''}`} onClick={() => setTab('findings')}>
          What is wrong · {list.length}
        </button>
        <button className={`btn ${tab === 'diff' ? 'primary' : ''}`} onClick={() => setTab('diff')}>
          What has changed · {diff ? diff.added + diff.changed + diff.removed : 0}
        </button>
        <button className={`btn ${tab === 'rules' ? 'primary' : ''}`} onClick={() => setTab('rules')}>
          What gets checked · {RULES.length}
        </button>
      </div>

      {tab === 'findings' && (
        list.length === 0
          ? <p className="small dim">{verdict ? 'Nothing found.' : 'Press "Check this draft".'}</p>
          : list.map(f => (
            <div className="find" key={String(f.id)}>
              <span className={`sev ${String(f.severity)}`}>
                {f.waived === true ? 'waived' : String(f.severity)}
              </span>
              <div>
                <div>{String(f.message)}</div>
                <div className="small">
                  <code>{String(f.code)}</code>
                  <span className="muted"> · {String(f.entity_type)} · {String(f.entity_key)}</span>
                  {f.waived === true && <span className="muted"> · {String(f.waiver_reason)}</span>}
                  {f.severity === 'warning' && f.waived !== true && (
                    <button className="btn" style={{ marginLeft: 8, padding: '0 6px' }} onClick={() => waive(f)}>
                      Waive…
                    </button>
                  )}
                  {f.severity === 'error' && (
                    <span className="muted"> · cannot be waived</span>
                  )}
                </div>
              </div>
            </div>
          ))
      )}

      {tab === 'diff' && (
        !diff
          ? <p className="small dim">Nothing is published for this definition, so there is nothing to compare against.</p>
          : diff.tables.length === 0
            ? (
              <p className="small dim">
                Identical. All {diff.unchangedTables.length} tables in both versions hold the same
                configuration — which is what a faithful clone looks like, and the thing worth
                checking before anything else.
              </p>
            )
            : diff.tables.map(t => (
              <div key={t.table} style={{ marginBottom: 16 }}>
                <h3 className="mono">
                  {t.table}{' '}
                  <span className="muted">
                    +{t.added.length} ~{t.changed.length} −{t.removed.length}
                  </span>
                </h3>
                {[...t.added, ...t.changed, ...t.removed].map(r => (
                  <div className="diff-row" key={r.op + r.key}>
                    <span className={`op ${r.op}`}>{r.op}</span>
                    <div>
                      <div>{r.label}</div>
                      {r.changes.map(c => (
                        <div className="ch" key={c.column}>
                          {c.column}: <span className="from">{fmt(c.from)}</span> → {fmt(c.to)}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))
      )}

      {tab === 'rules' && (
        <>
          <h3>Registered · {RULES.length}</h3>
          <table className="grid" style={{ marginBottom: 18 }}>
            <thead><tr><th style={{ width: 52 }}>Step</th><th style={{ width: 90 }}>Severity</th><th style={{ width: 250 }}>Code</th><th>Looks for</th></tr></thead>
            <tbody>
              {RULES.map(r => (
                <tr key={r.code}>
                  <td className="muted">{r.step}</td>
                  <td><span className={`chip ${r.severity === 'error' ? 'bad' : 'warn'}`}>{r.severity}</span></td>
                  <td className="mono">{r.code}</td>
                  <td className="note">{r.about}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3>Not checked yet</h3>
          <p className="small muted" style={{ margin: '2px 0 8px' }}>
            Listed because a validator that checks less than you think it does is worse than
            one that says so.
          </p>
          <ul className="small dim" style={{ paddingLeft: 18 }}>
            {NOT_YET_CHECKED.map(n => <li key={n.step}><strong>{n.step}</strong> — {n.what}</li>)}
          </ul>
        </>
      )}
    </div>
  );
}

const fmt = (v: unknown): string =>
  v === null || v === undefined ? '—' : Array.isArray(v) ? v.join(', ') : String(v);
