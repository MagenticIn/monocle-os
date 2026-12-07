/* One editor per thing you can select. Every control writes straight through
   to the API; there is no local draft to lose and no Save button, because the
   database is already the thing that decides whether the edit is allowed. */
import { useState } from 'react';
import { api, EFFECT_KINDS, TRIGGER_KINDS, type Effect, type MachinePayload, type Stage, type Status, type Transition } from '../lib/api';
import type { Selection } from './Canvas';

interface Props {
  data: MachinePayload;
  roles: any[];
  selection: Selection;
  onChanged: () => void;
  onSelect: (s: Selection) => void;
  onError: (m: string) => void;
}

export function Inspector({ data, roles, selection, onChanged, onSelect, onError }: Props) {
  if (!selection) {
    return (
      <aside className="inspector">
        <div className="inspector-empty">
          <p>Nothing selected.</p>
          <p className="muted">
            Click a stage, a status or a move. {data.editable
              ? 'Drag from the dot on the right of a status onto another to create a move.'
              : 'This version is published, so it is read-only — clone it to a draft to make changes.'}
          </p>
        </div>
      </aside>
    );
  }

  const guard = async (fn: () => Promise<unknown>) => {
    try { await fn(); onChanged(); } catch (e: any) { onError(e.message); }
  };

  if (selection.kind === 'stage') {
    const s = data.stages.find((x) => x.id === selection.id);
    if (!s) return null;
    const inStage = data.statuses.filter((x) => x.stage_id === s.id);
    return (
      <Panel kind="stage" title={s.name} editable={data.editable}
             onDelete={() => guard(async () => { await api.delStage(s.id); onSelect(null); })}>
        <Text label="Name" value={s.name} editable={data.editable}
              onSave={(v) => guard(() => api.patchStage(s.id, { name: v }))} />
        <Text label="Short name" value={s.short_name ?? ''} hint="Used on the journey bar when the full name will not fit"
              editable={data.editable} onSave={(v) => guard(() => api.patchStage(s.id, { short_name: v }))} />
        <Text label="Key" value={s.key} mono editable={data.editable}
              onSave={(v) => guard(() => api.patchStage(s.id, { key: v }))} />
        <Num label="Position" value={s.ordinal} editable={data.editable}
             onSave={(v) => guard(() => api.patchStage(s.id, { ordinal: v }))} />
        <Select label="Owned by" value={s.owner_role_id ?? ''} editable={data.editable}
                options={[{ value: '', label: 'nobody' }, ...roles.map((r) => ({ value: r.id, label: r.name }))]}
                onSave={(v) => guard(() => api.patchStage(s.id, { owner_role_id: v || null }))} />
        <Check label="Shown on Pulse and the journey bar" value={s.is_pipeline_visible} editable={data.editable}
               onSave={(v) => guard(() => api.patchStage(s.id, { is_pipeline_visible: v }))} />
        <Note text={s.source_note} />
        <Sub>{inStage.length} status{inStage.length === 1 ? '' : 'es'}</Sub>
      </Panel>
    );
  }

  if (selection.kind === 'status') {
    const s = data.statuses.find((x) => x.id === selection.id);
    if (!s) return null;
    const ins = data.transitions.filter((t) => t.to_status_id === s.id);
    const outs = data.transitions.filter((t) => t.from_status_id === s.id);
    const nameOf = (id: string | null) => data.statuses.find((x) => x.id === id)?.name ?? 'loan creation';
    return (
      <Panel kind="status" title={s.name} editable={data.editable}
             onDelete={() => guard(async () => { await api.delStatus(s.id); onSelect(null); })}>
        <Text label="Name" value={s.name} editable={data.editable}
              onSave={(v) => guard(() => api.patchStatus(s.id, { name: v }))} />
        <Text label="Key" value={s.key} mono editable={data.editable}
              onSave={(v) => guard(() => api.patchStatus(s.id, { key: v }))} />
        <Select label="In stage" value={s.stage_id} editable={data.editable}
                options={data.stages.map((x) => ({ value: x.id, label: x.name }))}
                onSave={(v) => guard(() => api.patchStatus(s.id, { stage_id: v }))} />
        <Num label="Position in the stage" value={s.ordinal} editable={data.editable}
             onSave={(v) => guard(() => api.patchStatus(s.id, { ordinal: v }))} />

        <div className="flag-set">
          <Check label="Entry — a loan lands here when it enters the stage" value={s.is_entry} editable={data.editable}
                 onSave={(v) => guard(() => api.patchStatus(s.id, { is_entry: v }))} />
          <Check label="Terminal — the loan ends here" value={s.is_terminal} editable={data.editable}
                 onSave={(v) => guard(() => api.patchStatus(s.id, { is_terminal: v }))} />
          <Check label="Repeatable — a loan may come back round to it" value={s.is_repeatable} editable={data.editable}
                 onSave={(v) => guard(() => api.patchStatus(s.id, { is_repeatable: v }))} />
        </div>

        <Sub>Routes in ({ins.length})</Sub>
        {ins.length ? (
          <ul className="route-list">
            {ins.map((t) => (
              <li key={t.id}>
                <button onClick={() => onSelect({ kind: 'transition', id: t.id })}>
                  {nameOf(t.from_status_id)} → <strong>{t.label}</strong>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="warn-inline">Nothing leads here. A loan can never reach this status.</p>}

        <Sub>Routes out ({outs.length})</Sub>
        {outs.length ? (
          <ul className="route-list">
            {outs.map((t) => (
              <li key={t.id}>
                <button onClick={() => onSelect({ kind: 'transition', id: t.id })}>
                  <strong>{t.label}</strong> → {nameOf(t.to_status_id)}
                </button>
              </li>
            ))}
          </ul>
        ) : !s.is_terminal ? (
          <p className="warn-inline">Nothing leads out, and this is not marked terminal. A loan here would be stuck.</p>
        ) : <p className="muted small">None — the loan ends here.</p>}

        <Note text={s.source_note} />
      </Panel>
    );
  }

  if (selection.kind === 'transition') {
    const t = data.transitions.find((x) => x.id === selection.id);
    if (!t) return null;
    const effects = data.effects.filter((e) => e.transition_id === t.id).sort((a, b) => a.ordinal - b.ordinal);
    const nameOf = (id: string | null) => data.statuses.find((x) => x.id === id)?.name ?? 'loan creation';
    return (
      <Panel kind="move" title={t.label} editable={data.editable}
             onDelete={() => guard(async () => { await api.delTransition(t.id); onSelect(null); })}>
        <div className="route-summary">
          <span>{nameOf(t.from_status_id)}</span><span className="arrow">→</span><span>{nameOf(t.to_status_id)}</span>
        </div>

        <Text label="Label on screen" value={t.label} editable={data.editable}
              onSave={(v) => guard(() => api.patchTransition(t.id, { label: v }))} />
        <Text label="Verb on the button" value={t.verb ?? ''} hint="The word the button says when this move is promoted"
              editable={data.editable} onSave={(v) => guard(() => api.patchTransition(t.id, { verb: v }))} />
        <Text label="Key" value={t.key} mono editable={data.editable}
              onSave={(v) => guard(() => api.patchTransition(t.id, { key: v }))} />
        <Select label="What causes it" value={t.trigger_kind} editable={data.editable}
                options={TRIGGER_KINDS.map((k) => ({ value: k, label: k.replace(/_/g, ' ') }))}
                onSave={(v) => guard(() => api.patchTransition(t.id, { trigger_kind: v }))} />
        <Text label="Specifically" value={t.trigger_ref ?? ''} mono
              hint="The template key, the recorded outcome, the webhook event"
              editable={data.editable} onSave={(v) => guard(() => api.patchTransition(t.id, { trigger_ref: v }))} />

        <div className="flag-set">
          <Check label="A return — the loan has held this status before" value={t.is_loop_back} editable={data.editable}
                 onSave={(v) => guard(() => api.patchTransition(t.id, { is_loop_back: v }))} />
          <Check label="A manager may pass the gate with a recorded reason" value={t.allows_override} editable={data.editable}
                 onSave={(v) => guard(() => api.patchTransition(t.id, { allows_override: v }))} />
          <Check label="Active" value={t.active} editable={data.editable}
                 onSave={(v) => guard(() => api.patchTransition(t.id, { active: v }))} />
        </div>

        <Text label="Gate" value={t.gate_note ?? ''} area
              hint="What must be true first. In M5 this becomes a condition row; here it is the sentence."
              editable={data.editable} onSave={(v) => guard(() => api.patchTransition(t.id, { gate_note: v }))} />
        <Text label="Refusal message" value={t.refusal_message ?? ''} area
              hint="What the screen says when the move is not allowed"
              editable={data.editable} onSave={(v) => guard(() => api.patchTransition(t.id, { refusal_message: v }))} />

        <Sub>Effects ({effects.length})</Sub>
        <p className="muted small">What the platform does by itself when this move fires, in order.</p>
        <ol className="effect-list">
          {effects.map((e: Effect) => (
            <li key={e.id}>
              <span className="effect-kind">{e.effect_kind.replace(/_/g, ' ')}</span>
              <span className="mono">{e.target_key}</span>
              <span className={`pill tiny ${e.run_mode === 'outbox' ? '' : 'accent'}`}>{e.run_mode.replace('_', ' ')}</span>
              {e.is_required && <span className="pill tiny warn">required</span>}
              {e.applies_when_note && <div className="effect-when muted">only when {e.applies_when_note}</div>}
              {data.editable && <button className="x" onClick={() => guard(() => api.delEffect(e.id))}>×</button>}
            </li>
          ))}
        </ol>
        {data.editable && (
          <AddEffect onAdd={(kind, target) =>
            guard(() => api.addEffect(data.version.id, { transition_id: t.id, effect_kind: kind, target_key: target }))} />
        )}

        <Note text={t.source_note} />
      </Panel>
    );
  }

  const o = data.overlays.find((x) => x.id === selection.id);
  if (!o) return null;
  return (
    <Panel kind="overlay" title={o.name} editable={false}>
      <p className="muted small">
        An overlay sits across the whole process rather than inside it. A loan carrying one keeps
        the stage and status it already had underneath.
      </p>
      <Text label="Name" value={o.name} editable={data.editable}
            onSave={(v) => guard(() => api.patchOverlay(o.id, { name: v }))} />
      <Select label="Where it shows on Pulse" value={o.pipeline_position} editable={data.editable}
              options={['leftmost', 'rightmost', 'inline', 'hidden'].map((v) => ({ value: v, label: v }))}
              onSave={(v) => guard(() => api.patchOverlay(o.id, { pipeline_position: v }))} />
      <div className="flag-set">
        <Check label="Blocks moves while it is on" value={o.blocks_transitions} editable={data.editable}
               onSave={(v) => guard(() => api.patchOverlay(o.id, { blocks_transitions: v }))} />
        <Check label="A reason is required to set it" value={o.requires_reason_to_set} editable={data.editable}
               onSave={(v) => guard(() => api.patchOverlay(o.id, { requires_reason_to_set: v }))} />
        <Check label="A reason is required to clear it" value={o.requires_reason_to_clear} editable={data.editable}
               onSave={(v) => guard(() => api.patchOverlay(o.id, { requires_reason_to_clear: v }))} />
      </div>
      {o.set_by_note && <><Sub>Who may set it</Sub><p className="small">{o.set_by_note}</p></>}
      {o.clear_by_note && <><Sub>Who may clear it</Sub><p className="small">{o.clear_by_note}</p></>}
      <Note text={o.source_note} />
    </Panel>
  );
}

/* ── pieces ─────────────────────────────────────────────────────────────── */
function Panel({ kind, title, editable, onDelete, children }:
  { kind: string; title: string; editable: boolean; onDelete?: () => void; children: React.ReactNode }) {
  return (
    <aside className="inspector">
      <header className="inspector-head">
        <span className={`pill kind-${kind}`}>{kind}</span>
        <h2>{title}</h2>
      </header>
      <div className="inspector-body">{children}</div>
      {onDelete && editable && (
        <footer className="inspector-foot">
          <button className="btn btn-danger" onClick={onDelete}>Delete this {kind}</button>
        </footer>
      )}
    </aside>
  );
}

function Text({ label, value, onSave, hint, mono, area, editable }:
  { label: string; value: string; onSave: (v: string) => void; hint?: string; mono?: boolean; area?: boolean; editable: boolean }) {
  /* Uncontrolled, and the commit reads the value off the event rather than off
     state. Keeping an edited copy in state and comparing it on blur looked
     fine and was not: typing and blurring inside one tick left the blur
     handler holding the value from before the keystroke, so the save was
     skipped. Reading `e.target.value` has no such window.

     `key` is the server's value, so the field resets when the selection
     changes or a save lands, and never while someone is typing. */
  const cls = `control ${mono ? 'mono' : ''}`;
  const commit = (v: string) => { if (v !== value) onSave(v); };
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {area
        ? <textarea className={cls} rows={2} key={value} defaultValue={value} disabled={!editable}
                    onBlur={(e) => commit(e.target.value)} />
        : <input className={cls} key={value} defaultValue={value} disabled={!editable}
                 onBlur={(e) => commit(e.target.value)}
                 onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

function Num({ label, value, onSave, editable }: { label: string; value: number; onSave: (v: number) => void; editable: boolean }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input className="control" type="number" defaultValue={value} disabled={!editable}
             onBlur={(e) => Number(e.target.value) !== value && onSave(Number(e.target.value))} />
    </label>
  );
}

function Select({ label, value, options, onSave, editable }:
  { label: string; value: string; options: { value: string; label: string }[]; onSave: (v: string) => void; editable: boolean }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <select className="control" value={value} disabled={!editable} onChange={(e) => onSave(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

function Check({ label, value, onSave, editable }: { label: string; value: boolean; onSave: (v: boolean) => void; editable: boolean }) {
  return (
    <label className="check">
      <input type="checkbox" checked={value} disabled={!editable} onChange={(e) => onSave(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

const Sub = ({ children }: { children: React.ReactNode }) => <h3 className="inspector-sub">{children}</h3>;
const Note = ({ text }: { text: string | null }) =>
  text ? <p className="source-note"><span className="source-tag">source</span>{text}</p> : null;

function AddEffect({ onAdd }: { onAdd: (kind: string, target: string) => void }) {
  const [kind, setKind] = useState<string>('send_email');
  const [target, setTarget] = useState('');
  return (
    <div className="add-effect">
      <select className="control" value={kind} onChange={(e) => setKind(e.target.value)}>
        {EFFECT_KINDS.map((k) => <option key={k} value={k}>{k.replace(/_/g, ' ')}</option>)}
      </select>
      <input className="control mono" placeholder="which one" value={target} onChange={(e) => setTarget(e.target.value)} />
      <button className="btn btn-sm" disabled={!target} onClick={() => { onAdd(kind, target); setTarget(''); }}>Add</button>
    </div>
  );
}
