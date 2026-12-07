import { Hono } from 'hono';
import { sql } from '../lib/db.ts';

export const tutorials = new Hono();

tutorials.get('/', async (c) => {
  const rows = await sql<any[]>`
    select key, title, subtitle, est_seconds, jsonb_array_length(steps) as step_count
    from builder.tutorials order by id`;
  return c.json({ tutorials: rows });
});

tutorials.get('/:key', async (c) => {
  const [t] = await sql<any[]>`select key, title, subtitle, est_seconds, steps
                               from builder.tutorials where key = ${c.req.param('key')}`;
  return t ? c.json(t) : c.json({ error: 'no such tutorial' }, 404);
});

/* Put the tour's own artefacts back to nothing, so it can be replayed. Only
   ever touches keys prefixed `tour-`; a dashboard you built by hand is not
   something a tutorial gets to delete. */
tutorials.post('/reset', async (c) => {
  const [{ widgets }] = await sql<any[]>`
    with gone as (
      delete from builder.widgets w
      using builder.dashboards d
      where w.dashboard_id = d.id and (d.key like 'tour-%' or w.workflow_key like 'tour-%')
      returning 1
    ) select count(*)::int as widgets from gone`;
  const dashboards = await sql<any[]>`delete from builder.dashboards where key like 'tour-%' returning key`;
  const workflows = await sql<any[]>`delete from builder.workflows where key like 'tour-%' returning key`;
  await sql`insert into builder.events ${sql({
    kind: 'tutorial.reset', subject: 'tour-*',
    payload: { widgets, dashboards: dashboards.length, workflows: workflows.length } as never,
  }, 'kind', 'subject', 'payload')}`;
  return c.json({ ok: true, removed: { widgets, dashboards: dashboards.map(d => d.key), workflows: workflows.map(w => w.key) } });
});
