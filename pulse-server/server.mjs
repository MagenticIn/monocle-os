/* ===========================================================================
   Monocle OS · Pulse server

   Serves reporting.pulse to 16-pulse.html. It builds a real PostgreSQL from
   database/schema.sql, database/reporting.sql and the correctness migration,
   seeds 24 invented loans into the real tables, and then answers with whatever
   the view actually returns — no shaping, no fixture.

   PGlite is Postgres compiled to WebAssembly: same planner, same semantics, no
   server to install. Point DATABASE_URL at a real instance and the only thing
   that changes is the driver.

   Run:  npm start        →  http://localhost:8080
   =========================================================================== */
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const REPO = join(HERE, '..');
const PORT = Number(process.env.PORT || 8080);
const read = (p) => readFileSync(join(REPO, p), 'utf8');

/** Run a SQL file and fail with something a person can act on. */
async function apply(label, sql) {
  try { await db.exec(sql); console.log(`  ok    ${label}`); }
  catch (e) {
    console.error(`\n  FAIL  ${label}`);
    for (const k of ['message','detail','hint','table','column','constraint','where'])
      if (e[k]) console.error(`        ${k}: ${String(e[k]).split('\n')[0].slice(0, 300)}`);
    process.exit(1);
  }
}

/* ── the row scope, per role ───────────────────────────────────────────────
   05-roles.md, "Loans list". This is a filter on the query, never a check
   after the fact — a loan outside the scope is not fetched and then hidden,
   it is never fetched.                                                       */
const SCOPES = {
  credit:              { sql: 'true',                                      label: 'all loans' },
  admin:               { sql: 'true',                                      label: 'all loans' },
  management:          { sql: 'true',                                      label: 'all loans' },
  loan_officer:        { sql: 'p.lo_last_name = $1',                       label: 'own loans',      param: 'Ayala' },
  client_management:   { sql: 'p.client_manager = $1',                     label: 'own loans',      param: 'S. Brandt' },
  internal_underwrite: { sql: "p.stage in ('Internal Review','Investor Review')", label: 'queue only' },
  closing:             { sql: "p.stage = 'Approved / Closing'",            label: 'approved only' },
};

console.log('Building the database…');
const db = await PGlite.create({ extensions: { citext } });

// pgvector is a Phase 2 concern (the embeddings table, empty in Phase 1) and is
// not bundled with PGlite; stub it so the other 58 tables load unchanged.
await apply('schema.sql', read('database/schema.sql')
  .replace(/CREATE EXTENSION IF NOT EXISTS vector;?/gi, '-- vector: Phase 2, stubbed for this harness')
  .replace(/\bvector\((\d+)\)/gi, 'text'));
await apply('reporting.sql',      read('database/reporting.sql'));
await apply('001-correctness-fixes.sql', read('database/migrations/001-correctness-fixes.sql'));
await apply('seed.sql',           read('pulse-server/seed.sql'));
await apply('seed-loans.sql',     read('pulse-server/seed-loans.sql'));

const one = async (q) => (await db.query(q)).rows[0];
const stat = await one(`select
  (select count(*)::int from loans)                     as loans,
  (select count(*)::int from reporting.pulse)           as pulse,
  (select count(*)::int from reporting.outstanding_items) as outstanding`);
console.log(`  loans ${stat.loans} · reporting.pulse ${stat.pulse} rows · outstanding_items ${stat.outstanding} rows`);

/* ── the query ─────────────────────────────────────────────────────────────
   Everything comes from the view. The role decides the WHERE clause; the
   stage, capital source and search are ordinary filters on top.              */
async function pulse({ role = 'credit', stage, capital_source, q, sort, dir }) {
  const scope = SCOPES[role] || SCOPES.credit;
  const where = [scope.sql];
  const params = scope.param ? [scope.param] : [];
  const add = (v) => { params.push(v); return '$' + params.length; };

  if (stage && stage !== 'all')                   where.push(`p.stage = ${add(stage)}`);
  if (capital_source && capital_source !== 'all') where.push(`p.capital_source = ${add(capital_source)}`);
  if (q) {
    const t = add('%' + q + '%');
    where.push(`(p.loan_number ilike ${t} or p.property_street ilike ${t} or p.property_city ilike ${t}
                 or p.status ilike ${t} or coalesce(p.lo_last_name,'') ilike ${t} or coalesce(p.client_manager,'') ilike ${t})`);
  }

  const SORTABLE = new Set(['loan_number','status','stage','days_in_current_status','total_loan_amount',
    'upb','note_rate','property_street','property_city','capital_source','lo_last_name','client_manager',
    'transaction_type','loan_type','property_type','loi_funding_date','appraisal_status','budget_status']);
  const col = SORTABLE.has(sort) ? sort : 'days_in_current_status';
  const ord = dir === 'asc' ? 'asc' : 'desc';

  const sql = `select p.*, st.ordinal as stage_ord
               from reporting.pulse p
               join stages st on st.name = p.stage
               where ${where.join(' and ')}
               order by ${col} ${ord} nulls last, p.loan_number`;
  const rows = (await db.query(sql, params)).rows;
  return { rows, scope: { role, sql: scope.sql, label: scope.label, params }, query: sql };
}

/* ── http ──────────────────────────────────────────────────────────────── */
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css',
               '.json':'application/json', '.svg':'image/svg+xml' };

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const send = (code, body, type='application/json') => {
    res.writeHead(code, { 'content-type': type, 'access-control-allow-origin': '*' });
    // a Buffer or string is already the body; anything else is JSON
    res.end(Buffer.isBuffer(body) || typeof body === 'string' ? body : JSON.stringify(body));
  };
  try {
    if (url.pathname === '/api/pulse') {
      const p = Object.fromEntries(url.searchParams);
      const t0 = Date.now();
      const out = await pulse(p);
      return send(200, { ...out, ms: Date.now() - t0, generated_at: new Date().toISOString() });
    }
    if (url.pathname === '/api/meta') {
      return send(200, {
        stages:  (await db.query('select key, name, ordinal from stages order by ordinal')).rows,
        sources: (await db.query('select code from capital_partners where active order by code')).rows.map(r => r.code),
        roles:   Object.entries(SCOPES).map(([k, v]) => ({ key: k, label: v.label, sql: v.sql })),
        counts:  stat,
      });
    }
    // static: the dashboard itself
    const file = url.pathname === '/' ? '/16-pulse.html' : url.pathname;
    if (!/^\/[\w./-]+$/.test(file) || file.includes('..')) return send(400, { error: 'bad path' });
    return send(200, readFileSync(join(REPO, file)), MIME[extname(file)] || 'text/plain');
  } catch (e) {
    if (e.code === 'ENOENT') return send(404, { error: 'not found' });
    console.error(e);
    return send(500, { error: e.message });
  }
}).listen(PORT, () => {
  console.log(`\n  Pulse   http://localhost:${PORT}`);
  console.log(`  API     http://localhost:${PORT}/api/pulse?role=credit\n`);
});
