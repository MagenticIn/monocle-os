/* One pool. Unlike the reporting side, the studio is an editor — it writes.

   int8 and numeric are parsed to numbers because everything here is a count or
   an ordinal; `date` is left as the plain string the database returned. */
import postgres from 'postgres';
import { env } from './env.ts';

const types = {
  int8:     { to: 20,   from: [20],   serialize: String, parse: Number },
  numeric:  { to: 1700, from: [1700], serialize: String, parse: Number },
  dateOnly: { to: 1082, from: [1082], serialize: String, parse: (x: string) => x },
};

export const sql = postgres(env.DATABASE_URL, {
  ssl: 'require', prepare: false, types, max: 10, onnotice: () => {},
});

/** A database error the studio should show verbatim rather than translate.
    The trigger and the constraints are written for a person to read. */
export function dbMessage(e: any): string {
  return String(e?.message ?? e).replace(/^error:\s*/i, '');
}
