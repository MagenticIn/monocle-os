import { Hono } from 'hono';
import { sql } from '../lib/db.ts';
import { loadWorkflow, loadWorkflowsByKeys, loadDashboardWorkflows, runWorkflow, writeRuns, type RunRecord } from '../lib/workflows.ts';
import { normaliseRole } from '../lib/roles.ts';
import { env } from '../lib/env.ts';

export const dashboards = new Hono();

const slug = (s: string) => String(s).toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'dashboard';

async function note(kind: string, subject: string, payload: Record<string, unknown> = {}) {
  await sql`insert into builder.events ${sql({ kind, subject, payload: payload as never }, 'kind', 'subject', 'payload')}`;
}

dashboards.get('/', async (c) => {
  const rows = await sql<any[]>`
    select d.key, d.name, d.description, d.updated_at,
           (select count(*)::int from builder.widgets w where w.dashboard_id = d.id) as widget_count
    from builder.dashboards d order by d.created_at`;
  return c.json({ dashboards: rows });
});

dashboards.post('/', async (c) => {
  const body = await c.req.json<any>();
  const key = slug(body.key ?? body.name);
  const [existing] = await sql<any[]>`select key from builder.dashboards where key = ${key}`;
  if (existing) return c.json(await hydrate(key));
  await sql`insert into builder.dashboards ${sql({
    key, name: body.name ?? key, description: body.description ?? null,
  }, 'key', 'name', 'description')}`;
  await note('dashboard.created', key);
  return c.json(await hydrate(key), 201);
});

/* One query, not two. Against a database an ocean away a second round trip
   just to list the widgets was a fifth of what the dashboard took to draw. */
async function hydrate(key: string) {
  const rows = await sql<any[]>`
    select d.id, d.key, d.name, d.description, d.updated_at,
           w.id as widget_id, w.workflow_key, w.title, w.subtitle, w.kind, w.encoding,
           w.grid_x, w.grid_y, w.grid_w, w.grid_h,
           f.name as workflow_name, f.description as workflow_description
    from builder.dashboards d
    left join builder.widgets w on w.dashboard_id = d.id
    left join builder.workflows f on f.key = w.workflow_key
    where d.key = ${key}
    order by w.grid_y, w.grid_x, w.id`;
  if (!rows.length) return null;
  const { id, key: k, name, description, updated_at } = rows[0];
  const widgets = rows
    .filter((r) => r.widget_id != null)
    .map((r) => ({
      id: r.widget_id, workflow_key: r.workflow_key, title: r.title, subtitle: r.subtitle,
      kind: r.kind, encoding: r.encoding, grid_x: r.grid_x, grid_y: r.grid_y,
      grid_w: r.grid_w, grid_h: r.grid_h,
      workflow_name: r.workflow_name, workflow_description: r.workflow_description,
    }));
  return { id, key: k, name, description, updated_at, widgets };
}

dashboards.get('/:key', async (c) => {
  const d = await hydrate(c.req.param('key'));
  return d ? c.json(d) : c.json({ error: 'no such dashboard' }, 404);
});

dashboards.delete('/:key', async (c) => {
  await sql`delete from builder.dashboards where key = ${c.req.param('key')}`;
  await note('dashboard.deleted', c.req.param('key'));
  return c.json({ ok: true });
});

/* ── widgets ────────────────────────────────────────────────────────────── */

dashboards.post('/:key/widgets', async (c) => {
  const d = await hydrate(c.req.param('key'));
  if (!d) return c.json({ error: 'no such dashboard' }, 404);
  const body = await c.req.json<any>();

  const wf = await loadWorkflow(body.workflow_key);
  if (!wf) return c.json({ error: `no workflow called "${body.workflow_key}"` }, 400);

  // A widget may only bind to a workflow that compiles. Otherwise a dashboard
  // can be left pointing at something that has never produced a row.
  const probe = await runWorkflow(wf, 'credit');
  if (!probe.ok) {
    return c.json({ error: `that workflow does not compile: ${probe.error?.message}`, nodeKey: probe.error?.nodeKey }, 409);
  }

  // Drop it under whatever is already there unless the caller placed it.
  const nextY = d.widgets.length ? Math.max(...d.widgets.map((w: any) => w.grid_y + w.grid_h)) : 0;

  const [row] = (await sql`insert into builder.widgets ${sql({
    dashboard_id: d.id, workflow_key: body.workflow_key, title: body.title ?? wf.name,
    subtitle: body.subtitle ?? null, kind: body.kind ?? 'table', encoding: (body.encoding ?? {}) as never,
    grid_x: body.grid_x ?? 0, grid_y: body.grid_y ?? nextY,
    grid_w: body.grid_w ?? 6, grid_h: body.grid_h ?? 2,
  }, 'dashboard_id', 'workflow_key', 'title', 'subtitle', 'kind', 'encoding',
     'grid_x', 'grid_y', 'grid_w', 'grid_h')} returning id`) as unknown as { id: number }[];

  await sql`update builder.dashboards set updated_at = now() where id = ${d.id}`;
  await note('widget.added', d.key, { widget: row.id, workflow: body.workflow_key, kind: body.kind });
  return c.json(await hydrate(d.key), 201);
});

dashboards.patch('/:key/widgets/:id', async (c) => {
  const d = await hydrate(c.req.param('key'));
  if (!d) return c.json({ error: 'no such dashboard' }, 404);
  const body = await c.req.json<any>();
  const patch: Record<string, unknown> = {};
  for (const f of ['title', 'subtitle', 'kind'] as const) if (body[f] !== undefined) patch[f] = body[f];
  if (body.encoding !== undefined) patch.encoding = body.encoding;
  for (const f of ['grid_x', 'grid_y', 'grid_w', 'grid_h'] as const) {
    if (body[f] !== undefined) patch[f] = Math.round(Number(body[f]));
  }
  if (!Object.keys(patch).length) return c.json({ error: 'nothing to change' }, 400);
  await sql`update builder.widgets set ${sql(patch as never)}
            where dashboard_id = ${d.id} and id = ${Number(c.req.param('id'))}`;
  return c.json(await hydrate(d.key));
});

dashboards.delete('/:key/widgets/:id', async (c) => {
  const d = await hydrate(c.req.param('key'));
  if (!d) return c.json({ error: 'no such dashboard' }, 404);
  await sql`delete from builder.widgets where dashboard_id = ${d.id} and id = ${Number(c.req.param('id'))}`;
  await note('widget.removed', d.key, { widget: c.req.param('id') });
  return c.json(await hydrate(d.key));
});

/* ── the whole dashboard, run ────────────────────────────────────────────
   Every widget's workflow is compiled and executed under the requested role.
   They run concurrently because they are independent statements; the response
   carries each one's SQL, so nothing on screen is a number without a
   statement you can read behind it. */
dashboards.get('/:key/data', async (c) => {
  const t0 = Date.now();
  const key = c.req.param('key');
  const role = normaliseRole(c.req.query('role'));

  // The widgets and the workflows they name are fetched together rather than
  // one after the other — see loadDashboardWorkflows.
  const [d, loaded] = await Promise.all([hydrate(key), loadDashboardWorkflows(key)]);
  if (!d) return c.json({ error: 'no such dashboard' }, 404);
  const runLog: RunRecord[] = [];

  const results = await Promise.all(d.widgets.map(async (w: any) => {
    const wf = loaded.get(w.workflow_key);
    if (!wf) return { widget_id: w.id, ok: false, error: { message: `workflow "${w.workflow_key}" is gone` } };
    const r = await runWorkflow(wf, role, runLog);
    return {
      widget_id: w.id,
      ok: r.ok,
      rows: r.rows ?? [],
      columns: r.columns ?? [],
      sql: r.sql,
      params: r.params,
      scope: r.scope,
      ms: r.ms,
      error: r.error,
    };
  }));

  // One insert for the whole dashboard, after the answer is assembled.
  void writeRuns(runLog);

  return c.json({
    dashboard: { key: d.key, name: d.name, description: d.description },
    widgets: d.widgets,
    results,
    role,
    ms: Date.now() - t0,
    generated_at: new Date().toISOString(),
  });
});

/* ── snapshot export ─────────────────────────────────────────────────────
   Writes the dashboard's current result set to S3-compatible storage as one
   JSON object, with the SQL each number came from. Optional: without
   credentials the endpoint says so rather than failing. */
dashboards.post('/:key/snapshot', async (c) => {
  if (!env.s3) {
    return c.json({ ok: false, reason: 'no storage credentials configured — set AWS_ACCESS_KEY_ID in .env' }, 503);
  }
  const d = await hydrate(c.req.param('key'));
  if (!d) return c.json({ error: 'no such dashboard' }, 404);
  const role = normaliseRole(c.req.query('role'));

  const loaded = await loadWorkflowsByKeys(d.widgets.map((w: any) => w.workflow_key));
  const payload = await Promise.all(d.widgets.map(async (w: any) => {
    const wf = loaded.get(w.workflow_key);
    const r = wf ? await runWorkflow(wf, role) : null;
    return { widget: w.title, kind: w.kind, workflow: w.workflow_key, sql: r?.sql, rows: r?.rows ?? [] };
  }));

  const at = new Date().toISOString().replace(/[:.]/g, '-');
  // Namespaced by prefix rather than by bucket: object stores are cheap on
  // prefixes and awkward about buckets, and the credentials here reach one.
  const path = `dashboard-snapshots/${d.key}/${role}/${at}.json`;
  const body = JSON.stringify({ dashboard: d.key, role, generated_at: new Date().toISOString(), widgets: payload }, null, 2);

  try {
    const { S3Client } = await import('bun');
    const s3 = new S3Client({
      endpoint: env.s3.endpoint, accessKeyId: env.s3.accessKeyId,
      secretAccessKey: env.s3.secretAccessKey, region: env.s3.region, bucket: env.s3.bucket,
    });
    await s3.write(path, body, { type: 'application/json' });
    await note('dashboard.snapshot', d.key, { path, bytes: body.length, role });
    return c.json({ ok: true, path, bytes: body.length, bucket: env.s3.bucket });
  } catch (e: any) {
    return c.json({ ok: false, reason: String(e?.message ?? e) }, 502);
  }
});
