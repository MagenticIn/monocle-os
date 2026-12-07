/* ============================================================================
   Monocle OS · Studio — the stage machine editor

   M2 of 17-workflow-builder-plan.md: the first screen of the admin studio,
   over the tables 14-dynamic-workflow.html designs.

   The server is thin on purpose. Two things it deliberately does NOT do:

     · check whether a version may be edited — the database refuses writes to
       anything that is not a draft, by trigger, and this only translates the
       refusal;
     · check that a transition's two ends are in the same version — a
       composite foreign key makes that unstorable.

   Both are guarantees rather than habits, which is the point of putting them
   where they are.
   ============================================================================ */
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { env } from './lib/env.ts';
import { sql } from './lib/db.ts';
import { api } from './routes/api.ts';

const app = new Hono();
app.use('*', logger((m) => { if (!m.includes('/api/health')) console.log(m); }));
app.use('/api/*', cors({ origin: env.WEB_ORIGIN, credentials: true }));
app.route('/api', api);

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: err.message ?? 'Something went wrong.' }, 500);
});
app.notFound((c) => c.json({ error: `No route for ${c.req.method} ${new URL(c.req.url).pathname}` }, 404));

try {
  const [r] = await sql<{ n: number }[]>`select count(*)::int as n from studio.workflow_versions`;
  console.log(`\n  Studio API  ·  http://localhost:${env.PORT}`);
  console.log(`  ${r.n} workflow versions  ·  web app expected at ${env.WEB_ORIGIN}\n`);
  void Promise.all(Array.from({ length: 4 }, () => sql`select 1`)).catch(() => {});
} catch (e: any) {
  console.error(`\n  Cannot reach the database: ${e.message}`);
  console.error('  Run  bun run db:reset  from studio/ first.\n');
  process.exit(1);
}

export default { port: env.PORT, fetch: app.fetch, idleTimeout: 30 };
