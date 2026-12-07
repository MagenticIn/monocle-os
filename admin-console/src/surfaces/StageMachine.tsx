/* The stage machine — admin_surfaces.key = stage_editor.

   Lanes are stages, cards are statuses, edges are transitions. Everything the
   machine knows about a status is on its card — entry, terminal, repeatable —
   because those three flags are what the validator reasons about, and a flag
   you cannot see is a flag nobody maintains.

   Dragging from a card's right handle onto another card creates a transition.
   That is the one editing gesture here; everything else is in the inspector.

   On-Hold is drawn as a band across every lane rather than as a card inside
   one, because that is what it is: an overlay the loan carries while keeping
   the status underneath it. */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { useCommit, useEditable, EditableText, Field, SealedBanner } from '../lib/edit.tsx';
import {
  layout, routeEdges, LANE_W, LANE_GAP, NODE_W, NODE_H, NODE_GAP, TOP_PAD, HEADER_H,
} from '../lib/layout.ts';
import { validate, type Finding } from '../engine/validator.ts';
import type { Row } from '../db/types.ts';

type Selection =
  | { kind: 'stage'; id: string }
  | { kind: 'status'; id: string }
  | { kind: 'transition'; id: string }
  | { kind: 'overlay'; id: string }
  | null;

const TRIGGERS = ['manual', 'email_sent', 'reply_recorded', 'system', 'webhook', 'schedule', 'portal'];

export function StageMachine() {
  const { db, version, versionId, user } = useApp();
  const commit = useCommit();
  const { editable, reason } = useEditable();
  const canEdit = editable && user !== 'dan';
  const [selection, setSelection] = useState<Selection>(null);
  const [findings, setFindings] = useState<Finding[] | null>(null);

  const stages = useMemo(
    () => db.rows('stages', { workflow_version_id: versionId }).sort((a, b) => Number(a.ordinal) - Number(b.ordinal)),
    [db, version, versionId],
  );
  const statuses = useMemo(() => db.rows('statuses', { workflow_version_id: versionId }), [db, version, versionId]);
  const transitions = useMemo(() => db.rows('status_transitions', { workflow_version_id: versionId }), [db, version, versionId]);
  const overlays = useMemo(() => db.rows('workflow_overlay_states', { workflow_version_id: versionId }), [db, version, versionId]);
  const effects = useMemo(() => db.rows('workflow_effects', { workflow_version_id: versionId }), [db, version, versionId]);

  /* The canvas outlines the rows a finding names, and clicking a finding
     selects it — which is the whole reason a finding carries an entity_id. */
  const problemIds = useMemo(
    () => new Set((findings ?? []).map(f => f.entityId).filter((x): x is string => Boolean(x))),
    [findings],
  );

  const check = useCallback(() => {
    const out = validate(db, versionId, { actor: 'u-priya', record: false });
    setFindings(out.findings.filter(f => f.step !== 'P1' || f.code.startsWith('cross') || f.code.startsWith('dangling')));
  }, [db, versionId]);

  /* Re-check as the machine changes, so a finding is never about an older
     shape of the graph than the one on screen. */
  useEffect(() => { if (findings) check(); }, [version]);   // eslint-disable-line react-hooks/exhaustive-deps

  const connect = (from: string, to: string): void => {
    const f = statuses.find(s => String(s.id) === from);
    const t = statuses.find(s => String(s.id) === to);
    if (!f || !t) return;
    const fs = stages.find(s => String(s.id) === String(t.stage_id));
    commit(`Add a move · ${String(f.name)} → ${String(t.name)}`, tx => {
      tx.insert('status_transitions', {
        workflow_version_id: versionId,
        key: `${String(fs?.key ?? 'x')}.${slug(String(f.name))}__${slug(String(t.name))}`,
        from_status_id: from, to_status_id: to,
        label: `${String(f.name)} → ${String(t.name)}`, verb: String(t.name),
        trigger_kind: 'manual', is_loop_back: false, allows_override: false,
        ordinal: transitions.length + 1, active: true,
        source_note: 'Drawn in the stage machine',
      });
    });
  };

  const addStatus = (stageId: string): void => {
    const inStage = statuses.filter(s => String(s.stage_id) === stageId);
    const stage = stages.find(s => String(s.id) === stageId);
    const made = commit('Add a status', tx => {
      tx.insert('statuses', {
        workflow_version_id: versionId, stage_id: stageId,
        key: `${String(stage?.key ?? 'stage')}.new_${inStage.length + 1}`,
        name: 'New status', ordinal: inStage.length + 1,
        is_entry: false, is_terminal: false, is_repeatable: false,
        source_note: 'Added in the stage machine',
      });
    });
    if (made) check();
  };

  const addStage = (): void => {
    commit('Add a stage', tx => {
      tx.insert('stages', {
        workflow_version_id: versionId, key: `stage_${stages.length + 1}`,
        name: 'New stage', short_name: 'New stage', ordinal: stages.length + 1,
        is_pipeline_visible: true, source_note: 'Added in the stage machine',
      });
    });
  };

  const errors = (findings ?? []).filter(f => f.severity === 'error').length;

  return (
    <div className="machine">
      <div className="machine-main">
        <div className="topbar" style={{ borderTop: 0 }}>
          <span className="small muted">
            {stages.length} stages · {statuses.length} statuses · {transitions.length} moves
          </span>
          <span className="grow" />
          <button
            className="btn primary" onClick={check}
            title="Looks for a step nothing leads to, a step with no way out, and every other way a loan could get stuck."
          >
            Look for problems
          </button>
          {findings && (
            <span className={`chip ${errors ? 'bad' : findings.length ? 'warn' : 'good'}`}>
              {errors ? `${errors} error${errors === 1 ? '' : 's'}` : findings.length ? `${findings.length} warnings` : 'clean'}
            </span>
          )}
        </div>

        {!editable && <div style={{ padding: '10px 16px 0' }}><SealedBanner reason={reason} /></div>}

        <Canvas
          stages={stages} statuses={statuses} transitions={transitions} overlays={overlays}
          selection={selection} problemIds={problemIds} editable={canEdit}
          onSelect={setSelection} onConnect={connect} onAddStatus={addStatus} onAddStage={addStage}
        />

        {findings && findings.length > 0 && (
          <div className="strip open">
            <p className="small muted" style={{ marginBottom: 6 }}>
              {errors > 0
                ? `${errors} error${errors === 1 ? '' : 's'}. Publishing is refused while any of them stands, and an error cannot be waived.`
                : 'No errors. These are warnings — questions about the process rather than faults in it, and the seed leaves them unwaived on purpose.'}
            </p>
            {findings.map((f, i) => (
              <button
                key={`${f.code}-${f.entityKey}-${i}`} className="find"
                style={{ width: '100%', border: 0, background: 'none', textAlign: 'left' }}
                onClick={() => {
                  if (!f.entityId) return;
                  const kind = f.entityType === 'stages' ? 'stage'
                    : f.entityType === 'statuses' ? 'status'
                    : f.entityType === 'status_transitions' ? 'transition' : 'overlay';
                  setSelection({ kind, id: f.entityId } as Selection);
                }}
              >
                <span className={`sev ${f.severity}`}>{f.severity}</span>
                <span>
                  {f.message}
                  <code className="muted" style={{ marginLeft: 8 }}>{f.code}</code>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <Inspector
        selection={selection} stages={stages} statuses={statuses}
        transitions={transitions} overlays={overlays} effects={effects}
        editable={canEdit} onChange={check} onSelect={setSelection}
      />
    </div>
  );
}

const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/* ── Canvas ────────────────────────────────────────────────────────────────── */

interface CanvasProps {
  stages: Row[]; statuses: Row[]; transitions: Row[]; overlays: Row[];
  selection: Selection; problemIds: Set<string>; editable: boolean;
  onSelect(s: Selection): void;
  onConnect(from: string, to: string): void;
  onAddStatus(stageId: string): void;
  onAddStage(): void;
}

function Canvas(props: CanvasProps) {
  const { stages, statuses, transitions, overlays, selection, problemIds, editable } = props;
  const wrap = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<{ from: string; x: number; y: number; over: string | null } | null>(null);

  const { lanes, placed, width, height } = layout(stages, statuses);
  const edges = routeEdges(transitions, placed, height);

  const point = useCallback((e: { clientX: number; clientY: number }) => {
    const el = wrap.current!;
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left + el.scrollLeft, y: e.clientY - r.top + el.scrollTop };
  }, []);

  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent): void => {
      const p = point(e);
      const hit = [...placed.values()].find(
        n => p.x >= n.x && p.x <= n.x + NODE_W && p.y >= n.y && p.y <= n.y + NODE_H,
      );
      setDrag(d => (d ? { ...d, x: p.x, y: p.y, over: hit && String(hit.status.id) !== d.from ? String(hit.status.id) : null } : d));
    };
    /* The connect happens here rather than inside the state updater: React
       double-invokes an updater in development, which made every drag create
       the transition twice and collide on the key the second time. */
    const up = (): void => {
      if (drag.over) props.onConnect(drag.from, drag.over);
      setDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [drag, placed, point, props]);

  const isSel = (kind: string, id: string): boolean => selection?.kind === kind && selection.id === id;

  return (
    <div className="canvas" ref={wrap}>
      <div className="canvas-inner" style={{ width, height }}>
        {/* An overlay sits across the whole process rather than inside it. */}
        {overlays.filter(o => o.active !== false).map((o, i) => (
          <button
            key={String(o.id)}
            className={`overlay-band ${isSel('overlay', String(o.id)) ? 'on' : ''}`}
            style={{ top: 16 + i * 34, width: width - 80 }}
            onClick={() => props.onSelect({ kind: 'overlay', id: String(o.id) })}
          >
            <span className="overlay-tag">overlay</span>
            <strong>{String(o.name)}</strong>
            <span className="overlay-note">
              across every stage · {o.blocks_transitions ? 'blocks moves' : 'the loan keeps its status underneath'}
              {o.requires_reason_to_set ? ' · reason required to set' : ''}
            </span>
          </button>
        ))}

        <svg className="canvas-edges" width={width} height={height}>
          <defs>
            <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" className="edge-head" />
            </marker>
            <marker id="arrow-sel" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" className="edge-head-sel" />
            </marker>
          </defs>

          {edges.map(e => {
            const id = String(e.transition.id);
            const sel = isSel('transition', id);
            return (
              <g
                key={id}
                className={`edge ${sel ? 'on' : ''} ${problemIds.has(id) ? 'bad' : ''} ${e.backward ? 'back' : ''} ${e.transition.active === false ? 'off' : ''}`}
                onClick={() => props.onSelect({ kind: 'transition', id })}
              >
                {/* A fat invisible copy underneath, so the edge is clickable
                    without having to land on a 2px line. */}
                <path d={e.d} className="edge-hit" />
                <path d={e.d} className="edge-line" markerEnd={`url(#${sel ? 'arrow-sel' : 'arrow'})`} />
              </g>
            );
          })}

          {drag && placed.get(drag.from) && (
            <path
              className="edge-draft"
              d={`M${placed.get(drag.from)!.x + NODE_W},${placed.get(drag.from)!.y + NODE_H / 2} L${drag.x},${drag.y}`}
            />
          )}
        </svg>

        {/* Edge labels as HTML, so they wrap and stay readable at any zoom. */}
        {edges.map(e => {
          const id = String(e.transition.id);
          const gate = e.transition.refusal_message;
          return (
            <button
              key={id}
              className={`edge-label ${isSel('transition', id) ? 'on' : ''} ${problemIds.has(id) ? 'bad' : ''} ${e.anchorLeft ? 'anchor-left' : ''}`}
              style={{ left: e.mid.x, top: e.mid.y }}
              onClick={() => props.onSelect({ kind: 'transition', id })}
              title={String(e.transition.label)}
            >
              {e.transition.is_loop_back === true && <span className="edge-loop" title="Marked as a return">↩</span>}
              {String(e.transition.label)}
              {gate ? <span className="edge-gate" title={String(gate)}>gate</span> : null}
            </button>
          );
        })}

        {lanes.map((stage, i) => {
          const rows = statuses.filter(s => String(s.stage_id) === String(stage.id));
          return (
            <div
              key={String(stage.id)} className="lane"
              style={{ left: i * (LANE_W + LANE_GAP), top: TOP_PAD, width: LANE_W, height: height - TOP_PAD - 40 }}
            >
              <button
                className={`lane-head ${isSel('stage', String(stage.id)) ? 'on' : ''} ${problemIds.has(String(stage.id)) ? 'bad' : ''}`}
                onClick={() => props.onSelect({ kind: 'stage', id: String(stage.id) })}
              >
                <span className="lane-ord">{String(stage.ordinal)}</span>
                <span className="lane-name">{String(stage.name)}</span>
                <span className="lane-owner">{rows.length} status{rows.length === 1 ? '' : 'es'}</span>
              </button>
              {editable && (
                <button
                  className="lane-add"
                  style={{ top: HEADER_H + rows.length * (NODE_H + NODE_GAP) + 2 }}
                  onClick={() => props.onAddStatus(String(stage.id))}
                >
                  + status
                </button>
              )}
            </div>
          );
        })}

        {[...placed.values()].map(n => {
          const s = n.status;
          const id = String(s.id);
          return (
            <div
              key={id}
              className={`node ${isSel('status', id) ? 'on' : ''} ${problemIds.has(id) ? 'bad' : ''} ${drag?.over === id ? 'target' : ''}`}
              style={{ left: n.x, top: n.y, width: NODE_W, height: NODE_H }}
              onClick={() => props.onSelect({ kind: 'status', id })}
            >
              <div className="node-name">{String(s.name)}</div>
              <div className="node-flags">
                {s.is_entry === true && <span className="flag entry" title="A loan lands here when it enters the stage">entry</span>}
                {s.is_terminal === true && <span className="flag terminal" title="The loan ends here">terminal</span>}
                {s.is_repeatable === true && <span className="flag repeat" title="A loan may come back round to this">repeatable</span>}
                <span className="node-key mono tech">{String(s.key).split('.').pop()}</span>
              </div>
              {editable && (
                <button
                  className="node-handle"
                  title="Drag onto another status to create a move"
                  onPointerDown={e => {
                    e.stopPropagation();
                    const p = point(e);
                    setDrag({ from: id, x: p.x, y: p.y, over: null });
                  }}
                />
              )}
            </div>
          );
        })}

        {editable && (
          <button
            className="lane-add-stage"
            style={{ left: lanes.length * (LANE_W + LANE_GAP), top: TOP_PAD }}
            onClick={props.onAddStage}
          >
            + stage
          </button>
        )}
      </div>
    </div>
  );
}

/* ── Inspector ─────────────────────────────────────────────────────────────── */

interface InspectorProps {
  selection: Selection; stages: Row[]; statuses: Row[]; transitions: Row[];
  overlays: Row[]; effects: Row[]; editable: boolean;
  onChange(): void; onSelect(s: Selection): void;
}

function Inspector(p: InspectorProps) {
  const { db } = useApp();
  const commit = useCommit();
  const { selection, editable } = p;

  if (!selection) {
    return (
      <aside className="inspector">
        <h2>Nothing selected</h2>
        <p className="small dim" style={{ marginTop: 6 }}>
          Click a lane, a card or an edge. {editable
            ? 'Drag from a card’s right-hand dot onto another card to create a move.'
            : 'This version is sealed, so the canvas reads but does not write.'}
        </p>
        <hr className="rule" />
        <h3>Try it</h3>
        <p className="small dim" style={{ marginTop: 6 }}>
          Press <strong>+ status</strong> under Approved / Closing, rename it to
          <strong> Closed</strong>, and press <strong>Look for problems</strong>. Two come
          back: nothing leads to the new step, and a loan that reached it could never leave.
        </p>
      </aside>
    );
  }

  const save = (table: string, row: Row, patch: Record<string, unknown>, label: string): void => {
    if (commit(label, t => { t.update(table, db.keyOf(table, row), patch); })) p.onChange();
  };

  if (selection.kind === 'stage') {
    const stage = p.stages.find(s => String(s.id) === selection.id);
    if (!stage) return <aside className="inspector"><p className="small dim">That stage is gone.</p></aside>;
    const inStage = p.statuses.filter(s => String(s.stage_id) === String(stage.id));
    return (
      <aside className="inspector">
        <span className="kind">stage {String(stage.ordinal)}</span>
        <h2>{String(stage.name)}</h2>
        <hr className="rule" />
        <Field label="Name">
          <EditableText wide value={String(stage.name)} disabled={!editable}
            onSave={name => save('stages', stage, { name }, `Rename ${String(stage.name)}`)} />
        </Field>
        <div className="tech">
          <Field label="Key" hint="Unique within the version, not globally — the design replaced the old global UNIQUE (key) for exactly this reason.">
            <EditableText wide mono value={String(stage.key)} disabled={!editable}
              onSave={key => save('stages', stage, { key }, 'Rekey a stage')} />
          </Field>
        </div>
        <Field label="Statuses">
          <span className="small dim">
            {inStage.length === 0 ? 'None — a loan can never be in this stage.' : inStage.map(s => String(s.name)).join(', ')}
          </span>
        </Field>
        <SourceNote row={stage} />
      </aside>
    );
  }

  if (selection.kind === 'status') {
    const st = p.statuses.find(s => String(s.id) === selection.id);
    if (!st) return <aside className="inspector"><p className="small dim">That status is gone.</p></aside>;
    const stage = p.stages.find(s => String(s.id) === String(st.stage_id));
    const ins = p.transitions.filter(t => String(t.to_status_id) === String(st.id));
    const outs = p.transitions.filter(t => String(t.from_status_id) === String(st.id));
    return (
      <aside className="inspector">
        <span className="kind">status · {String(stage?.name ?? '')}</span>
        <h2>{String(st.name)}</h2>
        <hr className="rule" />
        <Field label="Name">
          <EditableText wide value={String(st.name)} disabled={!editable}
            onSave={name => save('statuses', st, { name }, `Rename ${String(st.name)}`)} />
        </Field>
        <div className="tech">
          <Field label="Key" hint="The name the software uses. Changing it changes nothing a person sees.">
            <EditableText wide mono value={String(st.key)} disabled={!editable}
              onSave={key => save('statuses', st, { key }, 'Rekey a status')} />
          </Field>
        </div>
        <div className="flag-set">
          <Check
            label="Entry" hint="A loan arriving at this stage lands here."
            on={st.is_entry === true} disabled={!editable}
            onChange={v => save('statuses', st, { is_entry: v }, `${v ? 'Mark' : 'Unmark'} ${String(st.name)} as the entry`)}
          />
          <Check
            label="Terminal" hint="The loan ends here. A terminal status may have nothing leading out of it."
            on={st.is_terminal === true} disabled={!editable}
            onChange={v => save('statuses', st, { is_terminal: v }, `${v ? 'Mark' : 'Unmark'} ${String(st.name)} as terminal`)}
          />
          <Check
            label="Repeatable" hint="A loan may come back round to this. It is a claim about the graph, and the validator checks it against the graph."
            on={st.is_repeatable === true} disabled={!editable}
            onChange={v => save('statuses', st, { is_repeatable: v }, `${v ? 'Mark' : 'Unmark'} ${String(st.name)} as repeatable`)}
          />
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          Entry and terminal cannot both be true, and neither can terminal and repeatable —{' '}
          <code>statuses_check</code> refuses the row either way.
        </p>
        <hr className="rule" />
        <Field label={`In · ${ins.length}`}>
          <span className="small dim">{ins.length ? ins.map(t => String(t.label)).join(' · ') : 'Nothing leads here.'}</span>
        </Field>
        <Field label={`Out · ${outs.length}`}>
          <span className="small dim">{outs.length ? outs.map(t => String(t.label)).join(' · ') : 'Nothing leads away.'}</span>
        </Field>
        <SourceNote row={st} />
      </aside>
    );
  }

  if (selection.kind === 'transition') {
    const t = p.transitions.find(x => String(x.id) === selection.id);
    if (!t) return <aside className="inspector"><p className="small dim">That move is gone.</p></aside>;
    const mine = p.effects.filter(e => String(e.transition_id) === String(t.id))
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
    return (
      <aside className="inspector">
        <span className="kind">move</span>
        <h2>{String(t.label)}</h2>
        <hr className="rule" />
        <Field label="Label">
          <EditableText wide value={String(t.label)} disabled={!editable}
            onSave={label => save('status_transitions', t, { label }, 'Relabel a move')} />
        </Field>
        <Field label="Triggered by" hint="A seeded list. An operator outside it is refused by status_transitions_trigger_kind_check.">
          <select
            className="control" value={String(t.trigger_kind)} disabled={!editable}
            onChange={e => save('status_transitions', t, { trigger_kind: e.target.value }, 'Change what triggers a move')}
          >
            {TRIGGERS.map(k => <option key={k} value={k}>{k}</option>)}
          </select>
        </Field>
        <div className="flag-set">
          <Check
            label="A return" hint="Marks this as a rewind, so time in stage accumulates instead of restarting."
            on={t.is_loop_back === true} disabled={!editable}
            onChange={v => save('status_transitions', t, { is_loop_back: v }, `${v ? 'Mark' : 'Unmark'} a move as a return`)}
          />
          <Check
            label="Active" hint="An inactive move is kept but not offered."
            on={t.active !== false} disabled={!editable}
            onChange={v => save('status_transitions', t, { active: v }, `${v ? 'Enable' : 'Disable'} a move`)}
          />
        </div>
        {t.refusal_message !== null && t.refusal_message !== undefined && (
          <p className="small" style={{ marginTop: 8 }}>
            <strong>Gate:</strong> {String(t.refusal_message)}
          </p>
        )}
        {mine.length > 0 && (
          <>
            <hr className="rule" />
            <h3>Effects · {mine.length}</h3>
            <p className="small muted" style={{ margin: '2px 0 6px' }}>
              Chosen from a registry, never written. The moment an administrator can write
              code here, the validator stops being able to say what is wrong before a publish.
            </p>
            <ul className="effect-list">
              {mine.map(e => (
                <li key={String(e.id)}>
                  <span className="effect-kind">{String(e.effect_kind)}</span>
                  <code>{String(e.target_key ?? '—')}</code>
                  <span className="muted">{String(e.run_mode)}</span>
                  <span className="effect-when muted">{String(e.source_note ?? '')}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <SourceNote row={t} />
      </aside>
    );
  }

  const o = p.overlays.find(x => String(x.id) === selection.id);
  if (!o) return <aside className="inspector"><p className="small dim">That overlay is gone.</p></aside>;
  return (
    <aside className="inspector">
      <span className="kind">overlay</span>
      <h2>{String(o.name)}</h2>
      <p className="small dim" style={{ marginTop: 6 }}>
        An overlay is carried <em>across</em> the process rather than being a status inside
        it — the loan keeps whatever status it had underneath. That is why On-Hold is a band
        over every lane and not a card in one of them.
      </p>
      <hr className="rule" />
      <Field label="Name">
        <EditableText wide value={String(o.name)} disabled={!editable}
          onSave={name => save('workflow_overlay_states', o, { name }, 'Rename an overlay')} />
      </Field>
      <div className="flag-set">
        <Check label="Blocks moves" hint="While it is set, no transition is offered."
          on={o.blocks_transitions === true} disabled={!editable}
          onChange={v => save('workflow_overlay_states', o, { blocks_transitions: v }, 'Change whether an overlay blocks moves')} />
        <Check label="Reason required to set" on={o.requires_reason_to_set === true} disabled={!editable}
          onChange={v => save('workflow_overlay_states', o, { requires_reason_to_set: v }, 'Change whether setting an overlay needs a reason')} />
        <Check label="Reason required to clear" on={o.requires_reason_to_clear === true} disabled={!editable}
          onChange={v => save('workflow_overlay_states', o, { requires_reason_to_clear: v }, 'Change whether clearing an overlay needs a reason')} />
      </div>
      <SourceNote row={o} />
    </aside>
  );
}

function Check({ label, hint, on, disabled, onChange }: {
  label: string; hint?: string; on: boolean; disabled?: boolean; onChange(v: boolean): void;
}) {
  return (
    <label className="check">
      <input type="checkbox" checked={on} disabled={disabled} onChange={e => onChange(e.target.checked)} />
      <span>
        <strong>{label}</strong>
        {hint && <><br /><span className="muted">{hint}</span></>}
      </span>
    </label>
  );
}

function SourceNote({ row }: { row: Row }) {
  const note = row.source_note;
  if (note === null || note === undefined || note === '') return null;
  const assumed = String(note).startsWith('ASSUMED');
  return (
    <p className="source-note">
      <span className="source-tag" style={assumed ? { background: 'var(--warning-wash)', color: 'var(--warning-ink)' } : undefined}>
        {assumed ? 'assumed' : 'source'}
      </span>
      {String(note)}
    </p>
  );
}
