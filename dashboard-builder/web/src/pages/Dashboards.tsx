import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';

export function Dashboards() {
  const [dashboards, setDashboards] = useState<any[]>([]);
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.dashboards(), api.workflows()])
      .then(([d, w]) => { setDashboards(d.dashboards); setWorkflows(w.workflows); })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="page">
      <div className="page-head">
        <h1>Dashboards</h1>
        <p className="lede">
          A dashboard is a set of bindings — each widget names a workflow, a chart type and which
          column goes on which axis. It holds no query and no data of its own, so changing a
          workflow changes every widget bound to it.
        </p>
      </div>

      {loading ? <div className="empty muted">Loading…</div> : (
        <>
          <div className="dash-list">
            {dashboards.map((d) => (
              <Link key={d.key} to={`/dashboards/${d.key}`} className="card dash-card">
                <h3>{d.name}</h3>
                <p className="secondary">{d.description}</p>
                <div className="dash-card-foot muted">
                  {d.widget_count} widget{d.widget_count === 1 ? '' : 's'}
                  {d.key.startsWith('tour-') && <span className="pill accent">built by the tour</span>}
                </div>
              </Link>
            ))}
            {!dashboards.length && (
              <div className="empty">
                No dashboards yet. Build a workflow in the Studio and bind it to one —
                or run the guided tour and watch it happen.
              </div>
            )}
          </div>

          <h2 className="section-head">Workflows</h2>
          <p className="secondary section-lede">
            Seven steps at most, compiled to one statement. A workflow can feed any number of widgets.
          </p>
          <div className="card table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Workflow</th><th>Reads</th><th className="num">Steps</th>
                  <th className="num">Widgets</th><th>State</th><th></th>
                </tr>
              </thead>
              <tbody>
                {workflows.map((w) => (
                  <tr key={w.key}>
                    <td>
                      <Link to={`/studio/${w.key}`}>{w.name}</Link>
                      <div className="muted cell-sub">{w.description}</div>
                    </td>
                    <td className="muted">{w.datasource_label}</td>
                    <td className="num tnum">{w.step_count}</td>
                    <td className="num tnum">{w.widget_count}</td>
                    <td><span className={`pill ${w.state === 'published' ? 'ok' : ''}`}>{w.state}</span></td>
                    <td className="num"><Link to={`/studio/${w.key}`} className="btn btn-sm">Open</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
