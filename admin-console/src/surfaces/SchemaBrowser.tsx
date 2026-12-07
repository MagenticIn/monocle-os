/* The Schema browser.
   "This is where 'the process is data' stops being a claim" — all 101 tables,
   every column, every constraint, green where the kernel enforces it and orange
   where it only declares it, with the live row count beside each table. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import type { Constraint, Table } from '../db/types.ts';

export function SchemaBrowser() {
  const { db, version } = useApp();
  const [selected, setSelected] = useState('workflow_versions');
  const [q, setQ] = useState('');

  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    for (const t of db.tables) out[t.name] = db.count(t.name);
    return out;
  }, [db, version]);

  const needle = q.trim().toLowerCase();
  const table = db.table(selected);

  return (
    <div className="split">
      <div className="list">
        <div className="list-search">
          <input
            className="control" placeholder="Filter 101 tables…"
            value={q} onChange={e => setQ(e.target.value)}
          />
        </div>
        {db.catalogue.areas.map(area => {
          const rows = area.tables
            .map(n => db.table(n)!)
            .filter(t => !needle || t.name.includes(needle) || t.purpose.toLowerCase().includes(needle));
          if (!rows.length) return null;
          return (
            <div key={area.key}>
              <div className="list-area">{area.title.split('—')[0].trim()} · {rows.length}</div>
              {rows.map(t => (
                <button
                  key={t.name} className={t.name === selected ? 'on' : ''}
                  onClick={() => setSelected(t.name)}
                >
                  <span className="mono">{t.name}</span>
                  {t.relation !== 'table' && <span className="chip view">view</span>}
                  <span className="n tnum">{counts[t.name] || ''}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>

      <div className="detail">
        {table && <TableDetail table={table} rows={counts[table.name] ?? 0} />}
      </div>
    </div>
  );
}

function TableDetail({ table, rows }: { table: Table; rows: number }) {
  const enforced = table.constraints.filter(c => c.enforced).length;
  return (
    <div className="pane">
      <header>
        <div className="row" style={{ marginBottom: 6 }}>
          <h1 className="mono" style={{ fontSize: 17 }}>{table.name}</h1>
          <span className={`chip ${table.kind}`}>{table.kind}</span>
          {table.relation !== 'table' && (
            <span className="chip view">
              {table.relation === 'materialized_view' ? 'materialized view' : 'view'}
            </span>
          )}
          {table.pkSource !== 'primary_key' && (
            <span className="chip" title={`The design does not declare a PRIMARY KEY here, so the key is taken from ${table.pkSource === 'marked' ? 'the columns it marks pk' : table.pkSource === 'unique' ? 'the first UNIQUE' : 'nowhere — this table extends a Phase 1 table and the design lists only the columns it adds'}`}>
              key: {table.pkSource}
            </span>
          )}
        </div>
        <p>{table.purpose}</p>
        {table.existing && (
          <p className="small" style={{ marginTop: 6 }}>
            Extends the Phase 1 table <code>{table.existing}</code> — the design lists only
            the columns it adds, which is why some of its constraints below cannot be checked here.
          </p>
        )}
      </header>

      <div className="cards">
        <Stat n={table.columns.length} k="columns" />
        <Stat n={table.constraints.length} k="constraints" sub={`${enforced} enforced`} />
        <Stat n={rows} k="rows in the store" />
        <Stat n={table.indexes.length} k="indexes" sub={table.indexes.length ? table.indexes.slice(0, 2).join(', ') : undefined} />
      </div>

      {table.seedExample && (
        <>
          <h2>The design's own example row</h2>
          <p className="small dim mono" style={{ margin: '6px 0 4px', whiteSpace: 'pre-wrap' }}>{table.seedExample}</p>
        </>
      )}

      <hr className="rule" />
      <h2>Constraints</h2>
      <p className="small muted" style={{ margin: '2px 0 10px' }}>
        Green: the kernel refuses a row that breaks it, quoting this name.
        Orange: declared in the design and not enforced here, with the reason.
      </p>
      {table.constraints.map(c => <ConstraintRow key={c.name} c={c} />)}
      {table.triggers.length > 0 && (
        <p className="small muted" style={{ marginTop: 8 }}>
          Triggers from the registry: {table.triggers.map(t => <code key={t} style={{ marginRight: 8 }}>{t}</code>)}
        </p>
      )}

      <hr className="rule" />
      <h2>Columns</h2>
      <table className="grid" style={{ marginTop: 8 }}>
        <thead>
          <tr><th>Column</th><th>Type</th><th>Key</th><th>References</th><th>Note</th></tr>
        </thead>
        <tbody>
          {table.columns.map(c => (
            <tr key={c.name}>
              <td className="mono">{c.name}</td>
              <td className="mono muted">{c.type}</td>
              <td>{c.key && <span className={`chip ${c.key === 'pk' ? 'good' : ''}`}>{c.key}</span>}</td>
              <td className="mono muted">{c.ref}</td>
              <td className="note">{c.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ConstraintRow({ c }: { c: Constraint }) {
  return (
    <div className={`constraint ${c.enforced ? 'on' : 'off'}`}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span className="nm">{c.name}</span>
        <span className={`chip ${c.enforced ? 'good' : 'warn'}`}>
          {c.enforced ? 'enforced' : 'declared only'}
        </span>
      </div>
      <div className="sql">{c.sql}</div>
      {!c.enforced && c.reason && <div className="why">Not enforced here — {c.reason}.</div>}
      {c.enforced && c.note && <div className="why">{c.note}</div>}
    </div>
  );
}

export function Stat({ n, k, sub }: { n: number | string; k: string; sub?: string }) {
  return (
    <div className="card">
      <div className="n">{typeof n === 'number' ? n.toLocaleString() : n}</div>
      <div className="k">{k}</div>
      {sub && <div className="sub">{sub}</div>}
    </div>
  );
}
