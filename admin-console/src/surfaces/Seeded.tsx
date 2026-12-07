/* What the seed put in, and what it cost.
   The landing screen: Spreo's process as rows, the two versions, and the fact
   that the seed went through the same constraints as everything else. */

import { useMemo } from 'react';
import { useApp } from '../lib/hooks.ts';
import { Stat } from './SchemaBrowser.tsx';

export function Seeded({ go }: { go: (v: string) => void }) {
  const { db, seeded, version, restoredFromDisk, staleFrom, reset } = useApp();

  const versions = useMemo(() => db.rows('workflow_versions'), [db, version]);
  const defs = useMemo(() => db.rows('workflow_definitions'), [db, version]);
  const byArea = useMemo(() => {
    const out: Record<string, number> = {};
    for (const t of db.tables) {
      const n = db.count(t.name);
      if (n) out[t.area] = (out[t.area] ?? 0) + n;
    }
    return out;
  }, [db, version]);

  const tablesWithRows = db.tables.filter(t => db.count(t.name) > 0).length;

  return (
    <div className="pane">
      <p className="small muted" style={{ maxWidth: '78ch', marginBottom: 14 }}>
        All 101 tables of <code>14-dynamic-workflow.html</code> are loaded from the design
        document itself — its columns, its {db.catalogue.coverage.constraints} constraints and
        Spreo's own process. Every write on every other screen goes through the constraints
        you can read on the{' '}
        <button className="btn" style={{ padding: '0 4px' }} onClick={() => go('schema')}>Tables</button>{' '}
        screen.
      </p>

      <div className="cards">
        <Stat n={db.catalogue.stats.tables} k="tables" sub={`${tablesWithRows} of them seeded`} />
        <Stat n={db.catalogue.stats.columns} k="columns" />
        <Stat n={db.catalogue.coverage.enforced} k="constraints enforced" sub={`of ${db.catalogue.coverage.constraints}`} />
        <Stat n={seeded.rows} k="rows seeded" sub={`${seeded.ms.toFixed(0)}ms · ${seeded.refusals.length} refusals`} />
      </div>

      {seeded.refusals.length > 0 && (
        <div className="finding" style={{ borderLeftColor: 'var(--critical)' }}>
          <h3>The seed was refused {seeded.refusals.length} times</h3>
          <ul>{seeded.refusals.slice(0, 6).map((r, i) => <li key={i}><code>{r.constraint}</code> — {r.sentence}</li>)}</ul>
          <p className="small">
            This matters more than it looks: the seed is Spreo's own process. If it cannot be
            stored, either the seed is wrong or the design is.
          </p>
        </div>
      )}

      <hr className="rule" />
      <h2>Two versions, one published and one draft</h2>
      <p className="small muted" style={{ margin: '2px 0 10px' }}>
        The console opens on the draft, as <code>studio/</code> does — a copy of the published
        version, safe to break. Publishing v1 needed a recorded validation run, because the
        CHECK on <code>workflow_versions</code> refuses <code>published</code> without one.
      </p>
      <table className="grid">
        <thead>
          <tr><th>Definition</th><th style={{ width: 70 }}>Version</th><th style={{ width: 110 }}>Status</th><th>Label</th></tr>
        </thead>
        <tbody>
          {versions.map(v => {
            const def = defs.find(d => d.id === v.workflow_definition_id);
            return (
              <tr key={String(v.id)}>
                <td>
                  {String(def?.name ?? '—')}
                  {def?.is_default === true && <span className="chip" style={{ marginLeft: 6 }}>default</span>}
                </td>
                <td className="tnum">v{String(v.version)}</td>
                <td>
                  <span className={`chip ${v.status === 'published' ? 'good' : v.status === 'draft' ? 'config' : 'runtime'}`}>
                    {String(v.status)}
                  </span>
                </td>
                <td className="note">{String(v.label ?? '')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <hr className="rule" />
      <h2>What is seeded, by area</h2>
      <table className="grid">
        <thead><tr><th>Area</th><th style={{ width: 90 }}>Tables</th><th style={{ width: 90 }}>Rows</th><th>Lands in</th></tr></thead>
        <tbody>
          {db.catalogue.areas.map(a => (
            <tr key={a.key}>
              <td>{a.title}</td>
              <td className="tnum muted">{a.tables.filter(n => db.count(n) > 0).length} / {a.tables.length}</td>
              <td className="tnum">{(byArea[a.key] ?? 0).toLocaleString()}</td>
              <td className="note">{LANDS[a.key] ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <hr className="rule" />
      <h2>What P0 does not do</h2>
      <ul className="small dim" style={{ paddingLeft: 18 }}>
        <li>
          <strong>No publishing.</strong> The console validates and diffs. Publishing rebuilds
          <code>effective_permissions</code> and writes the snapshot, so it lands in P9 once
          the resolver exists — the button says so rather than being hidden.
        </li>
        <li>
          <strong>Nine validator rules, not the whole set.</strong> The stage machine, the
          forms, the matrix, the conditions and the templates each register their own in the
          step that builds them. The console lists what it is not yet checking.
        </li>
        <li>
          No resolver. The ~15,000-row expansion of <code>effective_permissions</code> is P4 —
          which is why that table is empty and marked as a materialized view.
        </li>
        <li>
          Documents and communications are not seeded. 29 tables, all of them P7.
        </li>
      </ul>

      <hr className="rule" />
      <p className="small muted">
        {staleFrom
          ? `A store saved against seed ${staleFrom} was found and not used — this build's seed produces something different. It was replaced rather than shown half-empty, and anything edited in it is gone. `
          : restoredFromDisk
            ? 'This store was restored from your browser. '
            : 'This store was seeded fresh. '}
        Everything lives in IndexedDB for this origin only — it never leaves the browser and
        Claude never sees it.{' '}
        <button className="btn" onClick={() => void reset()}>Reset to seed</button>
      </p>
    </div>
  );
}

const LANDS: Record<string, string> = {
  workflow: 'P1 the version spine · P2 the stage machine',
  forms: 'P3 the form builder',
  rbac: 'P4 the permission matrix',
  rules: 'P5 one condition language',
  needs: 'P6 the Needs List designer',
  documents: 'P7 documents and communications',
  comms: 'P7 documents and communications',
  publish: 'P1 validate and diff · P9 publish and migrate',
  instance: 'P8 the loan runner',
};
