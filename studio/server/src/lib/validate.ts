/* ============================================================================
   The validator.

   `version_validations` records the run; `version_validation_findings` records
   each problem "written in a sentence an administrator can act on and pointing
   at the exact row that caused it". Errors block the publish. Warnings do not,
   but a warning can only be waived with a reason — the database refuses a
   waiver without one.

   The check names are the design's own where it names them:
   `unreachable_status`, `status_without_outbound_transition`,
   `unreachable_stage`.
   ============================================================================ */

export interface Machine {
  stages: any[];
  statuses: any[];
  transitions: any[];
  overlays: any[];
  effects: any[];
}

export interface Finding {
  severity: 'error' | 'warning';
  code: string;
  entity_type: string;
  entity_id: string | null;
  entity_key: string;
  path: string | null;
  message: string;
}

/** Which statuses a loan can actually arrive at, walked from loan creation. */
function reachableFrom(machine: Machine): Set<string> {
  const creation = machine.transitions.filter((t) => t.from_status_id === null && t.active);
  const seen = new Set<string>();
  const queue = creation.map((t) => t.to_status_id as string);
  const out = new Map<string, string[]>();
  for (const t of machine.transitions) {
    if (!t.active || !t.from_status_id) continue;
    out.set(t.from_status_id, [...(out.get(t.from_status_id) ?? []), t.to_status_id]);
  }
  while (queue.length) {
    const id = queue.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const next of out.get(id) ?? []) if (!seen.has(next)) queue.push(next);
  }
  return seen;
}

/** Every status a loan can leave and later arrive back at. */
function statusesInCycles(machine: Machine): Set<string> {
  const out = new Map<string, string[]>();
  for (const t of machine.transitions) {
    if (!t.active || !t.from_status_id) continue;
    out.set(t.from_status_id, [...(out.get(t.from_status_id) ?? []), t.to_status_id]);
  }
  const inCycle = new Set<string>();
  for (const start of machine.statuses) {
    const seen = new Set<string>();
    const queue = [...(out.get(start.id) ?? [])];
    while (queue.length) {
      const id = queue.shift()!;
      if (id === start.id) { inCycle.add(start.id); break; }
      if (seen.has(id)) continue;
      seen.add(id);
      queue.push(...(out.get(id) ?? []));
    }
  }
  return inCycle;
}

export function validateMachine(machine: Machine): Finding[] {
  const f: Finding[] = [];
  const { stages, statuses, transitions, effects } = machine;

  const stageById = new Map(stages.map((s) => [s.id, s]));
  const statusById = new Map(statuses.map((s) => [s.id, s]));
  const nameOf = (st: any) => {
    const stage = stageById.get(st.stage_id);
    return `${stage ? stage.name : '?'} · ${st.name}`;
  };

  const reachable = reachableFrom(machine);
  const cycles = statusesInCycles(machine);
  const outbound = new Map<string, any[]>();
  const inbound = new Map<string, any[]>();
  for (const t of transitions) {
    if (!t.active) continue;
    if (t.from_status_id) outbound.set(t.from_status_id, [...(outbound.get(t.from_status_id) ?? []), t]);
    inbound.set(t.to_status_id, [...(inbound.get(t.to_status_id) ?? []), t]);
  }

  /* ── how a loan starts ─────────────────────────────────────────────────── */
  const creation = transitions.filter((t) => t.from_status_id === null && t.active);
  if (creation.length === 0) {
    f.push({
      severity: 'error', code: 'no_creation_transition',
      entity_type: 'status_transitions', entity_id: null, entity_key: '—', path: 'transitions',
      message: 'Nothing creates a loan. One transition must start from nowhere — that is the move that gives a new loan its first status.',
    });
  } else if (creation.length > 1) {
    f.push({
      severity: 'warning', code: 'multiple_creation_transitions',
      entity_type: 'status_transitions', entity_id: creation[1].id, entity_key: creation.map((t) => t.key).join(', '),
      path: 'transitions',
      message: `${creation.length} moves start from nowhere. A new loan would have more than one possible first status, and which one it gets is not written down anywhere.`,
    });
  }

  /* ── stages ────────────────────────────────────────────────────────────── */
  for (const stage of stages) {
    const inStage = statuses.filter((s) => s.stage_id === stage.id);

    if (inStage.length === 0) {
      f.push({
        severity: 'warning', code: 'stage_without_statuses',
        entity_type: 'stages', entity_id: stage.id, entity_key: stage.key, path: `stages[${stage.ordinal}]`,
        message: `${stage.name} has no statuses, so a loan can never be in it.`,
      });
      continue;
    }

    if (!inStage.some((s) => s.is_entry)) {
      f.push({
        severity: 'error', code: 'stage_without_entry_status',
        entity_type: 'stages', entity_id: stage.id, entity_key: stage.key, path: `stages[${stage.ordinal}]`,
        message: `${stage.name} has ${inStage.length} statuses but none is marked as the entry. A loan arriving at this stage has nowhere to land.`,
      });
    }

    if (!inStage.some((s) => reachable.has(s.id))) {
      f.push({
        severity: 'error', code: 'unreachable_stage',
        entity_type: 'stages', entity_id: stage.id, entity_key: stage.key, path: `stages[${stage.ordinal}]`,
        message: `No route reaches ${stage.name}. None of its ${inStage.length} statuses can be arrived at from loan creation.`,
      });
    }
  }

  /* ── statuses ──────────────────────────────────────────────────────────── */
  for (const st of statuses) {
    const ins = inbound.get(st.id) ?? [];
    const outs = outbound.get(st.id) ?? [];

    if (ins.length === 0) {
      f.push({
        severity: 'error', code: 'unreachable_status',
        entity_type: 'statuses', entity_id: st.id, entity_key: st.key, path: `statuses.${st.key}`,
        message: `${nameOf(st)} has nothing leading into it. A loan can never reach it.`,
      });
    }

    if (!st.is_terminal && outs.length === 0) {
      f.push({
        severity: 'error', code: 'status_without_outbound_transition',
        entity_type: 'statuses', entity_id: st.id, entity_key: st.key, path: `statuses.${st.key}`,
        message: `${st.name} can be entered but never left, and it is not marked terminal. A loan that reaches it would be stuck.`,
      });
    }

    if (st.is_terminal && outs.length > 0) {
      f.push({
        severity: 'error', code: 'terminal_status_with_outbound',
        entity_type: 'statuses', entity_id: st.id, entity_key: st.key, path: `statuses.${st.key}`,
        message: `${st.name} is marked as the end of the loan, but ${outs.length} move${outs.length === 1 ? ' leads' : 's lead'} out of it. It is either terminal or it is not.`,
      });
    }

    // "Repeatable" is a claim about the graph — that a loan can arrive here
    // twice — so it is checked against the graph rather than against any one
    // transition's flag. Marking the returning leg is a separate thing, and
    // getting the two confused was this check's first bug.
    const inCycle = cycles.has(st.id);
    if (st.is_repeatable && !inCycle) {
      f.push({
        severity: 'warning', code: 'repeatable_status_not_in_a_cycle',
        entity_type: 'statuses', entity_id: st.id, entity_key: st.key, path: `statuses.${st.key}`,
        message: `${nameOf(st)} is marked as one a loan may come back round to, but no route leads back to it. A loan can only ever arrive here once.`,
      });
    }
    if (!st.is_repeatable && inCycle && !st.is_terminal) {
      f.push({
        severity: 'warning', code: 'cycle_through_status_not_marked_repeatable',
        entity_type: 'statuses', entity_id: st.id, entity_key: st.key, path: `statuses.${st.key}`,
        message: `A loan can return to ${nameOf(st)}, but it is not marked as repeatable. Each visit will be counted as the first, and time-in-status will be wrong on the second.`,
      });
    }
  }

  /* ── transitions ───────────────────────────────────────────────────────── */
  for (const t of transitions) {
    if (!t.active || !t.from_status_id) continue;
    const from = statusById.get(t.from_status_id);
    const to = statusById.get(t.to_status_id);
    if (!from || !to) continue;
    const fromStage = stageById.get(from.stage_id);
    const toStage = stageById.get(to.stage_id);
    if (!fromStage || !toStage) continue;

    // Only a move to an EARLIER STAGE is a rewind. Inside a stage, `ordinal`
    // is the order the statuses are listed in, not the order a loan passes
    // through them — Conditionally Approved sits after Approved on screen and
    // moves forward into it.
    const goesBack = toStage.ordinal < fromStage.ordinal;

    if (goesBack && !t.is_loop_back) {
      f.push({
        severity: 'warning', code: 'backward_move_not_marked_as_return',
        entity_type: 'status_transitions', entity_id: t.id, entity_key: t.key, path: `transitions.${t.key}`,
        message: `"${t.label}" sends the loan back from ${nameOf(from)} to ${nameOf(to)} without being marked as a return. Time in stage will restart rather than accumulate.`,
      });
    }
  }

  /* ── effects ───────────────────────────────────────────────────────────── */
  for (const e of effects) {
    if (!e.active) continue;
    if (!e.target_key) {
      f.push({
        severity: 'error', code: 'effect_missing_target',
        entity_type: 'workflow_effects', entity_id: e.id, entity_key: e.effect_kind, path: `effects[${e.ordinal}]`,
        message: `An effect of kind ${e.effect_kind} does not say which one. It has nothing to act on.`,
      });
    }
  }

  // Errors first, then warnings, each group in the order found.
  return [...f.filter((x) => x.severity === 'error'), ...f.filter((x) => x.severity === 'warning')];
}
