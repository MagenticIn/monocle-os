/* Moving loans that are already running.

   Everything else in this console is safe because publishing never moves a
   loan. This is the screen for the times you want it to — and it is built so
   that wanting it is not enough:

     · a migration cannot target a draft (`migration_target_published`);
     · it cannot be marked ready without a dry run;
     · no loan moves without somebody opting that loan in, because `opt_in` is
       a CHECK that is a hard true rather than a setting;
     · a loan that cannot move is listed with the reason, which is the number
       the design says an administrator actually reads.

   The preview at the top answers the question people arrive with — *what would
   happen to the loans in flight if I published this draft?* — and writes
   nothing at all, because a migration onto a draft is refused and rightly. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { useTourCommands } from '../lib/tour.tsx';
import { Stat } from './SchemaBrowser.tsx';
import { Field } from '../lib/edit.tsx';
import {
  planMigration, dryRun, markReady, optIn, applyMigration, rollbackLoan,
  previewAgainst, OBJECT_KINDS,
  type LoanVerdict, type PlanResult, type DryRunResult,
} from '../engine/migrate.ts';
import { LOANS_IN_FLIGHT } from '../seed/loans.ts';
import type { Row } from '../db/types.ts';

const NAME = new Map(LOANS_IN_FLIGHT.map(l => [l.id, l.name]));
const nameOf = (id: string): string => NAME.get(id) ?? id;

export function Migrate() {
  const { db, version, versionId, user, show } = useApp();
  const actor = user === 'dan' ? 'u-dan' : user === 'sam' ? 'u-sam' : 'u-priya';

  const current = db.rows('workflow_versions', { id: versionId })[0];
  /* One process at a time. A loan cannot be migrated from a version of Spreo
     Standard to a version of DSCR Refinance — that is a rebind, not a
     migration, and `loan_workflow_bindings` has `rebind_reason` for it. */
  const versions = useMemo(
    () => db.rows('workflow_versions', { workflow_definition_id: current?.workflow_definition_id })
      .sort((a, b) => Number(b.version) - Number(a.version)),
    [db, version, current],
  );
  const published = versions.filter(v => v.status === 'published');
  const running = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of db.rows('loan_workflow_bindings')) {
      if (b.is_current !== true) continue;
      const k = String(b.workflow_version_id);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return counts;
  }, [db, version]);

  /* Held as "not chosen yet" rather than initialised once, because the right
     default changes underneath the screen: publishing retires a version and
     moves six loans' worth of answer, and a state initialiser only runs once. */
  const [pickedFrom, setFrom] = useState<string | null>(null);
  const [pickedTo, setTo] = useState<string | null>(null);
  const from = pickedFrom
    ?? String(versions.find(v => (running.get(String(v.id)) ?? 0) > 0)?.id ?? versions[0]?.id ?? '');
  const to = pickedTo
    ?? String(published.find(v => String(v.id) !== from)?.id ?? published[0]?.id ?? '');
  const [reason, setReason] = useState('The process changed and these loans should run the new one.');
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [report, setReport] = useState<DryRunResult | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const migration = plan?.migration
    ? db.rows('version_migrations', { id: plan.migration.id })[0] ?? null
    : null;
  const rows = migration
    ? db.rows('version_migration_loans', { migration_id: migration.id })
    : [];

  /* The preview: the draft on screen, against the version its loans run. */
  const preview = useMemo(() => {
    if (!current || String(current.status) !== 'draft') return null;
    const source = versions.find(v => (running.get(String(v.id)) ?? 0) > 0);
    if (!source) return null;
    return { source, ...previewAgainst(db, String(source.id), String(current.id)) };
  }, [db, version, current, versions, running]);

  const doPlan = (): void => {
    setNote(null);
    const out = planMigration(db, { from, to, reason, actor });
    setPlan(out); setReport(null);
    if (!out.ok) {
      setNote(out.why);
      if (out.refusals.length) {
        show(out.refusals.map(r => ({
          table: 'version_migrations', constraint: r.constraint, kind: 'trigger' as const,
          sentence: r.sentence, ddl: '',
        })));
      }
    }
  };

  const doDryRun = (): void => {
    if (!migration) return;
    setReport(dryRun(db, String(migration.id), { actor }));
    setNote(null);
  };

  const doReady = (): void => {
    if (!migration) return;
    const out = markReady(db, String(migration.id), { actor });
    setNote(out.ok ? 'Ready. Opt the loans in one at a time.' : out.why);
  };

  const doApply = (): void => {
    if (!migration) return;
    const out = applyMigration(db, String(migration.id), { actor });
    setNote(
      out.moved.length
        ? `${out.moved.length} loan${out.moved.length === 1 ? '' : 's'} moved.` +
          (out.skipped.length ? ` ${out.skipped.length} did not: ${out.skipped[0].why}` : '')
        : `Nothing moved. ${out.skipped[0]?.why ?? ''}`,
    );
    if (out.refusals.length) {
      show(out.refusals.map(r => ({
        table: 'loan_workflow_bindings', constraint: r.constraint, kind: 'trigger' as const,
        sentence: r.sentence, ddl: '',
      })));
    }
  };

  /* The tour drives these rather than synthesising clicks into four controls. */
  useTourCommands({
    'migrate.plan': () => doPlan(),
    'migrate.dryRun': () => doDryRun(),
    'migrate.ready': () => doReady(),
    'migrate.optInAll': () => {
      if (!migration) return;
      for (const r of rows) {
        if (String(r.eligibility) === 'mappable' && !r.opted_in_at) {
          optIn(db, String(migration.id), String(r.loan_id), { actor });
        }
      }
    },
    'migrate.apply': () => doApply(),
  });

  const counts = report?.counts ?? null;
  const fromVersion = versions.find(v => String(v.id) === from);
  const toVersion = versions.find(v => String(v.id) === to);

  return (
    <div className="pane" style={{ maxWidth: 1240 }}>

      {/* ── The preview ─────────────────────────────────────────────────── */}
      {preview && (
        <div className="preview" data-tour="migrate-preview">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
            <h2>If you published this draft</h2>
            <span className="small muted">
              {preview.counts.candidates} loan{preview.counts.candidates === 1 ? '' : 's'} are running v{String(preview.source.version)}
            </span>
          </div>
          <p className="small muted" style={{ margin: '3px 0 10px', maxWidth: '76ch' }}>
            {preview.identical
              ? <>The draft and v{String(preview.source.version)} hold the same stages, statuses, tabs, groups, fields, review layers and emails. Every loan would come across unchanged — there is nothing for a migration to decide.</>
              : <>Something a loan can stand on has no equivalent in the draft. Publishing would not move anybody by itself; this is what a migration would find afterwards.</>}
          </p>
          <div className="verdicts">
            {preview.verdicts.map(v => <Verdict key={v.loanId} v={v} />)}
          </div>
          <p className="small muted tech" style={{ marginTop: 8 }}>
            Nothing here is stored. <code>migration_target_published</code> refuses a
            <code> to_version_id</code> that is not published, so the question is answered by
            building the same map in memory.
          </p>
        </div>
      )}

      <h2 style={{ marginTop: preview ? 22 : 0 }}>A migration</h2>
      <p className="small muted" style={{ margin: '3px 0 12px', maxWidth: '76ch' }}>
        Both versions have to be published — loans do not move onto a draft. Pick the one the
        loans are on now, and the one you want them on.
      </p>

      <div className="row" style={{ gap: 14, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <Field label="Loans are on">
          <select className="control" value={from} onChange={e => setFrom(e.target.value)} data-tour="migrate-from">
            {versions.map(v => (
              <option key={String(v.id)} value={String(v.id)}>
                v{String(v.version)} · {String(v.status)}
                {running.get(String(v.id)) ? ` · ${running.get(String(v.id))} loans` : ''}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Move them to">
          <select className="control" value={to} onChange={e => setTo(e.target.value)} data-tour="migrate-to">
            {versions.map(v => (
              <option key={String(v.id)} value={String(v.id)}>
                v{String(v.version)} · {String(v.status)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Why">
          <input
            className="control" style={{ width: 380 }} value={reason}
            onChange={e => setReason(e.target.value)}
          />
        </Field>
        <button className="btn primary" onClick={doPlan} data-tour="migrate-plan">Plan it</button>
      </div>

      {note && <p className="small" style={{ marginTop: 10, color: 'var(--critical-ink)' }}>{note}</p>}

      {plan?.ok && migration && (
        <>
          <div className="cards" style={{ marginTop: 16 }}>
            <Stat n={`v${String(fromVersion?.version)} → v${String(toVersion?.version)}`} k={String(migration.status)} sub={String(migration.name)} />
            <Stat n={plan.map.length} k="objects accounted for" sub={`${plan.summary.reduce((n, g) => n + g.missing, 0)} with no equivalent`} />
            <Stat n={counts?.candidates ?? '—'} k="loans in scope" sub={counts ? `${counts.mappable} can move` : 'not run yet'} />
            <Stat
              n={counts?.blocked ?? '—'} k="cannot move"
              sub={counts ? (counts.blocked ? 'each says why, below' : 'nothing is stuck') : 'not run yet'}
            />
          </div>

          <div className="row" style={{ marginTop: 12, flexWrap: 'wrap' }}>
            <button className="btn primary" onClick={doDryRun} data-tour="migrate-dry-run">Work out what would happen</button>
            <button className="btn" onClick={doReady} disabled={!report} data-tour="migrate-ready">Mark it ready</button>
            <button
              className="btn" disabled={!report || !counts?.mappable}
              data-tour="migrate-opt-in"
              onClick={() => {
                for (const r of rows) {
                  if (String(r.eligibility) === 'mappable' && !r.opted_in_at) {
                    optIn(db, String(migration.id), String(r.loan_id), { actor });
                  }
                }
                setNote('Opted in. Each one is a row saying who agreed, and when.');
              }}
            >
              Opt every loan that can move in
            </button>
            <button className="btn" onClick={doApply} disabled={!report} data-tour="migrate-apply">Move them</button>
          </div>

          {/* ── What has no equivalent ─────────────────────────────────── */}
          <h3 style={{ marginTop: 18 }}>What the two versions have in common</h3>
          <table className="grid" style={{ marginTop: 6 }}>
            <thead>
              <tr><th>Kind</th><th style={{ width: 110 }}>Same key</th><th style={{ width: 150 }}>No equivalent</th><th>What happens to a loan</th></tr>
            </thead>
            <tbody>
              {plan.summary.map(g => {
                const kind = OBJECT_KINDS.find(k => k.kind === g.kind)!;
                return (
                  <tr key={g.kind}>
                    <td>{g.what}</td>
                    <td className="tnum">{g.mapped}</td>
                    <td className={g.missing ? 'tnum' : 'tnum muted'}>{g.missing || '—'}</td>
                    <td className="note">
                      {g.missing === 0
                        ? 'nothing to decide'
                        : kind.onMissing === 'block'
                          ? 'a loan standing on it cannot move'
                          : 'the loan moves; this stops being carried, and the report says so'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* ── The loans ──────────────────────────────────────────────── */}
          {report && (
            <>
              <h3 style={{ marginTop: 18 }}>Every loan, and what would happen to it</h3>
              <p className="small muted" style={{ margin: '3px 0 8px' }}>
                {counts?.blocked
                  ? `${counts.blocked} cannot move. They stay exactly where they are, on the version they started on.`
                  : 'Nothing is stuck.'}
              </p>
              <div className="verdicts" data-tour="migrate-loans">
                {report.verdicts.map(v => (
                  <Verdict
                    key={v.loanId} v={v}
                    row={rows.find(r => String(r.loan_id) === v.loanId)}
                    onOptIn={() => { optIn(db, String(migration.id), v.loanId, { actor }); setNote(null); }}
                    onRollback={() => {
                      const why = prompt('Why is this loan going back?', 'The client manager asked for it back');
                      if (!why) return;
                      const out = rollbackLoan(db, String(migration.id), v.loanId, { actor, reason: why });
                      setNote(out.ok ? `${nameOf(v.loanId)} is back on v${String(fromVersion?.version)}.` : out.why);
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

/* ── One loan ──────────────────────────────────────────────────────────────── */

function Verdict({ v, row, onOptIn, onRollback }: {
  v: LoanVerdict; row?: Row; onOptIn?: () => void; onRollback?: () => void;
}) {
  const tone = v.eligibility === 'mappable' ? 'good'
    : v.eligibility === 'blocked' ? 'bad'
      : v.eligibility === 'pinned' ? 'warn' : 'runtime';
  const applied = row?.applied_at ? String(row.applied_at) : null;
  const rolledBack = row?.rolled_back_at ? String(row.rolled_back_at) : null;

  return (
    <div className={`verdict-row ${tone}`}>
      <div>
        <strong>{nameOf(v.loanId)}</strong>
        <span className={`chip ${tone}`} style={{ marginLeft: 8 }}>
          {rolledBack ? 'put back' : applied ? 'moved' : v.eligibility.replace(/_/g, ' ')}
        </span>
        {Boolean(row?.opted_in_at) && !applied && <span className="chip good" style={{ marginLeft: 6 }}>opted in</span>}
        <div className="small muted" style={{ marginTop: 3 }}>{v.why}</div>
        {v.change && (v.change.fieldsDropped.length > 0 || v.change.needsAdded.length > 0 || v.change.needsRetired.length > 0) && (
          <div className="small muted" style={{ marginTop: 3 }}>
            {v.change.fieldsDropped.length > 0 && <>{v.change.fieldsDropped.length} field values lose their home. </>}
            {v.change.needsAdded.length > 0 && <>{v.change.needsAdded.length} new items would be asked for. </>}
            {v.change.needsRetired.length > 0 && <>{v.change.needsRetired.length} would be retired — nothing already sent is removed.</>}
          </div>
        )}
      </div>
      <div className="row" style={{ marginLeft: 'auto', gap: 6 }}>
        {onOptIn && v.eligibility === 'mappable' && !row?.opted_in_at && !applied && (
          <button className="btn" onClick={onOptIn}>Opt this one in</button>
        )}
        {onRollback && applied && !rolledBack && (
          <button className="btn" onClick={onRollback}>Put it back</button>
        )}
      </div>
    </div>
  );
}
