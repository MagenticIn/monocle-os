import { Fragment, useEffect, useState } from 'react';
import { api } from '../lib/api';

/* Every run, with the statement it issued. The point of keeping this is that
   a number on a dashboard six weeks old can be traced back to the exact SQL
   that produced it, rather than to a description of what it probably was. */
export function Activity() {
  const [runs, setRuns] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [open, setOpen] = useState<number | null>(null);

  const load = () => api.activity().then((d) => { setRuns(d.runs); setEvents(d.events); });
  useEffect(() => { void load(); }, []);

  return (
    <div className="page">
      <div className="page-head">
        <h1>Activity</h1>
        <p className="lede">
          Every compile and every run, kept with the statement it issued and how long it took.
          A failed compile is recorded too — it is a fact about the workflow, not a lost request.
        </p>
      </div>

      <div className="activity-split">
        <section>
          <div className="section-bar">
            <h2 className="section-head">Runs</h2>
            <button className="btn btn-sm" onClick={() => void load()}>Refresh</button>
          </div>
          <div className="card table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>Workflow</th><th>Role</th><th className="num">Rows</th><th className="num">ms</th><th>When</th><th></th></tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  /* A run can render two rows — itself and its SQL — so the
                     key belongs on the fragment, not on the first row. */
                  <Fragment key={r.id}>
                    <tr className={r.status === 'error' ? 'row-error' : ''}>
                      <td>
                        {r.workflow_key}
                        {r.status === 'error' && <div className="cell-sub err-text">{r.error}</div>}
                      </td>
                      <td className="muted">{r.role}</td>
                      <td className="num tnum">{r.row_count ?? '—'}</td>
                      <td className="num tnum">{r.duration_ms}</td>
                      <td className="muted tnum">{new Date(r.ran_at).toLocaleTimeString()}</td>
                      <td className="num">
                        {r.compiled_sql && (
                          <button className="btn btn-sm btn-ghost" onClick={() => setOpen(open === r.id ? null : r.id)}>
                            {open === r.id ? 'hide' : 'SQL'}
                          </button>
                        )}
                      </td>
                    </tr>
                    {open === r.id && (
                      <tr>
                        <td colSpan={6}><pre className="sql-block">{r.compiled_sql}</pre></td>
                      </tr>
                    )}
                  </Fragment>
                ))}
                {!runs.length && <tr><td colSpan={6} className="muted">Nothing has run yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="section-head">Changes</h2>
          <div className="card event-list">
            {events.map((e) => (
              <div className="event" key={e.id}>
                <span className="pill">{e.kind}</span>
                <span className="secondary">{e.subject}</span>
                <span className="muted tnum">{new Date(e.at).toLocaleTimeString()}</span>
              </div>
            ))}
            {!events.length && <p className="muted" style={{ padding: 14 }}>No changes recorded.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
