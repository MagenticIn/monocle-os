/* The write path.

   Every edit is exactly one commit — that is what makes the journal an undo
   stack — and every refusal reaches the person who caused it rather than the
   console. A control on a published version is disabled *and* would be refused:
   the disabling is a courtesy, the refusal is the guarantee.  */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp } from './hooks.ts';
import type { Row } from '../db/types.ts';

/** Runs a transaction and puts any refusal in front of the person. */
export function useCommit() {
  const { db, user, show } = useApp();
  const actor = user === 'dan' ? 'u-dan' : user === 'sam' ? 'u-sam' : 'u-priya';
  return (label: string, body: Parameters<typeof db.tx>[1]): boolean => {
    const out = db.as(actor).tx(label, body);
    if (!out.ok) { show(out.refusals); return false; }
    return true;
  };
}

/** Whether the version on screen can be edited, and why not when it cannot. */
export function useEditable(): { editable: boolean; reason: string; version: Row | null } {
  const { db, versionId, version } = useApp();
  void version;
  const v = db.rows('workflow_versions', { id: versionId })[0] ?? null;
  if (!v) return { editable: false, reason: 'No version is selected.', version: null };
  if (v.status === 'draft') return { editable: true, reason: '', version: v };
  return {
    editable: false,
    version: v,
    reason: `v${String(v.version)} is ${String(v.status)}. Published configuration is sealed — clone it to a new draft to make changes.`,
  };
}

/* ── Controls ──────────────────────────────────────────────────────────────── */

interface BaseProps { disabled?: boolean; title?: string }

export function EditableText({
  value, onSave, placeholder, mono, wide, ...base
}: BaseProps & {
  value: string; onSave(next: string): void; placeholder?: string; mono?: boolean; wide?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { if (editing) input.current?.select(); }, [editing]);
  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);

  if (!editing) {
    return (
      <button
        className={`cell ${base.disabled ? 'locked' : ''} ${mono ? 'mono' : ''}`}
        disabled={base.disabled} title={base.title}
        onClick={() => setEditing(true)}
        style={wide ? { width: '100%' } : undefined}
      >
        {value || <span className="muted">{placeholder ?? '—'}</span>}
      </button>
    );
  }
  const commit = (): void => {
    setEditing(false);
    if (draft !== value) onSave(draft);
  };
  return (
    <input
      ref={input} className={`control ${mono ? 'mono' : ''}`} value={draft}
      style={wide ? { width: '100%' } : undefined}
      onChange={e => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={e => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') { setDraft(value); setEditing(false); }
      }}
    />
  );
}

export function EditableSelect({
  value, options, onSave, ...base
}: BaseProps & { value: string; options: { value: string; label: string }[]; onSave(next: string): void }) {
  return (
    <select
      className="control" value={value} disabled={base.disabled} title={base.title}
      onChange={e => onSave(e.target.value)}
    >
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function EditableBool({
  value, onSave, label, ...base
}: BaseProps & { value: boolean; onSave(next: boolean): void; label?: string }) {
  return (
    <label className="row small" style={{ gap: 5, cursor: base.disabled ? 'default' : 'pointer' }} title={base.title}>
      <input type="checkbox" checked={value} disabled={base.disabled} onChange={e => onSave(e.target.checked)} />
      {label}
    </label>
  );
}

/** A banner saying why the screen is read-only, with the way out. */
export function SealedBanner({ reason, onClone }: { reason: string; onClone?: () => void }) {
  return (
    <div className="sealed">
      <span>{reason}</span>
      {onClone && <button className="btn" onClick={onClone}>Clone to a new draft</button>}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="field">
      <span className="k">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}
