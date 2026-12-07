/* Re-seed just the tutorials. The full reset rebuilds 240 loans and takes a
   minute; iterating on tour copy should not. */
import { sql } from '../lib/db.ts';
import { TUTORIALS } from './tutorials.ts';

await sql`truncate builder.tutorials restart identity`;
for (const t of TUTORIALS) {
  await sql`insert into builder.tutorials ${sql({
    key: t.key, title: t.title, subtitle: t.subtitle,
    est_seconds: t.est_seconds, steps: t.steps as never,
  }, 'key', 'title', 'subtitle', 'est_seconds', 'steps')}`;
}
console.log(`  ${TUTORIALS.length} tutorials · ${TUTORIALS.reduce((n, t) => n + t.steps.length, 0)} steps`);
await sql.end();
