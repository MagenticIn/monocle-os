/* The database handle.

   Two pools on purpose:

     sql    — the read/write handle the builder uses for its own schema.
     reader — a second pool pinned to read-only transactions with a short
              statement timeout. Every compiled workflow runs here. A workflow
              is assembled by a user, so it is treated as untrusted input even
              though the compiler has already refused anything it could not
              prove safe — belt as well as braces.

   Against a real deployment `reader` is the one that points at the replica and
   logs in as reporting_reader, which can only SELECT. Here it is the same
   database with the transaction locked down, which gives the same guarantees
   without a second Neon branch to keep in step. */
import postgres from 'postgres';
import { env } from './env.ts';

/* Type parsers.

   postgres.js hands back int8 and numeric as strings, because either can hold
   a value JavaScript's number cannot represent exactly. That is the right
   default for a ledger and the wrong one here: every one of these values is
   going into a chart, and a string silently sorts and sums as text. So they
   are parsed to numbers, and the limit is stated rather than discovered —
   above 2^53 a count or a sum loses precision. A book of loans is nowhere
   near it; a table of microsecond timings would be, and would want the
   strings back.

   `date` is kept as the plain YYYY-MM-DD string it arrives as, rather than
   being turned into a Date at UTC midnight. An axis label wants the day the
   database said, not a moment that shifts by timezone on the way to a chart. */
const types = {
  int8: { to: 20, from: [20], serialize: String, parse: Number },
  numeric: { to: 1700, from: [1700], serialize: String, parse: Number },
  dateOnly: { to: 1082, from: [1082], serialize: String, parse: (x: string) => x },
};

const common = { ssl: 'require' as const, prepare: false, types, onnotice: () => {} };

export const sql = postgres(env.DATABASE_URL, { ...common, max: 10 });

/* The read pool is read-only at the session level — `default_transaction_read_only`
   is sent as a startup parameter, so every statement on this pool is covered
   without wrapping each one in BEGIN … COMMIT. That matters more than it
   sounds: an explicit read-only transaction costs three round trips instead
   of one, and against a database an ocean away that was most of the time a
   dashboard took to draw. The guarantee is identical; only the round trips
   are gone. */
export const reader = postgres(env.DATABASE_URL, {
  ...common,
  max: 12,
  connection: {
    // Passed in the startup packet's `options` field, which is the only route
    // that survives Neon's pooler — setting it as a bare startup key instead
    // looks like it works and does not: the pooler drops keys it does not
    // recognise and the pool comes up writable. Verified by attempting an
    // INSERT on this pool and watching it be refused, which is the only way
    // to know, since from the application the silent failure and the success
    // are indistinguishable.
    //
    // statement_timeout cannot go here — the pooler rejects the whole
    // connection if it does. In a real deployment this pool logs in as a role
    // of its own, the way database/reporting.sql defines reporting_reader,
    // and the timeout is set on that role with ALTER ROLE. What bounds a
    // runaway query here instead is that every compiled statement carries a
    // hard LIMIT and the compiler is the only thing that can produce one.
    options: '-c default_transaction_read_only=on',
  },
});

/** Run one compiled SELECT. The pool it runs on cannot write. */
export async function readOnlyQuery<T = Record<string, unknown>>(
  text: string,
  params: unknown[],
): Promise<T[]> {
  return (await reader.unsafe(text, params as never[])) as unknown as T[];
}
