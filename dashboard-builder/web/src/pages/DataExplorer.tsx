import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useApp } from '../lib/app-context';

/* What may be read, and what each relation carries.

   A datasource is an allow-list entry, not a connection string: the compiler
   refuses any relation that is not one of these rows, so a workflow cannot
   reach a table nobody registered. The columns come from PostgreSQL's own
   catalogue rather than from a list kept in the app, which is also where the
   compiler's allow-list of identifiers comes from. */
export function DataExplorer() {
  const { role, registry } = useApp();
  const [datasources, setDatasources] = useState<any[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [preview, setPreview] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.datasources().then((r) => {
      setDatasources(r.datasources);
      setActive((a) => a ?? r.datasources[0]?.key ?? null);
    });
  }, []);

  useEffect(() => {
    if (!active) return;
    setBusy(true);
    api.preview(active, role, 25).then(setPreview).finally(() => setBusy(false));
  }, [active, role]);

  const ds = datasources.find((d) => d.key === active);
  const roleLabel = registry.roles.find((r) => r.key === role)?.label ?? role;

  return (
    <div className="page">
      <div className="page-head">
        <h1>Data</h1>
        <p className="lede">
          Three relations are registered. Everything a workflow can read comes from this list, and
          the columns below are read from the database's own catalogue — which is also where the
          compiler gets the set of identifiers it is willing to emit.
        </p>
      </div>

      <div className="ds-tabs">
        {datasources.map((d) => (
          <button key={d.key} className={`ds-tab ${active === d.key ? 'on' : ''}`} onClick={() => setActive(d.key)}>
            <strong>{d.label}</strong>
            <span className="mono muted">{d.schema_name}.{d.relation_name}</span>
          </button>
        ))}
      </div>

      {ds && (
        <>
          <p className="secondary ds-desc">{ds.description}</p>

          <div className="scope-strip">
            <span className="pill accent">{roleLabel}</span>
            <span className="secondary">{ds.row_scopes?.[role]?.label ?? 'all rows'}</span>
            {preview && (
              <>
                <span className="muted">·</span>
                <span className="muted tnum">
                  {preview.rows.length} of {preview.total.toLocaleString()} rows · {preview.ms} ms
                </span>
              </>
            )}
          </div>

          <div className="ds-grid">
            <section className="card ds-columns">
              <h3>Columns <span className="muted tnum">{ds.columns.length}</span></h3>
              <ul>
                {ds.columns.map((c: any) => (
                  <li key={c.name}>
                    <span className="mono">{c.name}</span>
                    <span className={`col-chip t-${c.type}`}>{c.type}</span>
                    <span className="muted">{c.sqlType}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card ds-preview">
              <div className="ds-preview-head">
                <h3>Rows</h3>
                <span className="muted">under the scope above</span>
              </div>
              <div className={`table-scroll ${busy ? 'stale' : ''}`}>
                {preview && (
                  <table className="data-table">
                    <thead>
                      <tr>{preview.columns.map((c: any) => <th key={c.name} className={c.type === 'number' ? 'num' : ''}>{c.name}</th>)}</tr>
                    </thead>
                    <tbody>
                      {preview.rows.map((r: any, i: number) => (
                        <tr key={i}>
                          {preview.columns.map((c: any) => (
                            <td key={c.name} className={c.type === 'number' ? 'num tnum' : ''}>
                              {r[c.name] == null ? <span className="muted">null</span> : String(r[c.name])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              {preview && (
                <details className="ds-sql">
                  <summary className="muted">The statement this preview ran</summary>
                  <pre className="sql-block">{preview.sql}</pre>
                  {preview.params?.length > 0 && (
                    <p className="hint">
                      Bound: {preview.params.map((p: any, i: number) => `$${i + 1} = ${JSON.stringify(p)}`).join(', ')}
                    </p>
                  )}
                </details>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
