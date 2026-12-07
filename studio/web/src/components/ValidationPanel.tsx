/* What the validator found, and where it is.

   Errors block the publish and cannot be waived. A warning can be accepted,
   but only with a reason — the database refuses a waiver without one, so the
   prompt here is not a formality. */
import { useState } from 'react';
import { api, type Finding, type Validation } from '../lib/api';
import type { Selection } from './Canvas';

export function ValidationPanel(
  { validation, running, onSelect, onChanged, editable }:
  { validation: Validation | null; running: boolean; editable: boolean;
    onSelect: (s: Selection) => void; onChanged: () => void },
) {
  const [open, setOpen] = useState(true);

  if (!validation) {
    return (
      <section className="validation empty">
        <button className="validation-head" onClick={() => setOpen(!open)}>
          <span className="pill">not validated</span>
          <span className="muted">This version has not been checked yet.</span>
        </button>
      </section>
    );
  }

  const live = validation.findings.filter((f) => !f.waived);
  const errors = live.filter((f) => f.severity === 'error');
  const warnings = live.filter((f) => f.severity === 'warning');
  const waived = validation.findings.filter((f) => f.waived);

  const jump = (f: Finding) => {
    if (!f.entity_id) return;
    const kind = f.entity_type === 'stages' ? 'stage'
      : f.entity_type === 'statuses' ? 'status'
      : f.entity_type === 'status_transitions' ? 'transition' : null;
    if (kind) onSelect({ kind, id: f.entity_id } as Selection);
  };

  return (
    <section className={`validation ${validation.result}`}>
      <button className="validation-head" onClick={() => setOpen(!open)}>
        <span className={`pill ${errors.length ? 'err' : warnings.length ? 'warn' : 'ok'}`}>
          {running ? 'checking…'
            : errors.length ? `${errors.length} error${errors.length === 1 ? '' : 's'}`
            : warnings.length ? `${warnings.length} warning${warnings.length === 1 ? '' : 's'}`
            : 'passes'}
        </span>
        <span className="muted">
          {errors.length
            ? 'Publishing is refused while any error stands.'
            : warnings.length
              ? 'Warnings do not block a publish.'
              : 'Nothing to fix.'}
        </span>
        {waived.length > 0 && <span className="muted">· {waived.length} waived</span>}
        <span className="validation-toggle">{open ? '▾' : '▸'}</span>
      </button>

      {open && (
        <ul className="finding-list">
          {[...errors, ...warnings].map((f) => (
            <li key={f.id} className={f.severity}>
              <button className="finding-main" onClick={() => jump(f)}>
                <span className={`sev ${f.severity}`}>{f.severity}</span>
                <span className="finding-message">{f.message}</span>
                <code className="finding-code">{f.code}</code>
              </button>
              {f.severity === 'warning' && editable && (
                <WaiveButton onWaive={async (reason) => { await api.waive(f.id, reason); onChanged(); }} />
              )}
            </li>
          ))}
          {waived.map((f) => (
            <li key={f.id} className="waived">
              <button className="finding-main" onClick={() => jump(f)}>
                <span className="sev waived">waived</span>
                <span className="finding-message">{f.message}</span>
                <span className="muted">— {f.waiver_reason}</span>
              </button>
            </li>
          ))}
          {!live.length && !waived.length && <li className="clean muted">No findings.</li>}
        </ul>
      )}
    </section>
  );
}

function WaiveButton({ onWaive }: { onWaive: (reason: string) => void }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  if (!asking) return <button className="btn btn-sm btn-ghost" onClick={() => setAsking(true)}>Accept</button>;
  return (
    <form className="waive-form" onSubmit={(e) => { e.preventDefault(); onWaive(reason); }}>
      <input className="control" autoFocus placeholder="Why is this acceptable?"
             value={reason} onChange={(e) => setReason(e.target.value)} />
      <button className="btn btn-sm" disabled={!reason.trim()}>Accept</button>
      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setAsking(false)}>Cancel</button>
    </form>
  );
}
