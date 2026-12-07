/* Loading a version's whole stage machine, validating it, and publishing it. */
import { createHash } from 'node:crypto';
import { sql } from './db.ts';
import { validateMachine, type Machine, type Finding } from './validate.ts';

export async function loadVersion(versionId: string) {
  const [v] = await sql<any[]>`
    select v.*, d.key as definition_key, d.name as definition_name, d.description as definition_description
    from studio.workflow_versions v
    join studio.workflow_definitions d on d.id = v.workflow_definition_id
    where v.id = ${versionId}`;
  return v ?? null;
}

/** Four statements, issued together — the machine is four independent reads. */
export async function loadMachine(versionId: string): Promise<Machine> {
  const [stages, statuses, transitions, overlays, effects] = await Promise.all([
    sql<any[]>`select s.*, r.key as owner_role_key, r.name as owner_role_name
               from studio.stages s left join studio.roles r on r.id = s.owner_role_id
               where s.workflow_version_id = ${versionId} order by s.ordinal`,
    sql<any[]>`select * from studio.statuses where workflow_version_id = ${versionId} order by ordinal`,
    sql<any[]>`select * from studio.status_transitions where workflow_version_id = ${versionId} order by ordinal, key`,
    sql<any[]>`select * from studio.workflow_overlay_states where workflow_version_id = ${versionId} order by ordinal`,
    sql<any[]>`select * from studio.workflow_effects where workflow_version_id = ${versionId} order by ordinal`,
  ]);
  return { stages, statuses, transitions, overlays, effects };
}

/* ── validation ──────────────────────────────────────────────────────────── */
export async function runValidation(versionId: string, trigger: 'manual' | 'pre_publish' | 'on_save') {
  const t0 = Date.now();
  const machine = await loadMachine(versionId);
  const findings = validateMachine(machine);

  const errors = findings.filter((x) => x.severity === 'error').length;
  const warnings = findings.length - errors;
  const result = errors > 0 ? 'fail' : warnings > 0 ? 'pass_with_warnings' : 'pass';

  const [run] = (await sql`
    insert into studio.version_validations ${sql({
      workflow_version_id: versionId, trigger, result,
      error_count: errors, warning_count: warnings, duration_ms: Date.now() - t0, ran_by: 'studio',
    }, 'workflow_version_id', 'trigger', 'result', 'error_count', 'warning_count', 'duration_ms', 'ran_by')}
    returning id, ran_at`) as unknown as { id: string; ran_at: string }[];

  if (findings.length) {
    await sql`insert into studio.version_validation_findings ${sql(
      findings.map((x) => ({ ...x, validation_id: run.id })),
      'validation_id', 'severity', 'code', 'entity_type', 'entity_id', 'entity_key', 'path', 'message')}`;
  }

  await sql`update studio.workflow_versions
            set last_validation_id = ${run.id}, validated_at = now(), updated_at = now()
            where id = ${versionId}`;

  return { id: run.id, ran_at: run.ran_at, result, error_count: errors, warning_count: warnings, findings };
}

export async function latestValidation(versionId: string) {
  const [run] = await sql<any[]>`
    select * from studio.version_validations
    where workflow_version_id = ${versionId} order by ran_at desc limit 1`;
  if (!run) return null;
  const findings = await sql<any[]>`
    select * from studio.version_validation_findings where validation_id = ${run.id}
    order by case severity when 'error' then 0 else 1 end, code`;
  return { ...run, findings };
}

/* ── publishing ──────────────────────────────────────────────────────────── */

/** The resolved configuration, exactly as the runtime would read it. */
export function buildSnapshot(version: any, machine: Machine) {
  const stage = (id: string) => machine.stages.find((s) => s.id === id);
  const status = (id: string | null) => (id ? machine.statuses.find((s) => s.id === id) : null);

  return {
    workflow: { key: version.definition_key, name: version.definition_name, version: version.version },
    stages: machine.stages.map((s) => ({
      key: s.key, name: s.name, short_name: s.short_name, ordinal: s.ordinal,
      owner_role: s.owner_role_key, pipeline_visible: s.is_pipeline_visible,
      statuses: machine.statuses
        .filter((t) => t.stage_id === s.id)
        .sort((a, b) => a.ordinal - b.ordinal)
        .map((t) => ({
          key: t.key, name: t.name, ordinal: t.ordinal,
          entry: t.is_entry, terminal: t.is_terminal, repeatable: t.is_repeatable,
        })),
    })),
    transitions: machine.transitions.filter((t) => t.active).map((t) => ({
      key: t.key,
      from: status(t.from_status_id)?.key ?? null,
      to: status(t.to_status_id)?.key,
      label: t.label, verb: t.verb, trigger: t.trigger_kind, trigger_ref: t.trigger_ref,
      loop_back: t.is_loop_back, allows_override: t.allows_override,
      gate: t.gate_note, refusal_message: t.refusal_message,
      effects: machine.effects
        .filter((e) => e.transition_id === t.id && e.active)
        .sort((a, b) => a.ordinal - b.ordinal)
        .map((e) => ({
          ordinal: e.ordinal, kind: e.effect_kind, target: e.target_key,
          run_mode: e.run_mode, required: e.is_required,
          applies_when: e.applies_when_note, params: e.params,
        })),
    })),
    overlays: machine.overlays.filter((o) => o.active).map((o) => ({
      key: o.key, name: o.name, position: o.pipeline_position,
      blocks_transitions: o.blocks_transitions,
      requires_reason_to_set: o.requires_reason_to_set,
      requires_reason_to_clear: o.requires_reason_to_clear,
    })),
    stage_entry_effects: machine.effects
      .filter((e) => e.anchor_kind !== 'transition' && e.active)
      .map((e) => ({ anchor: e.anchor_kind, stage: stage(e.stage_id)?.key, kind: e.effect_kind, target: e.target_key })),
  };
}

export class PublishRefused extends Error {
  constructor(message: string, readonly detail?: unknown) { super(message); }
}

/**
 * Validate, then publish. The order is the point: a publish always runs the
 * validator itself rather than trusting whatever run happened to be on the
 * version, so a draft cannot be edited after a passing run and published on
 * the strength of it.
 */
export async function publishVersion(versionId: string, by = 'studio') {
  const version = await loadVersion(versionId);
  if (!version) throw new PublishRefused('No such version.');
  if (version.status !== 'draft') {
    throw new PublishRefused(`This version is ${version.status}. Only a draft can be published.`);
  }

  const run = await runValidation(versionId, 'pre_publish');
  if (run.result === 'fail') {
    throw new PublishRefused(
      `Publishing refused: ${run.error_count} error${run.error_count === 1 ? '' : 's'} must be fixed first.`,
      run,
    );
  }

  const machine = await loadMachine(versionId);
  const content = buildSnapshot(version, machine);
  const json = JSON.stringify(content);
  const hash = createHash('sha256').update(json).digest('hex');

  const row_counts = {
    stages: machine.stages.length,
    statuses: machine.statuses.length,
    transitions: machine.transitions.filter((t) => t.active).length,
    overlays: machine.overlays.filter((o) => o.active).length,
    effects: machine.effects.filter((e) => e.active).length,
  };

  await sql.begin(async (tx) => {
    // Retire whatever was live. The unique index allows one published version
    // per definition, so this is not a courtesy — the insert would fail.
    await tx`update studio.workflow_versions
             set status = 'retired', retired_at = now(),
                 retire_reason = ${'superseded by version ' + version.version}
             where workflow_definition_id = ${version.workflow_definition_id} and status = 'published'`;

    await tx`update studio.workflow_versions
             set status = 'published', published_at = now(), published_by = ${by},
                 effective_from = now(), content_hash = ${hash}, updated_at = now()
             where id = ${versionId}`;

    await tx`insert into studio.config_snapshots ${tx({
      workflow_version_id: versionId, content: content as never, content_hash: hash,
      row_counts: row_counts as never, byte_size: Buffer.byteLength(json), built_by: by,
    }, 'workflow_version_id', 'content', 'content_hash', 'row_counts', 'byte_size', 'built_by')}
    on conflict (workflow_version_id) do update
      set content = excluded.content, content_hash = excluded.content_hash,
          row_counts = excluded.row_counts, byte_size = excluded.byte_size, built_at = now()`;
  });

  return { ok: true, hash, row_counts, byte_size: Buffer.byteLength(json), validation: run };
}

/** Copy a version into a new draft. Everything is remapped to new ids so the
    composite keys keep pointing inside the new version. */
export async function cloneToDraft(versionId: string, label: string, by = 'studio') {
  const source = await loadVersion(versionId);
  if (!source) throw new PublishRefused('No such version.');
  const machine = await loadMachine(versionId);

  return sql.begin(async (tx) => {
    const [{ next }] = (await tx`
      select coalesce(max(version), 0) + 1 as next
      from studio.workflow_versions where workflow_definition_id = ${source.workflow_definition_id}`) as unknown as { next: number }[];

    const [draft] = (await tx`
      insert into studio.workflow_versions ${tx({
        workflow_definition_id: source.workflow_definition_id, version: next, status: 'draft',
        label, cloned_from_version_id: versionId, created_by: by,
      }, 'workflow_definition_id', 'version', 'status', 'label', 'cloned_from_version_id', 'created_by')}
      returning id, version`) as unknown as { id: string; version: number }[];

    const stageMap = new Map<string, string>();
    for (const s of machine.stages) {
      const [row] = (await tx`insert into studio.stages ${tx({
        workflow_version_id: draft.id, key: s.key, name: s.name, short_name: s.short_name,
        ordinal: s.ordinal, owner_role_id: s.owner_role_id,
        is_pipeline_visible: s.is_pipeline_visible, source_note: s.source_note,
      }, 'workflow_version_id', 'key', 'name', 'short_name', 'ordinal', 'owner_role_id',
         'is_pipeline_visible', 'source_note')} returning id`) as unknown as { id: string }[];
      stageMap.set(s.id, row.id);
    }

    const statusMap = new Map<string, string>();
    for (const s of machine.statuses) {
      const [row] = (await tx`insert into studio.statuses ${tx({
        workflow_version_id: draft.id, stage_id: stageMap.get(s.stage_id)!, key: s.key, name: s.name,
        ordinal: s.ordinal, is_entry: s.is_entry, is_terminal: s.is_terminal,
        is_repeatable: s.is_repeatable, owner_role_id: s.owner_role_id, source_note: s.source_note,
      }, 'workflow_version_id', 'stage_id', 'key', 'name', 'ordinal', 'is_entry', 'is_terminal',
         'is_repeatable', 'owner_role_id', 'source_note')} returning id`) as unknown as { id: string }[];
      statusMap.set(s.id, row.id);
    }

    const transitionMap = new Map<string, string>();
    for (const t of machine.transitions) {
      const [row] = (await tx`insert into studio.status_transitions ${tx({
        workflow_version_id: draft.id, key: t.key,
        from_status_id: t.from_status_id ? statusMap.get(t.from_status_id)! : null,
        to_status_id: statusMap.get(t.to_status_id)!,
        label: t.label, verb: t.verb, trigger_kind: t.trigger_kind, trigger_ref: t.trigger_ref,
        is_loop_back: t.is_loop_back, allows_override: t.allows_override, gate_note: t.gate_note,
        refusal_message: t.refusal_message, ordinal: t.ordinal, active: t.active, source_note: t.source_note,
      }, 'workflow_version_id', 'key', 'from_status_id', 'to_status_id', 'label', 'verb', 'trigger_kind',
         'trigger_ref', 'is_loop_back', 'allows_override', 'gate_note', 'refusal_message', 'ordinal',
         'active', 'source_note')} returning id`) as unknown as { id: string }[];
      transitionMap.set(t.id, row.id);
    }

    for (const o of machine.overlays) {
      await tx`insert into studio.workflow_overlay_states ${tx({
        workflow_version_id: draft.id, key: o.key, name: o.name, pipeline_position: o.pipeline_position,
        blocks_transitions: o.blocks_transitions, requires_reason_to_set: o.requires_reason_to_set,
        requires_reason_to_clear: o.requires_reason_to_clear, set_by_note: o.set_by_note,
        clear_by_note: o.clear_by_note, ordinal: o.ordinal, active: o.active, source_note: o.source_note,
      }, 'workflow_version_id', 'key', 'name', 'pipeline_position', 'blocks_transitions',
         'requires_reason_to_set', 'requires_reason_to_clear', 'set_by_note', 'clear_by_note',
         'ordinal', 'active', 'source_note')}`;
    }

    for (const e of machine.effects) {
      await tx`insert into studio.workflow_effects ${tx({
        workflow_version_id: draft.id, anchor_kind: e.anchor_kind,
        transition_id: e.transition_id ? transitionMap.get(e.transition_id)! : null,
        stage_id: e.stage_id ? stageMap.get(e.stage_id)! : null,
        ordinal: e.ordinal, effect_kind: e.effect_kind, target_key: e.target_key,
        params: e.params as never, applies_when_note: e.applies_when_note, run_mode: e.run_mode,
        is_required: e.is_required, active: e.active, source_note: e.source_note,
      }, 'workflow_version_id', 'anchor_kind', 'transition_id', 'stage_id', 'ordinal', 'effect_kind',
         'target_key', 'params', 'applies_when_note', 'run_mode', 'is_required', 'active', 'source_note')}`;
    }

    return draft;
  });
}
