/* ============================================================================
   db:reset — build the whole thing from nothing.

   Applies both schemas, regenerates the demo warehouse and seeds the builder's
   own tables. Safe to run repeatedly: it drops and recreates the demo
   relations and truncates the builder ones, so the result is the same
   database every time.
   ============================================================================ */
import { sql } from '../lib/db.ts';
import { generate } from './demo-data.ts';
import { DATASOURCES, WORKFLOWS, DASHBOARDS } from './content.ts';
import { TUTORIALS } from './tutorials.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SQL_DIR = join(import.meta.dir, '..', '..', 'sql');
const t0 = Date.now();

function step(label: string) {
  process.stdout.write(`  ${label.padEnd(46, '.')} `);
  return (detail = 'ok') => console.log(detail);
}

async function file(name: string) {
  const done = step(name);
  await sql.unsafe(readFileSync(join(SQL_DIR, name), 'utf8'));
  done();
}

/** postgres.js wants objects; the generator produces positional rows. */
const toObjects = (rows: any[][], cols: string[]) =>
  rows.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]])));

async function bulk(table: string, rows: any[][], cols: string[], chunk = 500) {
  const objects = toObjects(rows, cols);
  for (let i = 0; i < objects.length; i += chunk) {
    const slice = objects.slice(i, i + chunk);
    await sql`insert into ${sql.unsafe(table)} ${sql(slice, ...cols)}`;
  }
  return objects.length;
}

console.log('\n  Monocle OS · Dashboard Builder — building the database\n');

await file('001-schema.sql');
await file('002-demo-schema.sql');

/* ── the warehouse ──────────────────────────────────────────────────────── */
{
  const done = step('generating the demo warehouse');
  const w = generate();
  const loans = await bulk('demo.loan_pipeline', w.loans, w.loanColumns);
  const events = await bulk('demo.loan_events', w.events, w.eventColumns);
  const orders = await bulk('demo.vendor_orders', w.orders, w.orderColumns);
  done(`${loans} loans · ${events} movements · ${orders} vendor orders`);
}

/* ── the builder's own rows ─────────────────────────────────────────────── */
{
  const done = step('clearing builder tables');
  await sql`truncate builder.widgets, builder.dashboards, builder.workflow_edges,
            builder.workflow_nodes, builder.workflow_runs, builder.workflows,
            builder.datasources, builder.tutorials, builder.events restart identity cascade`;
  done();
}

{
  const done = step('datasources');
  for (const d of DATASOURCES) {
    await sql`insert into builder.datasources ${sql({
      key: d.key, label: d.label, schema_name: d.schema_name,
      relation_name: d.relation_name, description: d.description,
      row_scopes: d.row_scopes as never,
    }, 'key', 'label', 'schema_name', 'relation_name', 'description', 'row_scopes')}`;
  }
  done(`${DATASOURCES.length}`);
}

{
  const done = step('workflows');
  let nodes = 0;
  for (const w of WORKFLOWS) {
    const [row] = (await sql`
      insert into builder.workflows ${sql({
        key: w.key, name: w.name, description: w.description,
        datasource_key: w.datasource_key, state: 'published',
      }, 'key', 'name', 'description', 'datasource_key', 'state')}
      returning id`) as unknown as { id: number }[];
    for (const n of w.nodes) {
      await sql`insert into builder.workflow_nodes ${sql({
        workflow_id: row.id, key: n.key, type: n.type, label: n.label,
        config: n.config as never, pos_x: n.pos_x, pos_y: n.pos_y,
      }, 'workflow_id', 'key', 'type', 'label', 'config', 'pos_x', 'pos_y')}`;
      nodes++;
    }
    for (const e of w.edges) {
      await sql`insert into builder.workflow_edges ${sql({
        workflow_id: row.id, from_key: e.from_key, to_key: e.to_key,
      }, 'workflow_id', 'from_key', 'to_key')}`;
    }
  }
  done(`${WORKFLOWS.length} workflows · ${nodes} steps`);
}

{
  const done = step('dashboards');
  let widgets = 0;
  for (const d of DASHBOARDS) {
    const [row] = (await sql`
      insert into builder.dashboards ${sql({ key: d.key, name: d.name, description: d.description },
        'key', 'name', 'description')} returning id`) as unknown as { id: number }[];
    for (const wg of d.widgets) {
      await sql`insert into builder.widgets ${sql({
        dashboard_id: row.id, workflow_key: wg.workflow_key, title: wg.title,
        subtitle: wg.subtitle, kind: wg.kind, encoding: wg.encoding as never,
        grid_x: wg.grid_x, grid_y: wg.grid_y, grid_w: wg.grid_w, grid_h: wg.grid_h,
      }, 'dashboard_id', 'workflow_key', 'title', 'subtitle', 'kind', 'encoding',
         'grid_x', 'grid_y', 'grid_w', 'grid_h')}`;
      widgets++;
    }
  }
  done(`${DASHBOARDS.length} dashboard · ${widgets} widgets`);
}

{
  const done = step('tutorials');
  for (const t of TUTORIALS) {
    await sql`insert into builder.tutorials ${sql({
      key: t.key, title: t.title, subtitle: t.subtitle,
      est_seconds: t.est_seconds, steps: t.steps as never,
    }, 'key', 'title', 'subtitle', 'est_seconds', 'steps')}`;
  }
  done(`${TUTORIALS.length} · ${TUTORIALS.reduce((n, t) => n + t.steps.length, 0)} steps`);
}

await sql`insert into builder.events ${sql({ kind: 'database.reset', subject: 'all', payload: {} as never },
  'kind', 'subject', 'payload')}`;

console.log(`\n  Done in ${((Date.now() - t0) / 1000).toFixed(1)}s.  Start the API with:  bun run dev\n`);
await sql.end();
