import { Hono } from 'hono';
import { sql, dbMessage } from '../lib/db.ts';
import {
  loadVersion, loadMachine, runValidation, latestValidation,
  publishVersion, cloneToDraft, buildSnapshot, PublishRefused,
} from '../lib/machine.ts';

export const api = new Hono();

/* Every write goes through here. The database refuses edits to a published
   version by trigger, so this does not re-check it — it translates the
   refusal, which is already written for a person to read. */
async function write<T>(fn: () => Promise<T>) {
  try { return { ok: true as const, data: await fn() }; }
  catch (e: any) { return { ok: false as const, error: dbMessage(e) }; }
}

api.get('/health', async (c) => {
  const [r] = await sql<{ now: string }[]>`select now() as now`;
  return c.json({ ok: true, now: r.now });
});

/* ── workflows and versions ─────────────────────────────────────────────── */
api.get('/workflows', async (c) => {
  const rows = await sql<any[]>`
    select d.id, d.key, d.name, d.description, d.is_default,
           v.id as version_id, v.version, v.status, v.label, v.published_at, v.updated_at,
           v.content_hash, v.cloned_from_version_id
    from studio.workflow_definitions d
    join studio.workflow_versions v on v.workflow_definition_id = d.id
    order by d.key, v.version desc`;
  const byDef = new Map<string, any>();
  for (const r of rows) {
    if (!byDef.has(r.id)) {
      byDef.set(r.id, { id: r.id, key: r.key, name: r.name, description: r.description, is_default: r.is_default, versions: [] });
    }
    byDef.get(r.id).versions.push({
      id: r.version_id, version: r.version, status: r.status, label: r.label,
      published_at: r.published_at, updated_at: r.updated_at,
      content_hash: r.content_hash, cloned_from_version_id: r.cloned_from_version_id,
    });
  }
  return c.json({ workflows: [...byDef.values()] });
});

api.get('/roles', async (c) =>
  c.json({ roles: await sql<any[]>`select id, key, name, blurb from studio.roles order by ordinal` }));

api.get('/surfaces', async (c) =>
  c.json({ surfaces: await sql<any[]>`select * from studio.admin_surfaces where active order by ordinal` }));

/** The whole editor payload: the version, its machine, and where validation stands. */
api.get('/versions/:id', async (c) => {
  const id = c.req.param('id');
  const version = await loadVersion(id);
  if (!version) return c.json({ error: 'No such version.' }, 404);
  const [machine, validation] = await Promise.all([loadMachine(id), latestValidation(id)]);
  return c.json({ version, ...machine, validation, editable: version.status === 'draft' });
});

api.post('/versions/:id/validate', async (c) => {
  const run = await runValidation(c.req.param('id'), 'manual');
  return c.json(run);
});

api.post('/versions/:id/publish', async (c) => {
  try {
    return c.json(await publishVersion(c.req.param('id')));
  } catch (e: any) {
    if (e instanceof PublishRefused) return c.json({ ok: false, error: e.message, validation: e.detail }, 409);
    return c.json({ ok: false, error: dbMessage(e) }, 500);
  }
});

api.post('/versions/:id/clone', async (c) => {
  const body = await c.req.json<any>().catch(() => ({}));
  const r = await write(() => cloneToDraft(c.req.param('id'), body.label ?? 'New draft'));
  return r.ok ? c.json(r.data, 201) : c.json({ error: r.error }, 409);
});

api.get('/versions/:id/snapshot', async (c) => {
  const id = c.req.param('id');
  const [snap] = await sql<any[]>`select * from studio.config_snapshots where workflow_version_id = ${id}`;
  if (snap) return c.json(snap);
  // A draft has no snapshot; build what it would produce, so the console can
  // diff a draft against the live version before anything is published.
  const version = await loadVersion(id);
  if (!version) return c.json({ error: 'No such version.' }, 404);
  const content = buildSnapshot(version, await loadMachine(id));
  return c.json({ workflow_version_id: id, content, provisional: true });
});

/** What changed between two versions, by key. */
api.get('/versions/:id/diff', async (c) => {
  const mine = await loadVersion(c.req.param('id'));
  if (!mine) return c.json({ error: 'No such version.' }, 404);
  const againstId = c.req.query('against');

  const other = againstId
    ? await loadVersion(againstId)
    : (await sql<any[]>`select v.*, d.key as definition_key, d.name as definition_name
                        from studio.workflow_versions v
                        join studio.workflow_definitions d on d.id = v.workflow_definition_id
                        where v.workflow_definition_id = ${mine.workflow_definition_id}
                          and v.status = 'published' limit 1`)[0];

  if (!other) return c.json({ against: null, changes: [], note: 'Nothing is published yet, so there is nothing to compare with.' });

  const [a, b] = await Promise.all([loadMachine(other.id), loadMachine(mine.id)]);
  const changes: any[] = [];

  const compare = (kind: string, left: any[], right: any[], fields: string[]) => {
    const L = new Map(left.map((x) => [x.key, x]));
    const R = new Map(right.map((x) => [x.key, x]));
    for (const [k, r] of R) {
      const l = L.get(k);
      if (!l) { changes.push({ kind, key: k, change: 'added', label: r.name ?? r.label }); continue; }
      const diffs = fields.filter((fl) => String(l[fl] ?? '') !== String(r[fl] ?? ''));
      if (diffs.length) {
        changes.push({
          kind, key: k, change: 'changed', label: r.name ?? r.label,
          fields: diffs.map((fl) => ({ field: fl, from: l[fl], to: r[fl] })),
        });
      }
    }
    for (const [k, l] of L) if (!R.has(k)) changes.push({ kind, key: k, change: 'removed', label: l.name ?? l.label });
  };

  compare('stage', a.stages, b.stages, ['name', 'ordinal', 'owner_role_id', 'is_pipeline_visible']);
  compare('status', a.statuses, b.statuses, ['name', 'ordinal', 'is_entry', 'is_terminal', 'is_repeatable']);
  compare('transition', a.transitions, b.transitions, ['label', 'verb', 'trigger_kind', 'trigger_ref', 'is_loop_back', 'allows_override', 'gate_note', 'active']);
  compare('overlay', a.overlays, b.overlays, ['name', 'pipeline_position', 'blocks_transitions']);

  return c.json({
    against: { id: other.id, version: other.version, status: other.status },
    mine: { id: mine.id, version: mine.version, status: mine.status },
    changes,
  });
});

/* ── editing the machine ────────────────────────────────────────────────── */
const slug = (s: string, allowDot = false) => String(s).toLowerCase().trim()
  .replace(allowDot ? /[^a-z0-9_.]+/g : /[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);

api.post('/versions/:id/stages', async (c) => {
  const versionId = c.req.param('id');
  const b = await c.req.json<any>();
  const r = await write(async () => {
    const [{ next }] = (await sql`select coalesce(max(ordinal),0)+1 as next from studio.stages
                                  where workflow_version_id = ${versionId}`) as unknown as { next: number }[];
    const [row] = (await sql`insert into studio.stages ${sql({
      workflow_version_id: versionId, key: slug(b.key ?? b.name), name: b.name ?? 'New stage',
      short_name: b.short_name ?? null, ordinal: b.ordinal ?? next, owner_role_id: b.owner_role_id ?? null,
      source_note: b.source_note ?? 'Added in the studio',
    }, 'workflow_version_id', 'key', 'name', 'short_name', 'ordinal', 'owner_role_id', 'source_note')}
    returning *`) as unknown as any[];
    return row;
  });
  return r.ok ? c.json(r.data, 201) : c.json({ error: r.error }, 409);
});

const patchable: Record<string, string[]> = {
  stages: ['key', 'name', 'short_name', 'ordinal', 'owner_role_id', 'is_pipeline_visible', 'source_note'],
  statuses: ['key', 'name', 'ordinal', 'is_entry', 'is_terminal', 'is_repeatable', 'stage_id', 'owner_role_id', 'source_note'],
  status_transitions: ['key', 'label', 'verb', 'trigger_kind', 'trigger_ref', 'is_loop_back', 'allows_override',
                       'gate_note', 'refusal_message', 'ordinal', 'active', 'from_status_id', 'to_status_id', 'source_note'],
  workflow_overlay_states: ['key', 'name', 'pipeline_position', 'blocks_transitions', 'requires_reason_to_set',
                            'requires_reason_to_clear', 'set_by_note', 'clear_by_note', 'active'],
  workflow_effects: ['ordinal', 'effect_kind', 'target_key', 'run_mode', 'is_required', 'applies_when_note', 'active'],
};

function crud(path: string, table: string) {
  api.patch(`/${path}/:id`, async (c) => {
    const b = await c.req.json<any>();
    const patch: Record<string, unknown> = {};
    for (const f of patchable[table]) if (b[f] !== undefined) patch[f] = b[f];
    if (!Object.keys(patch).length) return c.json({ error: 'Nothing to change.' }, 400);
    const r = await write(async () => {
      const [row] = (await sql`update studio.${sql.unsafe(table)} set ${sql(patch as never)}
                               where id = ${c.req.param('id')} returning *`) as unknown as any[];
      return row;
    });
    return r.ok ? c.json(r.data) : c.json({ error: r.error }, 409);
  });

  api.delete(`/${path}/:id`, async (c) => {
    const r = await write(async () => {
      await sql`delete from studio.${sql.unsafe(table)} where id = ${c.req.param('id')}`;
      return { ok: true };
    });
    return r.ok ? c.json(r.data) : c.json({ error: r.error }, 409);
  });
}

crud('stages', 'stages');
crud('statuses', 'statuses');
crud('transitions', 'status_transitions');
crud('overlays', 'workflow_overlay_states');
crud('effects', 'workflow_effects');

api.post('/versions/:id/statuses', async (c) => {
  const versionId = c.req.param('id');
  const b = await c.req.json<any>();
  const r = await write(async () => {
    const [{ next }] = (await sql`select coalesce(max(ordinal),0)+1 as next from studio.statuses
                                  where stage_id = ${b.stage_id}`) as unknown as { next: number }[];
    const [row] = (await sql`insert into studio.statuses ${sql({
      workflow_version_id: versionId, stage_id: b.stage_id, key: slug(b.key ?? b.name, true),
      name: b.name ?? 'New status', ordinal: b.ordinal ?? next,
      is_entry: !!b.is_entry, is_terminal: !!b.is_terminal, is_repeatable: !!b.is_repeatable,
      source_note: b.source_note ?? 'Added in the studio',
    }, 'workflow_version_id', 'stage_id', 'key', 'name', 'ordinal', 'is_entry', 'is_terminal',
       'is_repeatable', 'source_note')} returning *`) as unknown as any[];
    return row;
  });
  return r.ok ? c.json(r.data, 201) : c.json({ error: r.error }, 409);
});

/** Two labelled routes may exist between the same pair of statuses — that is
 *  why the design replaced UNIQUE (from, to) with UNIQUE (version, key). So a
 *  key that is taken gets a suffix rather than an error. */
async function freeKey(versionId: string, wanted: string) {
  const taken = (await sql<{ key: string }[]>`
    select key from studio.status_transitions
    where workflow_version_id = ${versionId} and (key = ${wanted} or key like ${wanted + '_%'})`)
    .map((r) => r.key);
  if (!taken.includes(wanted)) return wanted;
  for (let i = 2; ; i++) if (!taken.includes(`${wanted}_${i}`)) return `${wanted}_${i}`;
}

api.post('/versions/:id/transitions', async (c) => {
  const versionId = c.req.param('id');
  const b = await c.req.json<any>();
  const r = await write(async () => {
    const [{ next }] = (await sql`select coalesce(max(ordinal),0)+1 as next from studio.status_transitions
                                  where workflow_version_id = ${versionId}`) as unknown as { next: number }[];
    const [row] = (await sql`insert into studio.status_transitions ${sql({
      workflow_version_id: versionId, key: await freeKey(versionId, slug(b.key ?? b.label ?? 'move', true)),
      from_status_id: b.from_status_id ?? null, to_status_id: b.to_status_id,
      label: b.label ?? 'New move', verb: b.verb ?? null,
      trigger_kind: b.trigger_kind ?? 'manual', trigger_ref: b.trigger_ref ?? null,
      is_loop_back: !!b.is_loop_back, allows_override: !!b.allows_override,
      gate_note: b.gate_note ?? null, ordinal: next, source_note: 'Added in the studio',
    }, 'workflow_version_id', 'key', 'from_status_id', 'to_status_id', 'label', 'verb', 'trigger_kind',
       'trigger_ref', 'is_loop_back', 'allows_override', 'gate_note', 'ordinal', 'source_note')}
    returning *`) as unknown as any[];
    return row;
  });
  return r.ok ? c.json(r.data, 201) : c.json({ error: r.error }, 409);
});

api.post('/versions/:id/effects', async (c) => {
  const versionId = c.req.param('id');
  const b = await c.req.json<any>();
  const r = await write(async () => {
    const [{ next }] = (await sql`select coalesce(max(ordinal),0)+1 as next from studio.workflow_effects
                                  where transition_id = ${b.transition_id}`) as unknown as { next: number }[];
    const [row] = (await sql`insert into studio.workflow_effects ${sql({
      workflow_version_id: versionId, anchor_kind: 'transition', transition_id: b.transition_id,
      ordinal: b.ordinal ?? next, effect_kind: b.effect_kind ?? 'send_email',
      target_key: b.target_key ?? null, run_mode: b.run_mode ?? 'outbox',
      is_required: !!b.is_required, source_note: 'Added in the studio',
    }, 'workflow_version_id', 'anchor_kind', 'transition_id', 'ordinal', 'effect_kind', 'target_key',
       'run_mode', 'is_required', 'source_note')} returning *`) as unknown as any[];
    return row;
  });
  return r.ok ? c.json(r.data, 201) : c.json({ error: r.error }, 409);
});

/** A warning can be accepted — but only with a reason. The database refuses a
    waiver without one, and refuses one on an error at all. */
api.post('/findings/:id/waive', async (c) => {
  const b = await c.req.json<any>();
  const r = await write(async () => {
    const [row] = (await sql`update studio.version_validation_findings
      set waived = true, waiver_reason = ${b.reason ?? null}, waived_at = now()
      where id = ${c.req.param('id')} returning *`) as unknown as any[];
    return row;
  });
  return r.ok ? c.json(r.data) : c.json({ error: r.error }, 409);
});
