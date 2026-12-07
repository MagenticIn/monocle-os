import { Hono } from 'hono';
import { sql } from '../lib/db.ts';
import { loadWorkflow, compile, runWorkflow, addNode, removeNode, chainOrder } from '../lib/workflows.ts';
import { normaliseRole } from '../lib/roles.ts';
import { CompileError } from '../engine/guard.ts';
import { NODE_TYPES } from '../engine/registry.ts';

export const workflows = new Hono();

const slug = (s: string) => String(s).toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'workflow';

async function note(kind: string, subject: string, payload: Record<string, unknown> = {}) {
  await sql`insert into builder.events ${sql({ kind, subject, payload: payload as never }, 'kind', 'subject', 'payload')}`;
}

/** Everything a route needs, or a 404 the caller can return directly. */
async function need(key: string) {
  const wf = await loadWorkflow(key);
  if (!wf) throw new CompileError(`no workflow called "${key}"`);
  return wf;
}

workflows.get('/', async (c) => {
  const rows = await sql<any[]>`
    select w.key, w.name, w.description, w.datasource_key, w.state, w.version, w.updated_at,
           d.label as datasource_label,
           (select count(*)::int from builder.workflow_nodes n where n.workflow_id = w.id) as step_count,
           (select count(*)::int from builder.widgets g where g.workflow_key = w.key) as widget_count,
           (select status from builder.workflow_runs r where r.workflow_key = w.key order by ran_at desc limit 1) as last_run
    from builder.workflows w
    join builder.datasources d on d.key = w.datasource_key
    order by w.updated_at desc`;
  return c.json({ workflows: rows });
});

/** A new workflow is never empty: it arrives with a Source and an Output, so
 *  the first thing on the canvas is already a legal chain. */
workflows.post('/', async (c) => {
  const body = await c.req.json<any>();
  const key = slug(body.key ?? body.name ?? 'workflow');
  const [exists] = await sql<any[]>`select 1 from builder.workflows where key = ${key}`;
  if (exists) return c.json({ error: `a workflow called "${key}" already exists` }, 409);

  const [ds] = await sql<any[]>`select key, label from builder.datasources where key = ${body.datasource_key}`;
  if (!ds) return c.json({ error: `no datasource called "${body.datasource_key}"` }, 400);

  await sql.begin(async (tx) => {
    const [wf] = (await tx`insert into builder.workflows ${tx({
      key, name: body.name ?? key, description: body.description ?? null, datasource_key: ds.key,
    }, 'key', 'name', 'description', 'datasource_key')} returning id`) as unknown as { id: number }[];

    await tx`insert into builder.workflow_nodes ${tx([
      { workflow_id: wf.id, key: 'n1', type: 'source', label: ds.label, config: {} as never, pos_x: 60, pos_y: 44 },
      { workflow_id: wf.id, key: 'n2', type: 'output', label: 'Output', config: { preview: 'table' } as never, pos_x: 310, pos_y: 44 },
    ], 'workflow_id', 'key', 'type', 'label', 'config', 'pos_x', 'pos_y')}`;

    await tx`insert into builder.workflow_edges ${tx({ workflow_id: wf.id, from_key: 'n1', to_key: 'n2' },
      'workflow_id', 'from_key', 'to_key')}`;
  });

  await note('workflow.created', key, { datasource: ds.key });
  return c.json(await loadWorkflow(key), 201);
});

workflows.get('/:key', async (c) => {
  const wf = await loadWorkflow(c.req.param('key'));
  if (!wf) return c.json({ error: 'no such workflow' }, 404);
  return c.json({ ...wf, order: chainOrder(wf.nodes, wf.edges) });
});

workflows.patch('/:key', async (c) => {
  const body = await c.req.json<any>();
  const patch: Record<string, unknown> = {};
  for (const f of ['name', 'description', 'state'] as const) if (body[f] !== undefined) patch[f] = body[f];
  if (!Object.keys(patch).length) return c.json({ error: 'nothing to change' }, 400);
  await sql`update builder.workflows set ${sql(patch as never)}, updated_at = now()
            where key = ${c.req.param('key')}`;
  return c.json(await loadWorkflow(c.req.param('key')));
});

workflows.delete('/:key', async (c) => {
  const key = c.req.param('key');
  const [bound] = await sql<any[]>`select count(*)::int as n from builder.widgets where workflow_key = ${key}`;
  if (bound.n > 0) {
    return c.json({ error: `${bound.n} widget${bound.n === 1 ? ' is' : 's are'} bound to this workflow. Remove them first` }, 409);
  }
  await sql`delete from builder.workflows where key = ${key}`;
  await note('workflow.deleted', key);
  return c.json({ ok: true });
});

/* ── steps ──────────────────────────────────────────────────────────────── */

workflows.post('/:key/nodes', async (c) => {
  const wf = await need(c.req.param('key'));
  const body = await c.req.json<any>();
  const key = await addNode(wf, body.type, body.config, body.label);
  await note('workflow.step_added', wf.key, { type: body.type, node: key });
  return c.json({ ...(await loadWorkflow(wf.key)), added: key }, 201);
});

workflows.patch('/:key/nodes/:nodeKey', async (c) => {
  const wf = await need(c.req.param('key'));
  const nodeKey = c.req.param('nodeKey');
  const body = await c.req.json<any>();
  const patch: Record<string, unknown> = {};
  if (body.config !== undefined) patch.config = body.config;
  if (body.label !== undefined) patch.label = body.label;
  if (body.pos_x !== undefined) patch.pos_x = Math.round(Number(body.pos_x));
  if (body.pos_y !== undefined) patch.pos_y = Math.round(Number(body.pos_y));
  if (!Object.keys(patch).length) return c.json({ error: 'nothing to change' }, 400);

  await sql`update builder.workflow_nodes set ${sql(patch as never)}
            where workflow_id = ${wf.id} and key = ${nodeKey}`;
  // A position nudge is not a new version of the workflow.
  if (body.config !== undefined || body.label !== undefined) {
    await sql`update builder.workflows set updated_at = now(), version = version + 1 where id = ${wf.id}`;
  }
  return c.json(await loadWorkflow(wf.key));
});

workflows.delete('/:key/nodes/:nodeKey', async (c) => {
  const wf = await need(c.req.param('key'));
  await removeNode(wf, c.req.param('nodeKey'));
  await note('workflow.step_removed', wf.key, { node: c.req.param('nodeKey') });
  return c.json(await loadWorkflow(wf.key));
});

/** Re-lay the chain out left to right. Purely cosmetic. */
workflows.post('/:key/tidy', async (c) => {
  const wf = await need(c.req.param('key'));
  const order = chainOrder(wf.nodes, wf.edges);
  await sql.begin(async (tx) => {
    for (const [i, key] of order.entries()) {
      await tx`update builder.workflow_nodes set pos_x = ${60 + i * 250}, pos_y = ${44 + (i % 2 === 1 ? 24 : 0)}
               where workflow_id = ${wf.id} and key = ${key}`;
    }
  });
  return c.json(await loadWorkflow(wf.key));
});

/* ── compile and run ────────────────────────────────────────────────────── */

/** Compile without touching the database. This is what the Studio calls on
 *  every edit, so the SQL panel and the errors are live. */
workflows.post('/:key/compile', async (c) => {
  const wf = await need(c.req.param('key'));
  const role = normaliseRole(c.req.query('role'));
  try {
    const compiled = compile(wf, role);
    return c.json({ ok: true, ...compiled });
  } catch (e: any) {
    return c.json({
      ok: false,
      error: { message: e?.message ?? String(e), nodeKey: e instanceof CompileError ? e.nodeKey : undefined },
      plan: e instanceof CompileError ? e.plan : undefined,
    });
  }
});

workflows.post('/:key/run', async (c) => {
  const wf = await need(c.req.param('key'));
  const result = await runWorkflow(wf, normaliseRole(c.req.query('role')));
  return c.json(result, result.ok ? 200 : 200); // a failed compile is a result, not a transport error
});

workflows.get('/:key/runs', async (c) => {
  const rows = await sql<any[]>`
    select id, status, role, row_count, duration_ms, error, ran_at, compiled_sql
    from builder.workflow_runs where workflow_key = ${c.req.param('key')}
    order by ran_at desc limit 25`;
  return c.json({ runs: rows });
});

workflows.get('/:key/node-types', (c) => c.json({ nodeTypes: NODE_TYPES }));
