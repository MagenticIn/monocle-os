/* The stage machine's validator rules.

   Ported from `studio/`, which built this milestone against real tables — the
   check names are the design's own where it names them, and the sentences are
   the ones that screen already proved an administrator can act on. This is the
   one place in the console where existing code transfers rather than the idea
   transferring, and it is deliberate: these twelve rules were got right once.

   Two of them are worth reading twice. `repeatable` is a claim about the graph
   — that a loan can arrive somewhere twice — so it is checked against the graph
   rather than against any one transition's flag; marking the returning leg is a
   separate thing, and confusing the two was this check's first bug in studio.
   And only a move to an EARLIER STAGE is a rewind: inside a stage, `ordinal` is
   the order the statuses are listed in, not the order a loan passes through. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';
import type { Finding, Rule } from './validator.ts';

interface Machine {
  stages: Row[];
  statuses: Row[];
  transitions: Row[];
  effects: Row[];
  stageById: Map<string, Row>;
  statusById: Map<string, Row>;
  inbound: Map<string, Row[]>;
  outbound: Map<string, Row[]>;
  reachable: Set<string>;
  cycles: Set<string>;
  nameOf(s: Row): string;
}

export function readMachine(db: Db, versionId: string): Machine {
  const stages = db.rows('stages', { workflow_version_id: versionId })
    .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
  const statuses = db.rows('statuses', { workflow_version_id: versionId });
  const transitions = db.rows('status_transitions', { workflow_version_id: versionId });
  const effects = db.rows('workflow_effects', { workflow_version_id: versionId });

  const stageById = new Map(stages.map(s => [String(s.id), s]));
  const statusById = new Map(statuses.map(s => [String(s.id), s]));
  const inbound = new Map<string, Row[]>();
  const outbound = new Map<string, Row[]>();
  for (const t of transitions) {
    if (t.active === false) continue;
    const to = String(t.to_status_id);
    inbound.set(to, [...(inbound.get(to) ?? []), t]);
    if (t.from_status_id) {
      const from = String(t.from_status_id);
      outbound.set(from, [...(outbound.get(from) ?? []), t]);
    }
  }

  return {
    stages, statuses, transitions, effects, stageById, statusById, inbound, outbound,
    reachable: reachableFrom(transitions),
    cycles: statusesInCycles(statuses, transitions),
    nameOf(s: Row) {
      const stage = stageById.get(String(s.stage_id));
      return `${stage ? String(stage.name) : '?'} · ${String(s.name)}`;
    },
  };
}

/** Which statuses a loan can actually arrive at, walked from loan creation. */
function reachableFrom(transitions: Row[]): Set<string> {
  const out = new Map<string, string[]>();
  for (const t of transitions) {
    if (t.active === false || !t.from_status_id) continue;
    const from = String(t.from_status_id);
    out.set(from, [...(out.get(from) ?? []), String(t.to_status_id)]);
  }
  const queue = transitions
    .filter(t => !t.from_status_id && t.active !== false)
    .map(t => String(t.to_status_id));
  const seen = new Set<string>();
  while (queue.length) {
    const id = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const next of out.get(id) ?? []) if (!seen.has(next)) queue.push(next);
  }
  return seen;
}

/** Every status a loan can leave and later arrive back at. */
function statusesInCycles(statuses: Row[], transitions: Row[]): Set<string> {
  const out = new Map<string, string[]>();
  for (const t of transitions) {
    if (t.active === false || !t.from_status_id) continue;
    const from = String(t.from_status_id);
    out.set(from, [...(out.get(from) ?? []), String(t.to_status_id)]);
  }
  const inCycle = new Set<string>();
  for (const start of statuses) {
    const id0 = String(start.id);
    const seen = new Set<string>();
    const queue = [...(out.get(id0) ?? [])];
    while (queue.length) {
      const id = queue.shift()!;
      if (id === id0) { inCycle.add(id0); break; }
      if (seen.has(id)) continue;
      seen.add(id);
      queue.push(...(out.get(id) ?? []));
    }
  }
  return inCycle;
}

const find = (
  code: string, severity: 'error' | 'warning', entityType: string,
  entity: Row | null, key: string, path: string, message: string,
): Finding => ({
  code, severity, entityType, entityId: entity ? String(entity.id) : null,
  entityKey: key, path, message,
});

/* ── How a loan starts ─────────────────────────────────────────────────────── */

const creation: Rule = {
  code: 'creation', severity: 'error', step: 'P2',
  about: 'Exactly one move starts a loan from nowhere',
  run(db, versionId) {
    const m = readMachine(db, versionId);
    const starts = m.transitions.filter(t => !t.from_status_id && t.active !== false);
    if (starts.length === 0) {
      return [find('no_creation_transition', 'error', 'status_transitions', null, '—', 'transitions',
        'Nothing creates a loan. One transition must start from nowhere — that is the move that gives a new loan its first status.')];
    }
    if (starts.length > 1) {
      return [find('multiple_creation_transitions', 'warning', 'status_transitions', starts[1],
        starts.map(t => String(t.key)).join(', '), 'transitions',
        `${starts.length} moves start from nowhere. A new loan would have more than one possible first status, and which one it gets is not written down anywhere.`)];
    }
    return [];
  },
};

/* ── Stages ────────────────────────────────────────────────────────────────── */

const stageRules: Rule = {
  code: 'stages', severity: 'error', step: 'P2',
  about: 'Every stage can be reached, and has somewhere for a loan to land',
  run(db, versionId) {
    const m = readMachine(db, versionId);
    const out: Finding[] = [];
    for (const stage of m.stages) {
      const inStage = m.statuses.filter(s => String(s.stage_id) === String(stage.id));
      const path = `stages[${String(stage.ordinal)}]`;
      if (inStage.length === 0) {
        out.push(find('stage_without_statuses', 'warning', 'stages', stage, String(stage.key), path,
          `${String(stage.name)} has no statuses, so a loan can never be in it.`));
        continue;
      }
      if (!inStage.some(s => s.is_entry === true)) {
        out.push(find('stage_without_entry_status', 'error', 'stages', stage, String(stage.key), path,
          `${String(stage.name)} has ${inStage.length} statuses but none is marked as the entry. A loan arriving at this stage has nowhere to land.`));
      }
      if (!inStage.some(s => m.reachable.has(String(s.id)))) {
        out.push(find('unreachable_stage', 'error', 'stages', stage, String(stage.key), path,
          `No route reaches ${String(stage.name)}. None of its ${inStage.length} statuses can be arrived at from loan creation.`));
      }
    }
    return out;
  },
};

/* ── Statuses ──────────────────────────────────────────────────────────────── */

const statusRules: Rule = {
  code: 'statuses', severity: 'error', step: 'P2',
  about: 'Every status can be reached and left, and repeatable means what it says',
  run(db, versionId) {
    const m = readMachine(db, versionId);
    const out: Finding[] = [];
    for (const st of m.statuses) {
      const id = String(st.id);
      const key = String(st.key);
      const path = `statuses.${key}`;
      const ins = m.inbound.get(id) ?? [];
      const outs = m.outbound.get(id) ?? [];

      if (ins.length === 0) {
        out.push(find('unreachable_status', 'error', 'statuses', st, key, path,
          `${m.nameOf(st)} has nothing leading into it. A loan can never reach it.`));
      }
      if (st.is_terminal !== true && outs.length === 0) {
        out.push(find('status_without_outbound_transition', 'error', 'statuses', st, key, path,
          `${String(st.name)} can be entered but never left, and it is not marked terminal. A loan that reaches it would be stuck.`));
      }
      if (st.is_terminal === true && outs.length > 0) {
        out.push(find('terminal_status_with_outbound', 'error', 'statuses', st, key, path,
          `${String(st.name)} is marked as the end of the loan, but ${outs.length} move${outs.length === 1 ? ' leads' : 's lead'} out of it. It is either terminal or it is not.`));
      }

      const inCycle = m.cycles.has(id);
      if (st.is_repeatable === true && !inCycle) {
        out.push(find('repeatable_status_not_in_a_cycle', 'warning', 'statuses', st, key, path,
          `${m.nameOf(st)} is marked as one a loan may come back round to, but no route leads back to it. A loan can only ever arrive here once.`));
      }
      if (st.is_repeatable !== true && inCycle && st.is_terminal !== true) {
        out.push(find('cycle_through_status_not_marked_repeatable', 'warning', 'statuses', st, key, path,
          `A loan can return to ${m.nameOf(st)}, but it is not marked as repeatable. Each visit will be counted as the first, and time-in-status will be wrong on the second.`));
      }
    }
    return out;
  },
};

/* ── Transitions ───────────────────────────────────────────────────────────── */

const transitionRules: Rule = {
  code: 'transitions', severity: 'warning', step: 'P2',
  about: 'A move to an earlier stage is marked as a return',
  run(db, versionId) {
    const m = readMachine(db, versionId);
    const out: Finding[] = [];
    for (const t of m.transitions) {
      if (t.active === false || !t.from_status_id) continue;
      const from = m.statusById.get(String(t.from_status_id));
      const to = m.statusById.get(String(t.to_status_id));
      if (!from || !to) continue;
      const fromStage = m.stageById.get(String(from.stage_id));
      const toStage = m.stageById.get(String(to.stage_id));
      if (!fromStage || !toStage) continue;
      if (Number(toStage.ordinal) >= Number(fromStage.ordinal)) continue;
      if (t.is_loop_back === true) continue;
      out.push(find('backward_move_not_marked_as_return', 'warning', 'status_transitions', t,
        String(t.key), `transitions.${String(t.key)}`,
        `"${String(t.label)}" sends the loan back from ${m.nameOf(from)} to ${m.nameOf(to)} without being marked as a return. Time in stage will restart rather than accumulate.`));
    }
    return out;
  },
};

/* ── Effects ───────────────────────────────────────────────────────────────── */

const effectRules: Rule = {
  code: 'effects', severity: 'error', step: 'P2',
  about: 'Every effect says which thing it acts on',
  run(db, versionId) {
    const m = readMachine(db, versionId);
    const out: Finding[] = [];
    for (const e of m.effects) {
      if (e.active === false) continue;
      if (!e.target_key && !e.target_id) {
        out.push(find('effect_missing_target', 'error', 'workflow_effects', e,
          String(e.effect_kind), `effects[${String(e.ordinal)}]`,
          `An effect of kind ${String(e.effect_kind)} does not say which one. It has nothing to act on.`));
      }
      /* The design's own CHECK for this is one of the three it abbreviates with
         an ellipsis, so it cannot be enforced on the row. It is checked here
         instead, and the Coverage screen says why. */
      const anchor = String(e.anchor_kind);
      const anchored = anchor === 'transition' ? e.transition_id
        : anchor === 'branch' ? e.branch_id : e.stage_id;
      if (!anchored) {
        out.push(find('effect_without_anchor', 'error', 'workflow_effects', e,
          String(e.effect_kind), `effects[${String(e.ordinal)}]`,
          `An effect anchored to a ${anchor} does not name one. Nothing would ever fire it.`));
      }
    }
    return out;
  },
};

export const MACHINE_RULES: Rule[] = [
  creation, stageRules, statusRules, transitionRules, effectRules,
];
