import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, type DashboardData } from '../lib/api';
import { useApp } from '../lib/app-context';
import { WidgetCard } from '../components/WidgetCard';

export function DashboardView() {
  const { key = '' } = useParams();
  const { role, registry, toast } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const first = useRef(true);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      setData(await api.dashboardData(key, role));
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
      first.current = false;
    }
  }, [key, role]);

  useEffect(() => { void load(); }, [load]);

  const remove = async (id: number) => {
    await api.deleteWidget(key, id);
    toast('Widget removed');
    void load();
  };

  const snapshot = async () => {
    try {
      const r = await api.snapshot(key, role);
      toast(r.ok ? `Snapshot written to ${r.bucket}/${r.path}` : r.reason, r.ok ? 'ok' : 'error');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  if (error) return <div className="page"><div className="empty">{error} — <Link to="/dashboards">back to dashboards</Link></div></div>;
  if (!data && busy) return <div className="page"><div className="empty muted">Running every widget…</div></div>;
  if (!data) return null;

  const scope = data.results.find((r) => r.scope)?.scope;
  const roleLabel = registry.roles.find((r) => r.key === role)?.label ?? role;
  const failures = data.results.filter((r) => !r.ok).length;

  return (
    <div className="page">
      <div className="page-head dash-head">
        <div>
          <h1>{data.dashboard.name}</h1>
          <p className="lede">{data.dashboard.description}</p>
        </div>
        <div className="dash-actions">
          <button className="btn" onClick={() => void load()} disabled={busy}>{busy ? 'Running…' : 'Re-run'}</button>
          <button className="btn" onClick={snapshot} title="Write this dashboard's rows and their SQL to object storage">Snapshot</button>
        </div>
      </div>

      {/* The scope is shown, not asserted: this is the WHERE clause the rows
          were actually fetched under, read back off the response. */}
      <div className="scope-strip">
        <span className="pill accent">{roleLabel}</span>
        <span className="secondary">{scope?.label ?? 'all rows'}</span>
        <span className="muted">·</span>
        <span className="muted tnum">
          {data.widgets.length} widgets · {data.ms} ms · {new Date(data.generated_at).toLocaleTimeString()}
        </span>
        {failures > 0 && <span className="pill err">{failures} failed</span>}
      </div>

      <div className="dash-grid" data-tour="dashboard-grid">
        {data.widgets.map((w) => (
          <WidgetCard
            key={w.id}
            widget={w}
            result={data.results.find((r) => r.widget_id === w.id)}
            stale={busy && !first.current}
            onRemove={() => void remove(w.id)}
          />
        ))}
      </div>

      {!data.widgets.length && (
        <div className="empty">
          Nothing bound to this dashboard yet. Open a workflow in the <Link to="/studio">Studio</Link> and publish it here.
        </div>
      )}
    </div>
  );
}
