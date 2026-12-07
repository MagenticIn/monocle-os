/* The canvas.

   Node cards positioned absolutely with the edges drawn underneath in one
   SVG. Hand-rolled rather than pulled from a graph library — the chain is
   simple enough that a layer of abstraction would cost more than it saved,
   and dragging a card is a `pointermove` and a debounced PATCH.

   The card carries the step's effect in words and, once a compile has
   happened, how many columns the rows carry after it. That number changing
   between two adjacent cards is the thing people most need to see, because it
   is what makes a later step legal or illegal. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlanStep, Workflow, WorkflowNode } from '../lib/api';

const ACCENT: Record<string, string> = {
  source: 'var(--node-source)', filter: 'var(--node-shape)', derive: 'var(--node-shape)',
  aggregate: 'var(--node-reduce)', sort: 'var(--node-order)', limit: 'var(--node-order)',
  output: 'var(--node-output)',
};

const NODE_W = 200, NODE_H = 98;

export function Canvas({
  workflow, plan, selected, errorNode, onSelect, onMove, onDelete,
}: {
  workflow: Workflow;
  plan?: PlanStep[];
  selected: string | null;
  errorNode?: string | null;
  onSelect: (key: string) => void;
  onMove: (key: string, x: number, y: number) => void;
  onDelete: (key: string) => void;
}) {
  const [drag, setDrag] = useState<{ key: string; dx: number; dy: number } | null>(null);
  const [local, setLocal] = useState<Record<string, { x: number; y: number }>>({});
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => setLocal({}), [workflow.key]);

  const pos = useCallback((n: WorkflowNode) => local[n.key] ?? { x: n.pos_x, y: n.pos_y }, [local]);

  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const box = ref.current?.getBoundingClientRect();
      if (!box) return;
      setLocal((l) => ({
        ...l,
        [drag.key]: {
          x: Math.max(8, e.clientX - box.left - drag.dx + (ref.current?.scrollLeft ?? 0)),
          y: Math.max(8, e.clientY - box.top - drag.dy + (ref.current?.scrollTop ?? 0)),
        },
      }));
    };
    const up = () => {
      const p = local[drag.key];
      if (p) onMove(drag.key, p.x, p.y);
      setDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [drag, local, onMove]);

  const nodes = workflow.nodes;
  const width = Math.max(900, ...nodes.map((n) => pos(n).x + NODE_W + 60));
  const height = Math.max(340, ...nodes.map((n) => pos(n).y + NODE_H + 60));
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const planBy = new Map((plan ?? []).map((p) => [p.nodeKey, p]));

  return (
    <div className="canvas" ref={ref} data-tour="canvas">
      <div className="canvas-inner" style={{ width, height }}>
        <svg className="canvas-edges" width={width} height={height} aria-hidden="true">
          <defs>
            <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" fill="var(--baseline)" />
            </marker>
          </defs>
          {workflow.edges.map((e, i) => {
            const a = byKey.get(e.from_key), b = byKey.get(e.to_key);
            if (!a || !b) return null;
            const pa = pos(a), pb = pos(b);
            const x1 = pa.x + NODE_W, y1 = pa.y + NODE_H / 2;
            const x2 = pb.x, y2 = pb.y + NODE_H / 2;
            const mid = (x1 + x2) / 2;
            return (
              <path key={i} d={`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`}
                    fill="none" stroke="var(--baseline)" strokeWidth={1.5} markerEnd="url(#arrow)" />
            );
          })}
        </svg>

        {nodes.map((n) => {
          const p = pos(n);
          const step = planBy.get(n.key);
          const isError = errorNode === n.key;
          return (
            <div
              key={n.key}
              className={`node ${selected === n.key ? 'on' : ''} ${isError ? 'bad' : ''}`}
              style={{ left: p.x, top: p.y, width: NODE_W, height: NODE_H, ['--accent-node' as any]: ACCENT[n.type] }}
              data-tour={`node-${n.key}`}
              // A second hook, by type: a tour cannot know the key the server
              // will allocate for a step it is about to add, but it always
              // knows what kind of step it asked for.
              data-step={n.type}
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                onSelect(n.key);
                const box = ref.current!.getBoundingClientRect();
                setDrag({ key: n.key, dx: e.clientX - box.left - p.x, dy: e.clientY - box.top - p.y });
              }}
            >
              <span className="node-accent" />
              <div className="node-head">
                <span className="node-type">{n.type}</span>
                {n.type !== 'source' && (
                  <button className="node-kill" title="Remove this step"
                          onClick={(e) => { e.stopPropagation(); onDelete(n.key); }}>×</button>
                )}
              </div>
              <div className="node-label">{n.label ?? n.type}</div>
              <div className="node-note muted">{step?.note ?? '—'}</div>
              {step && (
                <div className="node-cols">
                  <span className="node-cte mono">{step.cte}</span>
                  <span className="tnum">{step.columnsAfter.length} cols</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
