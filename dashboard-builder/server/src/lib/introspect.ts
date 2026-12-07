/* Column introspection.

   The compiler will only emit an identifier it can find in this list, so this
   is where the allow-list actually comes from: PostgreSQL's own catalogue,
   read through information_schema, for a relation a datasource row names. A
   relation nobody registered is never introspected and so can never be
   referenced. */
import { sql } from './db.ts';
import { classify, type Column } from '../engine/guard.ts';

const cache = new Map<string, { at: number; columns: Column[] }>();
/* Ten minutes, and primed at boot.

   information_schema.columns is a catalogue view over several system tables,
   and on a pooled remote instance it measured ~500ms against a ~280ms round
   trip — so roughly half of it is real work, not distance. At a 30-second TTL
   every dashboard load paid that again, which was most of what a dashboard
   took to draw. The set of registered relations changes when someone adds a
   datasource, not minute to minute, and `forgetColumns()` exists for when it
   does. */
const TTL_MS = 600_000;

export async function columnsOf(schemaName: string, relationName: string): Promise<Column[]> {
  const cacheKey = `${schemaName}.${relationName}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.columns;

  const rows = await sql<{ column_name: string; data_type: string }[]>`
    select column_name, data_type
    from information_schema.columns
    where table_schema = ${schemaName} and table_name = ${relationName}
    order by ordinal_position`;

  if (!rows.length) throw new Error(`${cacheKey} has no columns, or does not exist`);

  const columns = rows.map((r) => ({
    name: r.column_name,
    type: classify(r.data_type),
    sqlType: r.data_type,
  }));
  cache.set(cacheKey, { at: Date.now(), columns });
  return columns;
}

export function forgetColumns() { cache.clear(); }

/** Read the catalogue once at boot for everything registered, so the first
    dashboard does not pay for it. */
export async function primeColumns(): Promise<number> {
  const rows = await sql<{ schema_name: string; relation_name: string }[]>`
    select schema_name, relation_name from builder.datasources`;
  const done = await Promise.all(rows.map(async (r) => {
    try { await columnsOf(r.schema_name, r.relation_name); return 1; } catch { return 0; }
  }));
  return done.reduce((a: number, b: number) => a + b, 0);
}
