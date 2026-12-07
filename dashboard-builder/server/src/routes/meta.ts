import { Hono } from 'hono';
import { sql, readOnlyQuery } from '../lib/db.ts';
import { columnsOf } from '../lib/introspect.ts';
import { registryPayload } from '../engine/registry.ts';
import { ROLES, normaliseRole } from '../lib/roles.ts';
import { safeRelationPart } from '../engine/guard.ts';

export const meta = new Hono();

meta.get('/health', async (c) => {
  const [row] = await sql<{ now: string; version: string }[]>`select now() as now, version() as version`;
  return c.json({ ok: true, now: row.now, postgres: row.version.split(' ').slice(0, 2).join(' ') });
});

/** Everything the client needs to render the builder's vocabulary. */
meta.get('/registry', (c) => c.json({ ...registryPayload(), roles: ROLES }));

meta.get('/datasources', async (c) => {
  const rows = await sql<any[]>`select key, label, schema_name, relation_name, description, row_scopes
                                from builder.datasources order by key`;
  const withColumns = await Promise.all(rows.map(async (d) => ({
    ...d,
    columns: await columnsOf(d.schema_name, d.relation_name),
  })));
  return c.json({ datasources: withColumns });
});

/** A peek at the actual rows, under the role's scope like everything else. */
meta.get('/datasources/:key/preview', async (c) => {
  const role = normaliseRole(c.req.query('role'));
  const limit = Math.min(Math.max(1, Number(c.req.query('limit') ?? 25)), 200);
  const [d] = await sql<any[]>`select * from builder.datasources where key = ${c.req.param('key')}`;
  if (!d) return c.json({ error: 'no such datasource' }, 404);

  const columns = await columnsOf(d.schema_name, d.relation_name);
  const scope = d.row_scopes?.[role] ?? { label: 'all rows', conditions: [] };

  // Reuse the compiler rather than hand-rolling a second WHERE builder: a
  // one-node workflow is exactly what a preview is.
  const { compileWorkflow } = await import('../engine/compile.ts');
  const compiled = compileWorkflow({
    datasource: { key: d.key, label: d.label, schema_name: d.schema_name, relation_name: d.relation_name, row_scopes: d.row_scopes },
    columns,
    nodes: [
      { key: 'n1', type: 'source', label: 'Source', config: {} },
      { key: 'n2', type: 'limit', label: 'Preview', config: { count: limit } },
      { key: 'n3', type: 'output', label: 'Output', config: {} },
    ],
    edges: [{ from_key: 'n1', to_key: 'n2' }, { from_key: 'n2', to_key: 'n3' }],
    role,
  });

  const t0 = Date.now();
  const rows = await readOnlyQuery(compiled.sql, compiled.params);
  const [{ total }] = await readOnlyQuery<{ total: number }>(
    `select count(*)::int as total from ${safeRelationPart(d.schema_name, 'schema')}.${safeRelationPart(d.relation_name, 'relation')}`, []);

  return c.json({
    datasource: { key: d.key, label: d.label, relation: `${d.schema_name}.${d.relation_name}`, description: d.description },
    columns, rows, total, scope: { role, ...scope }, sql: compiled.sql, params: compiled.params, ms: Date.now() - t0,
  });
});

meta.get('/activity', async (c) => {
  const [runs, events] = await Promise.all([
    sql<any[]>`select id, workflow_key, status, role, row_count, duration_ms, error, ran_at, compiled_sql
               from builder.workflow_runs order by ran_at desc limit 60`,
    sql<any[]>`select id, kind, subject, actor, payload, at from builder.events order by at desc limit 40`,
  ]);
  return c.json({ runs, events });
});
