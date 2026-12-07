/* Validate, compare with the live version, publish.

   The console runs the validator itself before publishing rather than trusting
   whatever run is on the version — so a draft edited after a passing check
   cannot be published on the strength of that check. */
import { useEffect, useState } from 'react';
import { api, type MachinePayload } from '../lib/api';

export function PublishConsole(
  { data, onClose, onPublished }:
  { data: MachinePayload; onClose: () => void; onPublished: () => void },
) {
  const [diff, setDiff] = useState<any>(null);
  const [snapshot, setSnapshot] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string; detail?: any } | null>(null);

  useEffect(() => {
    api.diff(data.version.id).then(setDiff).catch(() => {});
    api.snapshot(data.version.id).then(setSnapshot).catch(() => {});
  }, [data.version.id]);

  const publish = async () => {
    setBusy(true); setResult(null);
    try {
      const r = await api.publish(data.version.id);
      setResult({ ok: true, message: `Published. ${r.byte_size} bytes, hash ${r.hash.slice(0, 12)}…` });
      onPublished();
    } catch (e: any) {
      setResult({ ok: false, message: e.message, detail: e.body?.validation });
    } finally { setBusy(false); }
  };

  const counts = snapshot?.content
    ? {
        stages: snapshot.content.stages?.length ?? 0,
        statuses: snapshot.content.stages?.reduce((n: number, s: any) => n + s.statuses.length, 0) ?? 0,
        transitions: snapshot.content.transitions?.length ?? 0,
        overlays: snapshot.content.overlays?.length ?? 0,
      }
    : null;

  const grouped = (diff?.changes ?? []).reduce((acc: any, c: any) => {
    (acc[c.change] ??= []).push(c); return acc;
  }, {} as Record<string, any[]>);

  return (
    <div className="scrim" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h2>Publish version {data.version.version}</h2>
          <button className="x" onClick={onClose}>×</button>
        </header>

        <div className="modal-body">
          {counts && (
            <div className="snapshot-counts">
              {Object.entries(counts).map(([k, v]) => (
                <div key={k}><strong className="tnum">{v as number}</strong><span>{k}</span></div>
              ))}
            </div>
          )}

          <h3>What changes</h3>
          {!diff ? <p className="muted">Comparing…</p>
            : !diff.against ? <p className="muted">{diff.note}</p>
            : diff.changes.length === 0
              ? <p className="muted">Nothing differs from version {diff.against.version}. Publishing would change nothing.</p>
              : (
                <>
                  <p className="muted small">
                    Against version {diff.against.version} ({diff.against.status}) — {diff.changes.length} change{diff.changes.length === 1 ? '' : 's'}
                  </p>
                  <ul className="diff-list">
                    {['added', 'removed', 'changed'].flatMap((k) => (grouped[k] ?? []).map((c: any) => (
                      <li key={`${c.kind}-${c.key}-${c.change}`} className={c.change}>
                        <span className={`diff-tag ${c.change}`}>{c.change}</span>
                        <span className="diff-kind">{c.kind}</span>
                        <strong>{c.label ?? c.key}</strong>
                        <code className="mono">{c.key}</code>
                        {c.fields && (
                          <ul className="diff-fields">
                            {c.fields.map((f: any) => (
                              <li key={f.field}>
                                {f.field}: <s>{String(f.from ?? '—')}</s> → <strong>{String(f.to ?? '—')}</strong>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    )))}
                  </ul>
                </>
              )}

          {result && (
            <div className={`publish-result ${result.ok ? 'ok' : 'bad'}`}>
              <strong>{result.ok ? 'Published' : 'Refused'}</strong>
              <p>{result.message}</p>
              {result.detail?.findings && (
                <ul>
                  {result.detail.findings.filter((f: any) => f.severity === 'error').map((f: any, i: number) => (
                    <li key={i}>{f.message}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <footer className="modal-foot">
          <p className="muted small">
            Publishing runs the validator again first. A version that does not pass is refused.
          </p>
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={onClose}>Close</button>
            <button className="btn btn-primary" onClick={publish} disabled={busy || !data.editable}>
              {busy ? 'Publishing…' : 'Validate and publish'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
