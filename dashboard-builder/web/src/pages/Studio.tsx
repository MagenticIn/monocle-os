/* The Studio — where a workflow is built.

   Editing compiles; it does not run. That split is deliberate and is the
   thing the guided tour leans on: a compile is free and immediate, so the SQL
   panel and the error marker are live on every keystroke, and a run is a
   round trip you asked for. It also means a workflow that cannot compile can
   never reach a dashboard, because publishing goes through a run. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, type Column, type RunResult, type Workflow } from '../lib/api';
import { useApp } from '../lib/app-context';
import { useTourCommands } from '../components/tour/TourEngine';
import { Canvas } from '../components/Canvas';
import { Inspector } from '../components/Inspector';
import { Chart } from '../components/charts/Charts';
import { titleCase } from '../lib/format';

export function Studio() {
  const { key } = useParams();
  return key ? <Editor workflowKey={key} /> : <Gallery />;
}

/* ── picking one, or starting one ───────────────────────────────────────── */
function Gallery() {
  const navigate = useNavigate();
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [datasources, setDatasources] = useState<any[]>([]);
  const [draft, setDraft] = useState({ name: '', description: '', datasource_key: '' });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.workflows().then((r) => setWorkflows(r.workflows));
    api.datasources().then((r) => { setDatasources(r.datasources); setDraft((d) => ({ ...d, datasource_key: r.datasources[0]?.key ?? '' })); });
  }, []);

  const create = async () => {
    try {
      const wf = await api.createWorkflow(draft);
      navigate(`/studio/${wf.key}`);
    } catch (e: any) { setError(e.message); }
  };

  useTourCommands({
    'studio.create': async (args: any) => {
      const wf = await api.createWorkflow(args);
      navigate(`/studio/${wf.key}`);
    },
  });

  return (
    <div className="page">
      <div className="page-head">
        <h1>Studio</h1>
        <p className="lede">
          A workflow is a chain: read a relation, shape the rows, hand them over. It compiles
          to one SQL statement — the canvas and the statement are the same thing in two notations.
        </p>
      </div>

      <div className="studio-gallery">
        <section className="card new-workflow" data-tour="new-workflow">
          <h3>New workflow</h3>
          <label className="ifield">
            <span className="ifield-label">Name</span>
            <input className="control" value={draft.name} data-tour="new-workflow-name"
                   placeholder="Vendor slip by month"
                   onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </label>
          <label className="ifield">
            <span className="ifield-label">Reads from</span>
            <select className="control" value={draft.datasource_key} data-tour="new-workflow-datasource"
                    onChange={(e) => setDraft({ ...draft, datasource_key: e.target.value })}>
              {datasources.map((d) => <option key={d.key} value={d.key}>{d.label} — {d.schema_name}.{d.relation_name}</option>)}
            </select>
          </label>
          <label className="ifield">
            <span className="ifield-label">What it is for</span>
            <input className="control" value={draft.description}
                   onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          </label>
          {error && <p className="err-text">{error}</p>}
          <button className="btn btn-primary" disabled={!draft.name} onClick={create} data-tour="new-workflow-create">
            Create
          </button>
          <p className="hint">It arrives with a Source and an Output already wired, so the first thing you see is a legal chain.</p>
        </section>

        <section>
          <h2 className="section-head">Existing workflows</h2>
          <div className="wf-list">
            {workflows.map((w) => (
              <Link key={w.key} to={`/studio/${w.key}`} className="card wf-card">
                <h3>{w.name}</h3>
                <p className="secondary">{w.description}</p>
                <div className="muted wf-card-foot">
                  <span>{w.datasource_label}</span>
                  <span className="tnum">{w.step_count} steps · {w.widget_count} widgets</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

/* ── the editor ─────────────────────────────────────────────────────────── */
type Tab = 'results' | 'sql' | 'plan';

function Editor({ workflowKey }: { workflowKey: string }) {
  const { role, registry, toast } = useApp();
  const navigate = useNavigate();

  const [wf, setWf] = useState<Workflow | null>(null);
  const [compiled, setCompiled] = useState<RunResult | null>(null);
  const [ran, setRan] = useState<RunResult | null>(null);
  const [stale, setStale] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('results');
  const [running, setRunning] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const undoRef = useRef<Record<string, any> | null>(null);

  /* Load, then compile. Compiling never touches the database, so it can happen
     on every edit without costing a round trip to the data. */
  const compileFrom = useCallback(async (w: Workflow) => {
    const c = await api.compile(w.key, role);
    setCompiled(c);
    return c;
  }, [role]);

  const refresh = useCallback(async (selectKey?: string) => {
    const w = await api.workflow(workflowKey);
    setWf(w);
    if (selectKey) setSelected(selectKey);
    else setSelected((s) => (s && w.nodes.some((n) => n.key === s) ? s : w.nodes[0]?.key ?? null));
    await compileFrom(w);
    return w;
  }, [workflowKey, compileFrom]);

  useEffect(() => {
    let live = true;
    api.workflow(workflowKey)
      .then(async (w) => {
        if (!live) return;
        setWf(w);
        setSelected((s) => (s && w.nodes.some((n) => n.key === s) ? s : w.nodes[0]?.key ?? null));
        await compileFrom(w);
        setStale(true);
        setRan(null);
      })
      .catch((e) => toast(e.message, 'error'));
    return () => { live = false; };
  }, [workflowKey, compileFrom, toast]);

  const run = useCallback(async (nextTab: Tab = 'results') => {
    setRunning(true);
    try {
      const r = await api.run(workflowKey, role);
      setCompiled(r);
      if (r.ok) { setRan(r); setStale(false); }
      setTab(nextTab);
      return r;
    } finally { setRunning(false); }
  }, [workflowKey, role]);

  /* ── edits ────────────────────────────────────────────────────────────── */
  const addNode = useCallback(async (type: string) => {
    const r = await api.addNode(workflowKey, { type });
    setWf(r);
    setSelected(r.added);
    setStale(true);
    await compileFrom(r);
  }, [workflowKey, compileFrom]);

  const setConfig = useCallback(async (nodeKey: string, config: Record<string, any>) => {
    // Optimistic: the inspector must not lag a keystroke behind the input.
    setWf((w) => w && { ...w, nodes: w.nodes.map((n) => (n.key === nodeKey ? { ...n, config } : n)) });
    setStale(true);
    const r = await api.patchNode(workflowKey, nodeKey, { config });
    setWf(r);
    await compileFrom(r);
  }, [workflowKey, compileFrom]);

  const rename = useCallback(async (nodeKey: string, label: string) => {
    setWf((w) => w && { ...w, nodes: w.nodes.map((n) => (n.key === nodeKey ? { ...n, label } : n)) });
    await api.patchNode(workflowKey, nodeKey, { label });
  }, [workflowKey]);

  const removeNode = useCallback(async (nodeKey: string) => {
    const r = await api.deleteNode(workflowKey, nodeKey);
    setWf(r); setStale(true); setSelected(r.nodes[0]?.key ?? null);
    await compileFrom(r);
  }, [workflowKey, compileFrom]);

  const move = useCallback((nodeKey: string, x: number, y: number) => {
    void api.patchNode(workflowKey, nodeKey, { pos_x: x, pos_y: y });
    setWf((w) => w && { ...w, nodes: w.nodes.map((n) => (n.key === nodeKey ? { ...n, pos_x: x, pos_y: y } : n)) });
  }, [workflowKey]);

  /* ── tour commands ────────────────────────────────────────────────────── */
  /* Resolve a step by its type rather than its key. The server allocates node
     keys, so a tour that hardcoded them broke the moment the allocation
     changed — and broke silently, by configuring whichever node happened to
     hold that key. */
  const stepOfType = useCallback((type: string, nth = 0) => {
    const matches = (wf?.nodes ?? []).filter((n) => n.type === type);
    const found = matches[nth];
    if (!found) throw new Error(`the tour asked for the ${type} step and this workflow has none`);
    return found.key;
  }, [wf]);

  useTourCommands({
    'studio.selectNode': ({ key }: any) => setSelected(key),
    'studio.selectStep': ({ type, nth }: any) => setSelected(stepOfType(type, nth)),
    'studio.configureStep': ({ type, nth, config }: any) => setConfig(stepOfType(type, nth), config),
    'studio.setConfig': ({ key, config }: any) => setConfig(key, config),
    'studio.addNode': ({ type }: any) => addNode(type),
    'studio.setTab': ({ tab }: any) => setTab(tab),
    'studio.run': () => run(),
    'studio.runAndPreview': ({ tab }: any) => run(tab ?? 'results'),
    'studio.publish': async ({ dashboard, widget }: any) => {
      const r = await run();
      if (!r.ok) throw new Error(r.error?.message ?? 'the workflow does not compile');
      await api.createDashboard(dashboard);
      await api.addWidget(dashboard.key, { ...widget, workflow_key: workflowKey });
      toast(`Bound to ${dashboard.name}`);
    },
    // The explainer tour breaks a sort on purpose, then puts it back. Both go
    // through the same PATCH a person would use, so the failure is genuine.
    'studio.demoBadSort': async () => {
      const sort = wf?.nodes.find((n) => n.type === 'sort');
      if (!sort) throw new Error('this workflow has no Sort to break');
      undoRef.current = { key: sort.key, config: sort.config };
      setTab('results');
      await setConfig(sort.key, { by: [{ column: 'total_loan_amount', dir: 'desc' }] });
    },
    'studio.undoBadSort': async () => {
      const prev = undoRef.current;
      if (prev) { await setConfig(prev.key, prev.config); undoRef.current = null; }
    },
  });

  const plan = compiled?.plan ?? [];
  const node = wf?.nodes.find((n) => n.key === selected) ?? null;

  /* The columns legal at the selected step are the compiler's own answer:
     whatever the step before it handed on. */
  const available: Column[] = useMemo(() => {
    if (!wf || !node) return [];
    const i = plan.findIndex((p) => p.nodeKey === node.key);
    if (i > 0) return plan[i - 1].columnsAfter;
    if (i === 0) return wf.columns;
    // The step failed to compile, so use the last thing that did.
    return plan.length ? plan[plan.length - 1].columnsAfter : wf.columns;
  }, [wf, node, plan]);

  if (!wf) return <div className="page"><div className="empty muted">Loading the workflow…</div></div>;

  const outputKind = wf.nodes.find((n) => n.type === 'output')?.config?.preview ?? 'table';
  const previewRows = ran?.rows ?? [];

  return (
    <div className="studio">
      <header className="studio-bar">
        <div className="studio-title">
          <Link to="/studio" className="muted back">Studio</Link>
          <h1>{wf.name}</h1>
          <span className="pill">{wf.datasource.schema_name}.{wf.datasource.relation_name}</span>
          {stale && <span className="pill">not run since last edit</span>}
        </div>
        <div className="studio-actions">
          <button className="btn btn-sm" onClick={() => api.tidy(workflowKey).then(setWf)}>Tidy</button>
          <button className="btn btn-primary" data-tour="run" disabled={running} onClick={() => void run()}>
            {running ? 'Running…' : 'Run'}
          </button>
          <button className="btn" data-tour="add-to-dashboard" onClick={() => setPublishing(true)}>
            Add to a dashboard
          </button>
        </div>
      </header>

      {!compiled?.ok && compiled?.error && (
        <div className="error-banner" data-tour="error-banner">
          <strong>This workflow does not compile.</strong>
          <span>{compiled.error.message}</span>
          {compiled.error.nodeKey && (
            <button className="btn btn-sm" onClick={() => setSelected(compiled.error!.nodeKey!)}>
              Show the step
            </button>
          )}
        </div>
      )}

      <div className="studio-body">
        <nav className="palette" data-tour="palette">
          <p className="palette-head muted">Add a step</p>
          {registry.nodeTypes.filter((t: any) => t.type !== 'source').map((t: any) => (
            <button key={t.type} className={`palette-item accent-${t.accent}`}
                    data-tour={`palette-${t.type}`} onClick={() => void addNode(t.type)}
                    disabled={t.type === 'output' && wf.nodes.some((n) => n.type === 'output')}>
              <span className="palette-label">{t.label}</span>
              <span className="palette-blurb">{t.blurb}</span>
            </button>
          ))}
        </nav>

        <div className="studio-centre">
          <Canvas
            workflow={wf}
            plan={plan}
            selected={selected}
            errorNode={compiled?.error?.nodeKey ?? null}
            onSelect={setSelected}
            onMove={move}
            onDelete={(k) => void removeNode(k)}
          />

          <section className="panel" data-tour="sql-panel">
            <div className="panel-tabs">
              {(['results', 'sql', 'plan'] as Tab[]).map((t) => (
                <button key={t} className={`panel-tab ${tab === t ? 'on' : ''}`} data-tour={`tab-${t}`}
                        onClick={() => setTab(t)}>
                  {t === 'results' ? 'Results' : t === 'sql' ? 'Compiled SQL' : 'Plan'}
                </button>
              ))}
              <div className="panel-meta muted">
                {compiled?.scope && <span className="pill accent">{compiled.scope.label}</span>}
                {ran?.ms != null && <span className="tnum">{ran.rows?.length ?? 0} rows · {ran.ms} ms</span>}
              </div>
            </div>

            <div className="panel-body">
              {tab === 'results' && (
                ran?.ok ? (
                  <div className={`preview ${outputKind === 'table' ? 'single' : ''}`} data-tour="result-rows">
                    {/* Previewing "as a table" beside the result table drew the
                        same rows twice; the result table is already that view. */}
                    {outputKind !== 'table' && (
                      <div className="preview-chart">
                        <Chart kind={outputKind} rows={previewRows} encoding={guessEncoding(outputKind, ran)} />
                      </div>
                    )}
                    <ResultTable result={ran} />
                  </div>
                ) : (
                  <div className="panel-empty muted">
                    {!compiled
                      ? 'Compiling…'
                      : compiled.ok
                        ? 'Compiled but not run. Press Run — that is the round trip to PostgreSQL.'
                        : 'Fix the compile error above, then run.'}
                  </div>
                )
              )}

              {tab === 'sql' && (
                <div className="sql-view">
                  {plan.length ? plan.map((s) => (
                    <div key={s.nodeKey} className={`cte ${selected === s.nodeKey ? 'on' : ''}`}
                         data-tour={`cte-${s.nodeKey}`} onMouseEnter={() => setSelected(s.nodeKey)}>
                      <div className="cte-head">
                        <span className="mono">{s.cte}</span>
                        <span className="muted">{s.label} — {s.note}</span>
                      </div>
                      <pre className="sql-block">{s.sql}</pre>
                    </div>
                  )) : <div className="panel-empty muted">Nothing compiled yet.</div>}
                  {compiled?.params?.length ? (
                    <div className="params">
                      <span className="muted">Bound parameters</span>
                      {compiled.params.map((p, i) => (
                        <span key={i} className="pill mono">${i + 1} = {JSON.stringify(p)}</span>
                      ))}
                    </div>
                  ) : <p className="hint">No bound parameters — this chain has no literal values in it.</p>}
                </div>
              )}

              {tab === 'plan' && (
                <div className="plan-view">
                  {plan.map((s, i) => (
                    <div key={s.nodeKey} className={`plan-step ${selected === s.nodeKey ? 'on' : ''}`}
                         data-tour={`plan-step-${s.nodeKey}`} onClick={() => setSelected(s.nodeKey)}>
                      <div className="plan-step-head">
                        <span className="plan-index tnum">{i + 1}</span>
                        <strong>{s.label}</strong>
                        <span className="pill">{s.type}</span>
                        <span className="mono muted">{s.cte}</span>
                      </div>
                      <p className="secondary">{s.note}</p>
                      <div className="col-chips">
                        {s.columnsAfter.map((c) => <span key={c.name} className={`col-chip t-${c.type}`}>{c.name}</span>)}
                      </div>
                    </div>
                  ))}
                  {compiled?.unreachable?.length ? (
                    <p className="hint">
                      Not connected to the chain: {compiled.unreachable.join(', ')}. These steps compile to nothing.
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          </section>
        </div>

        {node && (
          <Inspector
            workflow={wf}
            node={node}
            available={available}
            onChange={(cfg) => void setConfig(node.key, cfg)}
            onRename={(label) => void rename(node.key, label)}
          />
        )}
      </div>

      {publishing && (
        <PublishDialog
          workflow={wf}
          columns={compiled?.columns ?? []}
          onClose={() => setPublishing(false)}
          onDone={(dashKey) => { setPublishing(false); toast('Widget added'); navigate(`/dashboards/${dashKey}`); }}
        />
      )}
    </div>
  );
}

function ResultTable({ result }: { result: RunResult }) {
  const rows = result.rows ?? [];
  const cols = result.columns ?? [];
  if (!rows.length) return <p className="panel-empty muted">The statement ran and returned no rows.</p>;
  return (
    <div className="table-scroll preview-table">
      <table className="data-table">
        <thead><tr>{cols.map((c) => <th key={c.name} className={c.type === 'number' ? 'num' : ''}>{c.name}</th>)}</tr></thead>
        <tbody>
          {rows.slice(0, 60).map((r, i) => (
            <tr key={i}>
              {cols.map((c) => (
                <td key={c.name} className={c.type === 'number' ? 'num tnum' : ''}>
                  {r[c.name] == null ? <span className="muted">null</span> : String(r[c.name])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 60 && <p className="hint">Showing 60 of {rows.length} rows.</p>}
    </div>
  );
}

/** A sensible default axis pairing for the Studio preview: the first text or
    date column against the first number. The widget itself is explicit. */
function guessEncoding(kind: string, result: RunResult) {
  const cols = result.columns ?? [];
  const cat = cols.find((c) => c.type === 'date') ?? cols.find((c) => c.type === 'text');
  const num = cols.find((c) => c.type === 'number');
  if (kind === 'kpi') return { value: num?.name ?? cols[0]?.name };
  if (kind === 'table') return {};
  return { x: cat?.name, y: num?.name };
}

/* ── publishing ─────────────────────────────────────────────────────────── */
function PublishDialog(
  { workflow, columns, onClose, onDone }:
  { workflow: Workflow; columns: Column[]; onClose: () => void; onDone: (dashboardKey: string) => void },
) {
  const { registry, toast } = useApp();
  const [dashboards, setDashboards] = useState<any[]>([]);
  const [target, setTarget] = useState('');
  const [newName, setNewName] = useState('');
  const [kind, setKind] = useState('column');
  const [title, setTitle] = useState(workflow.name);
  const [enc, setEnc] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.dashboards().then((r) => { setDashboards(r.dashboards); setTarget(r.dashboards[0]?.key ?? '__new'); });
  }, []);

  useEffect(() => {
    const cat = columns.find((c) => c.type === 'date') ?? columns.find((c) => c.type === 'text');
    const num = columns.find((c) => c.type === 'number');
    setEnc({ x: cat?.name ?? '', y: num?.name ?? '', value: num?.name ?? '' });
  }, [columns]);

  const needs = registry.widgetKinds.find((k) => k.kind === kind)?.needs ?? [];

  const submit = async () => {
    setBusy(true);
    try {
      let dashKey = target;
      if (target === '__new') {
        const d = await api.createDashboard({ name: newName || 'New dashboard' });
        dashKey = d.key;
      }
      const encoding: Record<string, any> = {};
      for (const n of needs) encoding[n] = enc[n];
      if (kind === 'table') encoding.columns = columns.map((c) => c.name);
      await api.addWidget(dashKey, { workflow_key: workflow.key, title, kind, encoding, grid_w: kind === 'kpi' ? 3 : 6, grid_h: kind === 'kpi' ? 1 : 2 });
      onDone(dashKey);
    } catch (e: any) {
      toast(e.message, 'error');
    } finally { setBusy(false); }
  };

  return (
    <div className="modal-scrim" onClick={onClose}>
      <div className="modal card" onClick={(e) => e.stopPropagation()}>
        <h2>Add to a dashboard</h2>
        <p className="secondary">
          The widget stores this binding — the workflow, the chart type and the axes. It keeps no copy
          of the rows, so it shows whatever the workflow returns next time it runs.
        </p>

        <label className="ifield">
          <span className="ifield-label">Dashboard</span>
          <select className="control" value={target} onChange={(e) => setTarget(e.target.value)} data-tour="dashboard-select">
            {dashboards.map((d) => <option key={d.key} value={d.key}>{d.name}</option>)}
            <option value="__new">＋ a new dashboard…</option>
          </select>
        </label>
        {target === '__new' && (
          <label className="ifield">
            <span className="ifield-label">Call it</span>
            <input className="control" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Vendor watch" />
          </label>
        )}

        <label className="ifield">
          <span className="ifield-label">Widget title</span>
          <input className="control" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>

        <div className="ifield">
          <span className="ifield-label">Draw it as</span>
          <div className="kind-picker">
            {registry.widgetKinds.map((k) => (
              <button key={k.kind} className={`kind ${kind === k.kind ? 'on' : ''}`}
                      data-tour={`widget-kind-${k.kind}`} onClick={() => setKind(k.kind)}>
                <strong>{k.label}</strong>
                <span className="muted">{k.blurb}</span>
              </button>
            ))}
          </div>
        </div>

        {needs.map((n) => (
          <label className="ifield" key={n}>
            <span className="ifield-label">{n === 'x' ? 'Category / time axis' : n === 'y' ? 'Value axis' : titleCase(n)}</span>
            <select className="control" value={enc[n] ?? ''} onChange={(e) => setEnc({ ...enc, [n]: e.target.value })}>
              <option value="">choose…</option>
              {columns.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.type})</option>)}
            </select>
          </label>
        ))}

        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={submit} disabled={busy || needs.some((n) => !enc[n])}
                  data-tour="confirm-add-widget">
            {busy ? 'Adding…' : 'Add widget'}
          </button>
        </div>
      </div>
    </div>
  );
}
