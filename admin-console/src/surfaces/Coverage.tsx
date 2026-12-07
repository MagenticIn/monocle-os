/* The coverage report.
   P0 is not done until this states the exact numbers: how many of the design's
   constraints the kernel enforces, how many it only declares, and which. An
   unenforced constraint that looks enforced is worse than a gap, so the list is
   not collapsed or summarised away. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { Stat } from './SchemaBrowser.tsx';
import type { ConstraintKind } from '../db/types.ts';

const KIND_LABEL: Record<ConstraintKind, string> = {
  primary_key: 'PRIMARY KEY', unique: 'UNIQUE', foreign_key: 'FOREIGN KEY',
  check: 'CHECK', trigger: 'TRIGGER', note: 'design notes',
};

export function Coverage() {
  const { db } = useApp();
  const { coverage, stats, audit } = db.catalogue;
  const [group, setGroup] = useState<'reason' | 'table'>('reason');

  const derived = useMemo(
    () => db.tables.reduce((n, t) => n + t.constraints.filter(c => c.sql.includes('[derived from the column]')).length, 0),
    [db],
  );

  const grouped = useMemo(() => {
    const m = new Map<string, typeof coverage.declaredOnly>();
    for (const d of coverage.declaredOnly) {
      const key = group === 'reason' ? d.reason : d.table;
      const list = m.get(key) ?? [];
      list.push(d);
      m.set(key, list);
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [coverage.declaredOnly, group]);

  const pct = Math.round((coverage.enforced / coverage.constraints) * 100);

  return (
    <div className="pane">
      <p className="small muted" style={{ maxWidth: '76ch', marginBottom: 14 }}>
        The design document holds its constraints as real SQL. The build step parses them
        and the kernel enforces what it can — <strong>{coverage.enforced} of {coverage.constraints}</strong>.
        What it cannot is listed below with the reason, because a constraint that looks
        enforced and is not would be worse than a gap.
      </p>

      <div className="cards">
        <Stat n={stats.tables} k="tables" sub={`${stats.areas} areas`} />
        <Stat n={stats.columns} k="columns" />
        <Stat n={coverage.constraints} k="constraints" sub={`${coverage.constraints - derived} written as SQL · ${derived} from fk columns`} />
        <Stat n={`${pct}%`} k="enforced" sub={`${coverage.declaredOnly.length} declared only`} />
      </div>

      <div className="bar" style={{ marginBottom: 18 }}>
        <span className="ok" style={{ width: `${pct}%` }} />
        <span className="no" style={{ width: `${100 - pct}%` }} />
      </div>

      <table className="grid">
        <thead><tr><th>Class</th><th style={{ width: 90 }}>Enforced</th><th style={{ width: 90 }}>Declared</th><th>Coverage</th></tr></thead>
        <tbody>
          {(Object.keys(KIND_LABEL) as ConstraintKind[]).map(k => {
            const v = coverage.byKind[k];
            if (!v?.total) return null;
            const p = Math.round((v.enforced / v.total) * 100);
            return (
              <tr key={k}>
                <td>{KIND_LABEL[k]}</td>
                <td className="tnum">{v.enforced}</td>
                <td className="tnum">{v.total}</td>
                <td>
                  <div className="bar" style={{ maxWidth: 260 }}>
                    <span className="ok" style={{ width: `${p}%` }} />
                    <span className="no" style={{ width: `${100 - p}%` }} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <hr className="rule" />
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2>The {coverage.declaredOnly.length} this kernel does not enforce</h2>
        <div className="row small">
          group by
          <button className={`btn ${group === 'reason' ? 'primary' : ''}`} onClick={() => setGroup('reason')}>reason</button>
          <button className={`btn ${group === 'table' ? 'primary' : ''}`} onClick={() => setGroup('table')}>table</button>
        </div>
      </div>

      {grouped.map(([key, list]) => (
        <div key={key} style={{ marginTop: 14 }}>
          <h3 style={{ marginBottom: 6 }}>
            {key} <span className="muted">· {list.length}</span>
          </h3>
          {list.map(d => (
            <div className="constraint off" key={d.name}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span className="nm">{d.table} · {d.name}</span>
              </div>
              <div className="sql">{d.sql}</div>
              {group === 'table' && <div className="why">{d.reason}</div>}
            </div>
          ))}
        </div>
      ))}

      <hr className="rule" />
      <h2>Three things this kernel imitates rather than enforces</h2>
      <ul className="small dim" style={{ paddingLeft: 18, marginTop: 6 }}>
        <li>
          <strong>Tamper-proofing.</strong> In PostgreSQL a constraint holds against a buggy
          application <em>and</em> against a direct <code>UPDATE</code>. Here it holds against
          the application only — nothing stops a determined person editing IndexedDB by hand.
        </li>
        <li>
          <strong>Deferred uniques.</strong> <code>DEFERRABLE INITIALLY DEFERRED</code> is
          imitated by checking those constraints at commit rather than per statement. With one
          browser and no concurrency the difference does not show, which is exactly why it is
          worth saying that it is an imitation.
        </li>
        <li>
          <strong>Nullability.</strong> {audit.nullabilityDeclared ? '' : 'The design’s column list has no nullability column, so no NOT NULL is enforced anywhere — only the columns a primary key names.'}
        </li>
      </ul>
    </div>
  );
}
