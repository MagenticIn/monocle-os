/* db:reset — build the studio schema and seed Spreo's process as version 1,
   published, plus an editable draft copied from it. */
import { sql } from '../lib/db.ts';
import { ROLES, STAGES, STATUSES, TRANSITIONS, OVERLAYS, EFFECTS, SURFACES } from './spreo.ts';
import { publishVersion, cloneToDraft } from '../lib/machine.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const t0 = Date.now();
const step = (label: string) => { process.stdout.write(`  ${label.padEnd(46, '.')} `); return (d = 'ok') => console.log(d); };

console.log('\n  Monocle OS · Studio — building the stage machine\n');

{
  const done = step('001-schema.sql');
  await sql.unsafe(readFileSync(join(import.meta.dir, '..', '..', 'sql', '001-schema.sql'), 'utf8'));
  done();
}

{
  const done = step('clearing');
  await sql`truncate studio.workflow_definitions, studio.roles, studio.admin_surfaces restart identity cascade`;
  done();
}

const roleIds = new Map<string, string>();
{
  const done = step('roles');
  for (const r of ROLES) {
    const [row] = (await sql`insert into studio.roles ${sql(r, 'key', 'name', 'blurb', 'ordinal')} returning id`) as unknown as { id: string }[];
    roleIds.set(r.key, row.id);
  }
  done(String(ROLES.length));
}

{
  const done = step('admin surfaces');
  for (const s of SURFACES) {
    await sql`insert into studio.admin_surfaces ${sql({ ...s, requires_version_status: s.requires_version_status as never },
      'key', 'name', 'description', 'capability', 'requires_version_status', 'ordinal')}`;
  }
  done(String(SURFACES.length));
}

/* ── the workflow, as a draft we then publish ─────────────────────────────── */
const [def] = (await sql`
  insert into studio.workflow_definitions ${sql({
    key: 'spreo_standard', name: 'Spreo Standard', is_default: true,
    description: 'The fallback. Matches any loan no other definition claims.',
    source_note: '14-dynamic-workflow.html — WF-100',
  }, 'key', 'name', 'is_default', 'description', 'source_note')} returning id`) as unknown as { id: string }[];

const [v1] = (await sql`
  insert into studio.workflow_versions ${sql({
    workflow_definition_id: def.id, version: 1, status: 'draft',
    label: 'The process as discovery recorded it', created_by: 'seed',
  }, 'workflow_definition_id', 'version', 'status', 'label', 'created_by')} returning id`) as unknown as { id: string }[];

const stageIds = new Map<string, string>();
{
  const done = step('stages');
  for (const s of STAGES) {
    const [row] = (await sql`insert into studio.stages ${sql({
      workflow_version_id: v1.id, key: s.key, name: s.name, short_name: s.short_name,
      ordinal: s.ordinal, owner_role_id: roleIds.get(s.owner)!, source_note: s.source_note,
    }, 'workflow_version_id', 'key', 'name', 'short_name', 'ordinal', 'owner_role_id', 'source_note')}
    returning id`) as unknown as { id: string }[];
    stageIds.set(s.key, row.id);
  }
  done(String(STAGES.length));
}

const statusIds = new Map<string, string>();
{
  const done = step('statuses');
  for (const s of STATUSES as any[]) {
    const [row] = (await sql`insert into studio.statuses ${sql({
      workflow_version_id: v1.id, stage_id: stageIds.get(s.stage)!, key: s.key, name: s.name,
      ordinal: s.ordinal, is_entry: !!s.is_entry, is_terminal: !!s.is_terminal,
      is_repeatable: !!s.is_repeatable, source_note: s.source_note ?? null,
    }, 'workflow_version_id', 'stage_id', 'key', 'name', 'ordinal', 'is_entry', 'is_terminal',
       'is_repeatable', 'source_note')} returning id`) as unknown as { id: string }[];
    statusIds.set(s.key, row.id);
  }
  done(String(STATUSES.length));
}

const transitionIds = new Map<string, string>();
{
  const done = step('transitions');
  for (const [i, t] of (TRANSITIONS as any[]).entries()) {
    const [row] = (await sql`insert into studio.status_transitions ${sql({
      workflow_version_id: v1.id, key: t.key,
      from_status_id: t.from ? statusIds.get(t.from)! : null,
      to_status_id: statusIds.get(t.to)!,
      label: t.label, verb: t.verb ?? null, trigger_kind: t.trigger_kind ?? 'manual',
      trigger_ref: t.trigger_ref ?? null, is_loop_back: !!t.is_loop_back,
      allows_override: !!t.allows_override, gate_note: t.gate_note ?? null,
      refusal_message: t.refusal_message ?? null, ordinal: i + 1, source_note: t.source_note ?? null,
    }, 'workflow_version_id', 'key', 'from_status_id', 'to_status_id', 'label', 'verb', 'trigger_kind',
       'trigger_ref', 'is_loop_back', 'allows_override', 'gate_note', 'refusal_message', 'ordinal',
       'source_note')} returning id`) as unknown as { id: string }[];
    transitionIds.set(t.key, row.id);
  }
  done(String(TRANSITIONS.length));
}

{
  const done = step('overlays');
  for (const o of OVERLAYS) {
    await sql`insert into studio.workflow_overlay_states ${sql({ ...o, workflow_version_id: v1.id },
      'workflow_version_id', 'key', 'name', 'pipeline_position', 'blocks_transitions',
      'requires_reason_to_set', 'requires_reason_to_clear', 'set_by_note', 'clear_by_note',
      'ordinal', 'source_note')}`;
  }
  done(String(OVERLAYS.length));
}

{
  const done = step('effects');
  for (const e of EFFECTS as any[]) {
    await sql`insert into studio.workflow_effects ${sql({
      workflow_version_id: v1.id, anchor_kind: 'transition',
      transition_id: transitionIds.get(e.transition)!, ordinal: e.ordinal,
      effect_kind: e.effect_kind, target_key: e.target_key, params: (e.params ?? {}) as never,
      applies_when_note: e.applies_when_note ?? null, run_mode: e.run_mode,
      is_required: !!e.is_required, source_note: e.source_note ?? null,
    }, 'workflow_version_id', 'anchor_kind', 'transition_id', 'ordinal', 'effect_kind', 'target_key',
       'params', 'applies_when_note', 'run_mode', 'is_required', 'source_note')}`;
  }
  done(String(EFFECTS.length));
}

/* Publish v1 through the real pipeline — validator and all — so the seeded
   state is one the studio itself could have produced. */
{
  const done = step('validate and publish v1');
  const r = await publishVersion(v1.id, 'seed');
  done(`${r.validation.result} · ${r.byte_size} bytes · hash ${r.hash.slice(0, 8)}…`);
}

{
  const done = step('clone v2 draft');
  const d = await cloneToDraft(v1.id, 'Working draft — try editing this one', 'seed');
  done(`version ${d.version}`);
}

console.log(`\n  Done in ${((Date.now() - t0) / 1000).toFixed(1)}s.  Start with:  bun run dev\n`);
await sql.end();
