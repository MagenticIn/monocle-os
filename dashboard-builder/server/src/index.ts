/* ============================================================================
   Monocle OS · Dashboard Builder — the API

   Bun serving Hono. Four groups of routes and one rule: the client is never
   told a number without also being told the statement that produced it.

     /api/registry        the builder's vocabulary — node types, operators,
                          measures, widget kinds, roles. The React app renders
                          its palette and its inspector from this, so there is
                          no second copy of the list to drift.
     /api/datasources     what may be read, and the columns each one carries.
     /api/workflows       the graphs: load, edit, compile, run.
     /api/dashboards      the bindings, and /data which runs every widget.
     /api/tutorials       the guided tours, as data.
   ============================================================================ */
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { env } from './lib/env.ts';
import { sql, reader } from './lib/db.ts';
import { primeColumns } from './lib/introspect.ts';
import { meta } from './routes/meta.ts';
import { workflows } from './routes/workflows.ts';
import { dashboards } from './routes/dashboards.ts';
import { tutorials } from './routes/tutorials.ts';
import { CompileError } from './engine/guard.ts';

const app = new Hono();

app.use('*', logger((msg) => { if (!msg.includes('/api/health')) console.log(msg); }));
app.use('/api/*', cors({ origin: env.WEB_ORIGIN, credentials: true }));

app.route('/api', meta);
app.route('/api/workflows', workflows);
app.route('/api/dashboards', dashboards);
app.route('/api/tutorials', tutorials);

/* A compile error is the user's workflow being wrong, not the server failing;
   it comes back as 400 with the step that caused it, which is what the canvas
   needs to put the marker in the right place. */
app.onError((err, c) => {
  if (err instanceof CompileError) {
    return c.json({ error: err.message, nodeKey: err.nodeKey }, 400);
  }
  console.error(err);
  return c.json({ error: err.message ?? 'something went wrong' }, 500);
});

app.notFound((c) => c.json({ error: `no route for ${c.req.method} ${new URL(c.req.url).pathname}` }, 404));

// Fail at boot rather than on the first request if the database is unreachable.
try {
  const [row] = await sql<{ n: number }[]>`select count(*)::int as n from builder.datasources`;
  console.log(`\n  Dashboard Builder API  ·  http://localhost:${env.PORT}`);
  console.log(`  ${row.n} datasources registered  ·  storage ${env.s3 ? 'configured' : 'not configured'}`);
  console.log(`  Web app expected at ${env.WEB_ORIGIN}\n`);

  // Open a few read connections now rather than on the first dashboard. The
  // pool is a dozen deep and each connection costs a TLS handshake across the
  // country; paid at boot it is invisible, paid on the first click it was the
  // difference between a dashboard drawing in nine seconds and two.
  void Promise.all([
    ...Array.from({ length: 8 }, () => reader`select 1`),
    ...Array.from({ length: 4 }, () => sql`select 1`),
    primeColumns().then((n) => console.log(`  columns primed for ${n} relations`)),
  ]).catch(() => {});
} catch (e: any) {
  console.error(`\n  Cannot reach the database: ${e.message}`);
  console.error('  Run  bun run db:reset  from dashboard-builder/ first.\n');
  process.exit(1);
}

export default { port: env.PORT, fetch: app.fetch, idleTimeout: 30 };
