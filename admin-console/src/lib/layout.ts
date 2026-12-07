/* Where everything sits on the canvas.

   Ported from `studio/`, which got this right once already. Stages are lanes
   left to right in process order; statuses stack down inside their lane in
   their own order. That is the whole layout — no force simulation, no
   auto-arrange, because a stage machine already has two meaningful axes and
   inventing a third would hide them.

   Edge routing is the only part with any judgement in it, and it is four cases:

     forward across lanes   right edge of the source, into the left of the target
     down inside a lane     bottom of the source, into the top of the target
     back up inside a lane  bowed out to the right of the lane, so a review
                            loop reads as a loop rather than as a crossing
     back across lanes      bowed underneath every lane it passes, for the
                            same reason
*/

import type { Row } from '../db/types.ts';

export const LANE_W = 208;
/* Wide enough for a transition label to sit in the gutter between two lanes
   without any of it landing on a card. A label is capped at 140px in the
   stylesheet, so the gutter has to be comfortably more than that. */
export const LANE_GAP = 168;
export const NODE_W = 188;
export const NODE_H = 58;
export const NODE_GAP = 46;   // tall enough for an edge label to sit in
export const HEADER_H = 60;
export const TOP_PAD = 96;    // room for the overlay band and the start marker

export interface Placed { status: Row; x: number; y: number; lane: number; row: number }

export function layout(stages: Row[], statuses: Row[]) {
  const lanes = [...stages].sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
  const laneIndex = new Map(lanes.map((s, i) => [String(s.id), i]));
  const placed = new Map<string, Placed>();

  for (const lane of lanes) {
    const rows = statuses
      .filter(s => String(s.stage_id) === String(lane.id))
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
    const li = laneIndex.get(String(lane.id))!;
    rows.forEach((status, row) => {
      placed.set(String(status.id), {
        status, lane: li, row,
        x: li * (LANE_W + LANE_GAP) + (LANE_W - NODE_W) / 2,
        y: TOP_PAD + HEADER_H + row * (NODE_H + NODE_GAP),
      });
    });
  }

  const maxRows = Math.max(
    1,
    ...lanes.map(l => statuses.filter(s => String(s.stage_id) === String(l.id)).length),
  );
  const width = lanes.length * (LANE_W + LANE_GAP) + 160;
  const height = TOP_PAD + HEADER_H + maxRows * (NODE_H + NODE_GAP) + 150;

  return { lanes, laneIndex, placed, width, height, maxRows };
}

export interface Edge {
  transition: Row;
  d: string;
  mid: { x: number; y: number };
  backward: boolean;
  /** A label on a bowed edge is centred on the bow, which puts half of it back
      over the card it just left. These ones start at the bow instead. */
  anchorLeft?: boolean;
}

export function routeEdges(transitions: Row[], placed: Map<string, Placed>, height: number): Edge[] {
  const edges: Edge[] = [];

  for (const t of transitions) {
    const to = placed.get(String(t.to_status_id));
    if (!to) continue;

    /* Loan creation — a short stub into the entry status from above. */
    if (!t.from_status_id) {
      const x = to.x + NODE_W / 2;
      edges.push({
        transition: t,
        d: `M${x},${to.y - 34} L${x},${to.y - 6}`,
        mid: { x, y: to.y - 46 },
        backward: false,
      });
      continue;
    }

    const from = placed.get(String(t.from_status_id));
    if (!from) continue;

    const sameLane = from.lane === to.lane;
    const forward = to.lane > from.lane || (sameLane && to.row > from.row);
    let d = '', mid = { x: 0, y: 0 }, anchorLeft = false;

    if (sameLane && forward && to.row === from.row + 1) {
      /* Straight down, but only between neighbours — a vertical line drawn
         between rows that are not adjacent runs straight through the cards in
         between, which is how "Issue the LOI" ended up crossing "Not
         Pre-Approved". */
      const x = from.x + NODE_W / 2;
      d = `M${x},${from.y + NODE_H} L${x},${to.y}`;
      mid = { x, y: (from.y + NODE_H + to.y) / 2 };
    } else if (sameLane && forward) {
      const x1 = from.x + NODE_W, y1 = from.y + NODE_H / 2;
      const x2 = to.x + NODE_W, y2 = to.y + NODE_H / 2;
      const bow = x1 + 30;
      d = `M${x1},${y1} C${bow},${y1} ${bow},${y2} ${x2},${y2}`;
      mid = { x: bow + 4, y: (y1 + y2) / 2 };
      anchorLeft = true;
    } else if (!sameLane && forward) {
      const x1 = from.x + NODE_W, y1 = from.y + NODE_H / 2;
      const x2 = to.x, y2 = to.y + NODE_H / 2;
      const c = x1 + (x2 - x1) / 2;
      d = `M${x1},${y1} C${c},${y1} ${c},${y2} ${x2},${y2}`;
      mid = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
    } else if (sameLane) {
      const x1 = from.x + NODE_W, y1 = from.y + NODE_H / 2;
      const x2 = to.x + NODE_W, y2 = to.y + NODE_H / 2;
      const bow = x1 + 46;
      d = `M${x1},${y1} C${bow},${y1} ${bow},${y2} ${x2},${y2}`;
      mid = { x: bow + 4, y: (y1 + y2) / 2 };
      anchorLeft = true;
    } else {
      /* Back across lanes — under everything, so it never crosses a node. */
      const x1 = from.x + NODE_W / 2, y1 = from.y + NODE_H;
      const x2 = to.x + NODE_W / 2, y2 = to.y + NODE_H;
      const floor = height - 96;
      d = `M${x1},${y1} C${x1},${floor} ${x2},${floor} ${x2},${y2}`;
      mid = { x: (x1 + x2) / 2, y: floor - 24 };
    }

    edges.push({ transition: t, d, mid, backward: !forward, anchorLeft });
  }
  return edges;
}
