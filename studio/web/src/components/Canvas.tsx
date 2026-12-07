/* The stage machine, drawn.

   Lanes are stages, cards are statuses, edges are transitions. Everything the
   machine knows about a status is on its card — entry, terminal, repeatable —
   because those three flags are what the validator reasons about, and a flag
   you cannot see is a flag nobody maintains.

   Dragging from a card's right handle onto another card creates a transition.
   That is the one editing gesture here; everything else is in the inspector. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Overlay, Stage, Status, Transition } from '../lib/api';
import { layout, routeEdges, LANE_W, LANE_GAP, NODE_W, NODE_H, NODE_GAP, TOP_PAD, HEADER_H } from '../lib/layout';

export type Selection =
  | { kind: 'stage'; id: string }
  | { kind: 'status'; id: string }
  | { kind: 'transition'; id: string }
  | { kind: 'overlay'; id: string }
  | null;

interface Props {
  stages: Stage[];
  statuses: Status[];
  transitions: Transition[];
  overlays: Overlay[];
  selection: Selection;
  problemIds: Set<string>;
  editable: boolean;
  onSelect: (s: Selection) => void;
  onConnect: (fromStatusId: string, toStatusId: string) => void;
  onAddStatus: (stageId: string) => void;
  onAddStage: () => void;
}

export function Canvas(props: Props) {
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
    const move = (e: PointerEvent) => {
      const p = point(e);
      const hit = [...placed.values()].find(
        (n) => p.x >= n.x && p.x <= n.x + NODE_W && p.y >= n.y && p.y <= n.y + NODE_H,
      );
      setDrag((d) => (d ? { ...d, x: p.x, y: p.y, over: hit && hit.status.id !== d.from ? hit.status.id : null } : d));
    };
    const up = () => {
      // The connect used to happen inside the state updater, which React
      // double-invokes in development — so every drag created the transition
      // twice and the second attempt collided on the key. A state updater has
      // to be pure; the effect re-runs whenever `drag` changes, so this
      // closure already holds the current value.
      if (drag.over) props.onConnect(drag.from, drag.over);
      setDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [drag, placed, point, props]);

  const isSel = (kind: string, id: string) => selection?.kind === kind && selection.id === id;

  return (
    <div className="canvas" ref={wrap} data-tour="canvas">
      <div className="canvas-inner" style={{ width, height }}>
        {/* Overlays sit across the whole process rather than inside it, so they
            are drawn as a band over every lane — not as a card in a stage. */}
        {overlays.filter((o) => o.active).map((o, i) => (
          <button
            key={o.id}
            className={`overlay-band ${isSel('overlay', o.id) ? 'on' : ''}`}
            style={{ top: 16 + i * 34, width: width - 80 }}
            onClick={() => props.onSelect({ kind: 'overlay', id: o.id })}
          >
            <span className="overlay-tag">overlay</span>
            <strong>{o.name}</strong>
            <span className="overlay-note">
              across every stage · {o.blocks_transitions ? 'blocks moves' : 'the loan keeps its status underneath'}
              {o.requires_reason_to_set && ' · reason required to set'}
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

          {edges.map((e) => {
            const sel = isSel('transition', e.transition.id);
            const bad = problemIds.has(e.transition.id);
            return (
              <g key={e.transition.id}
                 className={`edge ${sel ? 'on' : ''} ${bad ? 'bad' : ''} ${e.backward ? 'back' : ''} ${!e.transition.active ? 'off' : ''}`}
                 onClick={() => props.onSelect({ kind: 'transition', id: e.transition.id })}>
                {/* A fat invisible copy underneath, so the edge is clickable
                    without having to land on a 2px line. */}
                <path d={e.d} className="edge-hit" />
                <path d={e.d} className="edge-line" markerEnd={`url(#${sel ? 'arrow-sel' : 'arrow'})`} />
              </g>
            );
          })}

          {drag && (
            <path
              className="edge-draft"
              d={`M${placed.get(drag.from)!.x + NODE_W},${placed.get(drag.from)!.y + NODE_H / 2} L${drag.x},${drag.y}`}
            />
          )}
        </svg>

        {/* Edge labels as HTML, so they wrap and stay readable at any zoom. */}
        {edges.map((e) => {
          const sel = isSel('transition', e.transition.id);
          return (
            <button
              key={e.transition.id}
              className={`edge-label ${sel ? 'on' : ''} ${problemIds.has(e.transition.id) ? 'bad' : ''} ${e.anchorLeft ? 'anchor-left' : ''}`}
              style={{ left: e.mid.x, top: e.mid.y }}
              onClick={() => props.onSelect({ kind: 'transition', id: e.transition.id })}
              title={e.transition.gate_note ? `Gate: ${e.transition.gate_note}` : e.transition.label}
            >
              {e.transition.is_loop_back && <span className="edge-loop" title="Marked as a return">↩</span>}
              {e.transition.label}
              {e.transition.gate_note && <span className="edge-gate" title={e.transition.gate_note}>gate</span>}
            </button>
          );
        })}

        {lanes.map((stage, i) => {
          const rows = statuses.filter((s) => s.stage_id === stage.id);
          return (
            <div key={stage.id} className="lane" style={{ left: i * (LANE_W + LANE_GAP), top: TOP_PAD, width: LANE_W, height: height - TOP_PAD - 40 }}>
              <button
                className={`lane-head ${isSel('stage', stage.id) ? 'on' : ''} ${problemIds.has(stage.id) ? 'bad' : ''}`}
                onClick={() => props.onSelect({ kind: 'stage', id: stage.id })}
              >
                <span className="lane-ord">{stage.ordinal}</span>
                <span className="lane-name">{stage.name}</span>
                <span className="lane-owner">{stage.owner_role_name ?? 'no owner'}</span>
              </button>
              {editable && (
                <button className="lane-add" style={{ top: HEADER_H + rows.length * (NODE_H + NODE_GAP) + 2 }}
                        onClick={() => props.onAddStatus(stage.id)}>+ status</button>
              )}
            </div>
          );
        })}

        {[...placed.values()].map((n) => {
          const s = n.status;
          const sel = isSel('status', s.id);
          return (
            <div
              key={s.id}
              className={`node ${sel ? 'on' : ''} ${problemIds.has(s.id) ? 'bad' : ''} ${drag?.over === s.id ? 'target' : ''}`}
              style={{ left: n.x, top: n.y, width: NODE_W, height: NODE_H }}
              onClick={() => props.onSelect({ kind: 'status', id: s.id })}
            >
              <div className="node-name">{s.name}</div>
              <div className="node-flags">
                {s.is_entry && <span className="flag entry" title="A loan lands here when it enters the stage">entry</span>}
                {s.is_terminal && <span className="flag terminal" title="The loan ends here">terminal</span>}
                {s.is_repeatable && <span className="flag repeat" title="A loan may come back round to this">repeatable</span>}
                <span className="node-key mono">{s.key}</span>
              </div>
              {editable && (
                <button
                  className="node-handle"
                  title="Drag onto another status to create a move"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const p = point(e);
                    setDrag({ from: s.id, x: p.x, y: p.y, over: null });
                  }}
                />
              )}
            </div>
          );
        })}

        {editable && (
          <button className="lane-add-stage" style={{ left: lanes.length * (LANE_W + LANE_GAP), top: TOP_PAD }}
                  onClick={props.onAddStage}>+ stage</button>
        )}
      </div>
    </div>
  );
}
