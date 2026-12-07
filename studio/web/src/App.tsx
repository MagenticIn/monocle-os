import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, type MachinePayload } from './lib/api';
import { Canvas, type Selection } from './components/Canvas';
import { Inspector } from './components/Inspector';
import { ValidationPanel } from './components/ValidationPanel';
import { PublishConsole } from './components/PublishConsole';

export function App() {
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [versionId, setVersionId] = useState<string | null>(null);
  const [data, setData] = useState<MachinePayload | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null);
  const [validating, setValidating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [boot, setBoot] = useState<string | null>(null);

  const say = useCallback((text: string, bad = false) => {
    setToast({ text, bad });
    setTimeout(() => setToast(null), bad ? 6000 : 3000);
  }, []);

  useEffect(() => {
    Promise.all([api.workflows(), api.roles()])
      .then(([w, r]) => {
        setWorkflows(w.workflows);
        setRoles(r.roles);
        const all = w.workflows.flatMap((d: any) => d.versions);
        setVersionId((all.find((v: any) => v.status === 'draft') ?? all[0])?.id ?? null);
      })
      .catch((e) => setBoot(e.message));
  }, []);

  const load = useCallback(async () => {
    if (!versionId) return;
    try { setData(await api.version(versionId)); }
    catch (e: any) { say(e.message, true); }
  }, [versionId, say]);

  useEffect(() => { void load(); }, [load]);

  const refreshAll = useCallback(async () => {
    const w = await api.workflows();
    setWorkflows(w.workflows);
    await load();
  }, [load]);

  /* Which rows the validator is complaining about, so the canvas can mark them. */
  const problemIds = useMemo(() => {
    const s = new Set<string>();
    for (const f of data?.validation?.findings ?? []) {
      if (!f.waived && f.entity_id) s.add(f.entity_id);
    }
    return s;
  }, [data]);

  const validate = async () => {
    if (!versionId) return;
    setValidating(true);
    try {
      const r = await api.validate(versionId);
      await load();
      say(r.result === 'fail'
        ? `${r.error_count} error${r.error_count === 1 ? '' : 's'} — publishing is refused`
        : r.result === 'pass_with_warnings'
          ? `Passes, with ${r.warning_count} warning${r.warning_count === 1 ? '' : 's'}`
          : 'Passes', r.result === 'fail');
    } catch (e: any) { say(e.message, true); }
    finally { setValidating(false); }
  };

  const clone = async () => {
    if (!versionId) return;
    try {
      const d = await api.clone(versionId, 'Draft from the studio');
      const w = await api.workflows();
      setWorkflows(w.workflows);
      setVersionId(d.id);
      say(`Version ${d.version} created as a draft`);
    } catch (e: any) { say(e.message, true); }
  };

  const connect = async (from: string, to: string) => {
    if (!data) return;
    const a = data.statuses.find((s) => s.id === from)!;
    const b = data.statuses.find((s) => s.id === to)!;
    try {
      const t = await api.addTransition(data.version.id, {
        from_status_id: from, to_status_id: to,
        key: `${a.key}__${b.key}`.replace(/\./g, '_'),
        label: `${a.name} → ${b.name}`,
      });
      await load();
      setSelection({ kind: 'transition', id: t.id });
    } catch (e: any) { say(e.message, true); }
  };

  const addStatus = async (stageId: string) => {
    if (!data) return;
    const stage = data.stages.find((s) => s.id === stageId)!;
    const n = data.statuses.filter((s) => s.stage_id === stageId).length + 1;
    try {
      const s = await api.addStatus(data.version.id, {
        stage_id: stageId, name: 'New status', key: `${stage.key}.new_${n}`,
      });
      await load();
      setSelection({ kind: 'status', id: s.id });
    } catch (e: any) { say(e.message, true); }
  };

  const addStage = async () => {
    if (!data) return;
    try {
      const s = await api.addStage(data.version.id, { name: 'New stage', key: `stage_${data.stages.length + 1}` });
      await load();
      setSelection({ kind: 'stage', id: s.id });
    } catch (e: any) { say(e.message, true); }
  };

  if (boot) return <div className="boot"><h1>The API is not answering</h1><p className="muted">{boot}</p>
    <p className="muted">Start it from <code>studio/</code> with <code>bun run dev:server</code>.</p></div>;
  if (!data) return <div className="boot"><p className="muted">Loading the stage machine…</p></div>;

  const all = workflows.flatMap((d: any) => d.versions.map((v: any) => ({ ...v, def: d })));
  const v = data.version;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">Stage machine</span>
          <span className="brand-sub">Monocle OS Studio</span>
        </div>

        <div className="version-picker">
          <select className="control" value={versionId ?? ''} onChange={(e) => { setVersionId(e.target.value); setSelection(null); }}>
            {all.map((x: any) => (
              <option key={x.id} value={x.id}>
                {x.def.name} · v{x.version} · {x.status}{x.label ? ` — ${x.label}` : ''}
              </option>
            ))}
          </select>
          <span className={`pill ${v.status === 'published' ? 'ok' : v.status === 'draft' ? 'accent' : ''}`}>{v.status}</span>
          {!data.editable && <span className="muted small">sealed — clone it to edit</span>}
        </div>

        <div className="topbar-right">
          <button className="btn" onClick={validate} disabled={validating}>
            {validating ? 'Checking…' : 'Validate'}
          </button>
          <button className="btn" onClick={clone}>Clone to draft</button>
          <button className="btn btn-primary" onClick={() => setPublishing(true)} disabled={!data.editable}>
            Publish…
          </button>
        </div>
      </header>

      <div className="body">
        <div className="middle">
          <Canvas
            stages={data.stages} statuses={data.statuses} transitions={data.transitions}
            overlays={data.overlays} selection={selection} problemIds={problemIds}
            editable={data.editable}
            onSelect={setSelection} onConnect={connect}
            onAddStatus={addStatus} onAddStage={addStage}
          />
          <ValidationPanel
            validation={data.validation} running={validating} editable={data.editable}
            onSelect={setSelection} onChanged={load}
          />
        </div>

        <Inspector
          data={data} roles={roles} selection={selection}
          onChanged={load} onSelect={setSelection} onError={(m) => say(m, true)}
        />
      </div>

      {publishing && (
        <PublishConsole data={data} onClose={() => setPublishing(false)}
                        onPublished={() => { void refreshAll(); }} />
      )}

      {toast && <div className={`toast ${toast.bad ? 'bad' : ''}`}>{toast.text}</div>}
    </div>
  );
}
