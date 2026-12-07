/* Read the design document; write the catalogue and the seed.
   `14-dynamic-workflow.html` is not prose — line ~1340 holds all 101 tables as
   one JSON array, and lines ~288–890 hold Spreo's process as JS constants. This
   extracts both, so the console can never drift from the design. If extraction
   fails, the build fails; it does not fall back to a stale copy. */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseConstraint } from '../src/db/parse.ts';
import { columnsOf as predicateColumns } from '../src/db/predicates.ts';
import type {
  Area, AreaKey, Audit, Catalogue, Column, Constraint, ConstraintKind, Coverage, Relation, Table,
} from '../src/db/types.ts';

/* fileURLToPath, not URL.pathname — this repo's path contains a space. */
const HERE = dirname(fileURLToPath(import.meta.url));
const DESIGN = resolve(HERE, '../../14-dynamic-workflow.html');
const OUT_CATALOGUE = resolve(HERE, '../src/db/catalogue.gen.ts');
const OUT_DESIGN = resolve(HERE, '../src/seed/design.gen.ts');
const PHASE1 = resolve(HERE, '../../database/schema.sql');

const src = readFileSync(DESIGN, 'utf8');

/* The 59 Phase 1 tables. The design's foreign keys point at several of them —
   users, loans, loan_parties — and a POC with no Phase 1 database has to say so
   rather than quietly not enforcing those keys. */
const phase1Sql = readFileSync(PHASE1, 'utf8');
const phase1Tables = new Set(
  [...phase1Sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?"?([a-z_0-9]+)"?/gi)].map(m => m[1]),
);

/* The design lists only what each extension table ADDS. Twenty-one of the 101
   extend a Phase 1 table, and the columns they inherit are as real as the ones
   they add — `needs_rules.requirement_type_id` is the whole link between a rule
   and the item it asks for, and it is not in the design's list because the
   design is describing a diff.

   So the Phase 1 definition is parsed and merged in. Without it the catalogue
   is a diff pretending to be a schema, and a seed that writes an inherited
   column is refused for naming a column that exists. */
function phase1Columns(table: string): { name: string; type: string; ref: string }[] {
  const re = new RegExp(`create\\s+table\\s+(?:if\\s+not\\s+exists\\s+)?"?${table}"?\\s*\\(([\\s\\S]*?)\\n\\);`, 'i');
  const m = re.exec(phase1Sql);
  if (!m) return [];
  const out: { name: string; type: string; ref: string }[] = [];
  let depth = 0; let line = '';
  for (const ch of m[1]) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(...parseColumn(line)); line = ''; continue; }
    line += ch;
  }
  out.push(...parseColumn(line));
  return out;
}

function parseColumn(line: string): { name: string; type: string; ref: string }[] {
  const t = line.trim().replace(/\s+/g, ' ');
  if (!t || /^(primary|unique|check|foreign|constraint|exclude)\b/i.test(t)) return [];
  const m = /^"?([a-z_][a-z_0-9]*)"?\s+([a-z_0-9 ()\[\],]+?)(\s+(?:not null|default|primary|unique|check|references|generated)\b[\s\S]*)?$/i.exec(t);
  if (!m) return [];
  const ref = /references\s+"?([a-z_0-9]+)"?/i.exec(t)?.[1]
    ?? (/_id$/.test(m[1]) ? '' : '');
  return [{ name: m[1], type: m[2].trim(), ref }];
}

/* ── 1 · The table catalogue ───────────────────────────────────────────────── */

interface RawTable {
  name: string; kind: string; purpose: string; existing?: string; seed_example?: string;
  columns: { name: string; type: string; key: string; ref: string; note: string }[];
  constraints: string[];
}
interface RawArea { key: string; title: string; blurb: string; tables: RawTable[] }

function extractTables(): RawArea[] {
  const m = /^const TABLES = (\[[\s\S]*?\]);\s*$/m.exec(src);
  if (!m) throw new Error('could not find `const TABLES = [...];` in the design document');
  return JSON.parse(m[1]) as RawArea[];
}

const raw = extractTables();

const taken = new Set<string>();      // constraint names, unique per database as in PG
let derivedFks = 0;
let inheritedCount = 0;
const inheritanceMissing: string[] = [];

/** The same collision rule PostgreSQL uses: append 1, 2, 3. */
function uniqueConstraintName(base: string, seen: Set<string>): string {
  if (!seen.has(base)) { seen.add(base); return base; }
  for (let n = 1; ; n++) {
    const cand = `${base}${n}`;
    if (!seen.has(cand)) { seen.add(cand); return cand; }
  }
}
const tables: Table[] = [];
const areas: Area[] = [];
const declaredOnly: Coverage['declaredOnly'] = [];
const byKind = {} as Record<ConstraintKind, { total: number; enforced: number }>;
for (const k of ['primary_key', 'unique', 'foreign_key', 'check', 'trigger', 'note'] as ConstraintKind[]) {
  byKind[k] = { total: 0, enforced: 0 };
}

for (const area of raw) {
  areas.push({ key: area.key as AreaKey, title: area.title, blurb: area.blurb, tables: area.tables.map(t => t.name) });
  for (const t of area.tables) {
    const constraints: Constraint[] = [];
    let relation: Relation = 'table';
    for (const sql of t.constraints) {
      const p = parseConstraint(t.name, sql, taken);
      if (p.relation) relation = p.relation;
      constraints.push(p.constraint);
      byKind[p.constraint.kind].total++;
      if (p.constraint.enforced) byKind[p.constraint.kind].enforced++;
      else declaredOnly.push({ table: t.name, name: p.constraint.name, sql, reason: p.constraint.reason ?? '' });
    }

    const columns0: Column[] = t.columns.map(c => ({
      name: c.name, type: c.type,
      key: (c.key === 'pk' || c.key === 'unique' || c.key === 'fk' ? c.key : ''),
      ref: c.ref, note: c.note,
    }));
    /* Inherited first, then the design's own — so a column the design
       redescribes keeps the design's note. */
    const own = new Set(columns0.map(c => c.name));
    const inherited: Column[] = t.existing
      ? phase1Columns(t.existing).filter(c => !own.has(c.name)).map(c => ({
        name: c.name, type: c.type,
        key: c.name === 'id' ? 'pk' as const : c.ref ? 'fk' as const : '' as const,
        ref: c.ref, note: `Inherited from the Phase 1 table ${t.existing}`,
        inherited: true,
      }))
      : [];
    if (t.existing && !inherited.length && !phase1Tables.has(t.existing)) {
      inheritanceMissing.push(t.name);
    }
    inheritedCount += inherited.length;
    const columns = [...columns0, ...inherited];
    const known = new Set(columns.map(c => c.name));

    /* 21 of the 101 tables extend a Phase 1 table, and the design lists only the
       columns it ADDS. A constraint over a column that is therefore not in the
       list cannot be evaluated here — saying so is the whole job of the coverage
       report, and quietly refusing rows over a column we do not have would be
       worse than not enforcing it. */
    for (const c of constraints) {
      if (!c.enforced) continue;
      const cols = c.kind === 'check'
        ? (c.predicate ? predicateColumns(c.predicate) : [])
        : c.kind === 'primary_key' || c.kind === 'unique' ? c.columns
        : c.kind === 'foreign_key' ? c.columns : [];
      const missing = cols.filter(x => !known.has(x));
      if (!missing.length) continue;
      c.enforced = false;
      c.reason = t.existing
        ? `over ${missing.join(', ')}, which ${t.name} inherits from the Phase 1 table ${t.existing} — the design lists only the columns it adds`
        : `over ${missing.join(', ')}, which is not in this table's column list`;
      byKind[c.kind].enforced--;
      declaredOnly.push({ table: t.name, name: c.name, sql: c.sql, reason: c.reason });
    }

    /* Index what the screens filter by: every declared foreign key, plus the
       version column on every config table, which every screen scopes to. */
    const indexes = [...new Set(columns.filter(c => c.key === 'fk').map(c => c.name))];
    if (columns.some(c => c.name === 'workflow_version_id') && !indexes.includes('workflow_version_id')) {
      indexes.unshift('workflow_version_id');
    }

    const triggers = [...new Set(
      constraints.filter((c): c is Constraint & { trigger: string } => c.kind === 'trigger')
        .map(c => c.trigger),
    )];
    /* Every config table is sealed once its version publishes. The design states
       it once, in Part 2 of the plan, rather than on all 72 tables. */
    if (t.kind === 'config' && columns.some(c => c.name === 'workflow_version_id')) {
      triggers.unshift('draft_only_write');
    }

    /* ── Foreign keys the design states as column metadata ─────────────────
       Only 29 of the 449 constraint strings are FOREIGN KEY. The other 384
       references live on the columns, as `key: 'fk'` with the table in `ref`.
       They are the design's referential intent just as much, so they become
       real keys here — named the way PostgreSQL would name them — rather than
       being enforced only where somebody happened to write the SQL out. */
    const coveredByDeclaredFk = new Set(
      constraints.filter(c => c.kind === 'foreign_key').flatMap(c => c.columns),
    );
    for (const col of columns) {
      if (col.key !== 'fk' || coveredByDeclaredFk.has(col.name)) continue;
      const target = (col.ref || '').replace(/^[a-z_]+\./, '').trim();
      const name = uniqueConstraintName(`${t.name}_${col.name}_fkey`, taken);
      const c: Constraint = {
        kind: 'foreign_key', name,
        sql: `FOREIGN KEY (${col.name}) REFERENCES ${target || '?'} (id)  [derived from the column]`,
        note: col.note, enforced: Boolean(target),
        reason: target ? undefined : 'the design marks this column as a foreign key but does not say what it references',
        columns: [col.name], refTable: target, refColumns: ['id'], composite: false,
      };
      constraints.push(c);
      byKind.foreign_key.total++;
      if (c.enforced) byKind.foreign_key.enforced++;
      else declaredOnly.push({ table: t.name, name, sql: c.sql, reason: c.reason ?? '' });
      derivedFks++;
    }

    const declaredPk = constraints.find(c => c.kind === 'primary_key');
    const markedPk = columns.filter(c => c.key === 'pk').map(c => c.name);
    const firstUnique = constraints.find(c => c.kind === 'unique' && c.enforced);
    let pkColumns: string[]; let pkSource: Table['pkSource'];
    if (declaredPk && declaredPk.columns.every(c => columns.some(x => x.name === c))) {
      pkColumns = declaredPk.columns; pkSource = 'primary_key';
    } else if (markedPk.length) {
      pkColumns = markedPk; pkSource = 'marked';
    } else if (firstUnique && firstUnique.kind === 'unique') {
      pkColumns = firstUnique.columns; pkSource = 'unique';
    } else {
      pkColumns = []; pkSource = 'synthetic';
    }

    tables.push({
      name: t.name, area: area.key as AreaKey, kind: t.kind as Table['kind'], relation,
      purpose: t.purpose, columns, constraints, pkColumns, pkSource,
      seedExample: t.seed_example ?? '', existing: t.existing ?? '',
      indexes, triggers: [...new Set(triggers)],
    });
  }
}

/* ── The referential-integrity audit ───────────────────────────────────────── */

const configTables = new Set(tables.map(t => t.name));
const phase1Refs = new Set<string>();
const unresolvedRefs: Audit['unresolvedRefs'] = [];

for (const t of tables) {
  for (const c of t.constraints) {
    if (c.kind !== 'foreign_key') continue;
    const target = c.refTable.replace(/^[a-z_]+\./, '');
    /* A key the design marks without naming a target is a different finding —
       it is counted in refsNotStated, not as a reference that fails to resolve. */
    if (!target) continue;
    if (configTables.has(target)) continue;
    if (phase1Tables.has(target)) { phase1Refs.add(target); continue; }
    unresolvedRefs.push({ table: t.name, constraint: c.name, refTable: target });
    c.enforced = false;
    c.reason = `references ${target}, which is neither one of the 101 tables nor one of the 59 in database/schema.sql`;
    declaredOnly.push({ table: t.name, name: c.name, sql: c.sql, reason: c.reason });
    byKind.foreign_key.enforced--;
  }
}

/* The same audit over all 1,435 columns — 384 of them are marked fk, and the
   column's own `ref` is where most of the design's referential intent lives. */
const unresolvedColumnRefs: Audit['unresolvedColumnRefs'] = [];
const refsNotStated: string[] = [];
for (const t of tables) {
  for (const c of t.columns) {
    if (c.key !== 'fk') continue;
    const target = (c.ref || '').replace(/^[a-z_]+\./, '').trim();
    if (!target) { refsNotStated.push(`${t.name}.${c.name}`); continue; }
    if (configTables.has(target)) continue;
    if (phase1Tables.has(target)) { phase1Refs.add(target); continue; }
    unresolvedColumnRefs.push({ where: `${t.name}.${c.name}`, refTable: target });
  }
}

const abbreviated = declaredOnly
  .filter(d => d.reason.includes('abbreviates'))
  .map(d => ({ table: d.table, name: d.name, sql: d.sql }));

/* Stub only what is actually pointed at, with the columns the keys need. */
const external = [...phase1Refs].sort().map(name => ({ name, columns: ['id'] }));

const audit: Audit = {
  phase1Refs: [...phase1Refs].sort(),
  unresolvedRefs,
  unresolvedColumnRefs,
  refsNotStated,
  columnsAudited: tables.reduce((n, t) => n + t.columns.length, 0),
  nullabilityDeclared: false,
  abbreviated,
  inheritedColumns: inheritedCount,
  inheritanceMissing,
};

const totalConstraints = tables.reduce((n, t) => n + t.constraints.length, 0);
const totalColumns = tables.reduce((n, t) => n + t.columns.length, 0);
const enforced = totalConstraints - declaredOnly.length;

const coverage: Coverage = { constraints: totalConstraints, byKind, enforced, declaredOnly };
const catalogue: Catalogue = {
  areas, tables, external, audit, coverage,
  stats: { areas: areas.length, tables: tables.length, columns: totalColumns, constraints: totalConstraints },
  generatedFrom: '14-dynamic-workflow.html',
};

const banner = (what: string) => `/* GENERATED — do not edit.
   ${what}
   Source: 14-dynamic-workflow.html · regenerate with \`bun run extract\`. */\n\n`;

mkdirSync(dirname(OUT_CATALOGUE), { recursive: true });
writeFileSync(
  OUT_CATALOGUE,
  banner('The 101 tables, their columns, and their constraints parsed into a form the kernel enforces.') +
  `import type { Catalogue } from './types.ts';\n\n` +
  `export const catalogue: Catalogue = ${JSON.stringify(catalogue, null, 1)};\n`,
);

/* ── 2 · Spreo's process, transplanted verbatim ─────────────────────────────── */

/* These constants hold arrow functions (a Needs List rule is a predicate), so
   they cannot be serialised as JSON. The source is copied across instead and
   stays executable — which also means a change in the design document shows up
   as a diff here rather than as silence. */

const WANTED_ARRAYS = [
  'STAGES', 'ROLES', 'TABS', 'GROUPS', 'FIELDS_RAW', 'WORKFLOWS',
  'GRANTS', 'ACTIONS', 'DIMS', 'ADDONS', 'NEEDS_RULES', 'TRANSITIONS',
];
const WANTED_OBJECTS = ['GATES', 'SCENARIO'];

function block(name: string, open: '[' | '{'): string {
  const close = open === '[' ? ']' : '}';
  const re = new RegExp(`^const ${name} = \\${open}[\\s\\S]*?^\\${close};`, 'm');
  const m = re.exec(src);
  if (!m) throw new Error(`could not find \`const ${name} = ${open}…\` in the design document`);
  return m[0];
}

const parts = [
  ...WANTED_ARRAYS.map(n => block(n, '[')),
  ...WANTED_OBJECTS.map(n => block(n, '{')),
].map(s => 'export ' + s);

writeFileSync(
  OUT_DESIGN,
  `// @ts-nocheck — a verbatim transplant of the design document's own constants.\n` +
  banner("Spreo's process as the design states it. Copied, not retyped; see src/seed/design.ts for the typed view.") +
  parts.join('\n\n') + '\n',
);

/* ── 3 · The report ────────────────────────────────────────────────────────── */

const counts = Object.entries(byKind)
  .filter(([, v]) => v.total)
  .map(([k, v]) => `${k} ${v.enforced}/${v.total}`)
  .join(' · ');

console.log(`
  catalogue.gen.ts   ${catalogue.stats.areas} areas · ${catalogue.stats.tables} tables · ${catalogue.stats.columns} columns
  constraints        ${enforced} of ${totalConstraints} enforced, ${declaredOnly.length} declared-only
                     ${totalConstraints - derivedFks} written as SQL in the design · ${derivedFks} derived from fk-marked columns
                     ${counts}
  relations          ${tables.filter(t => t.relation === 'table').length} tables · ${tables.filter(t => t.relation === 'view').length} views · ${tables.filter(t => t.relation === 'materialized_view').length} materialized
  design.gen.ts      ${WANTED_ARRAYS.length + WANTED_OBJECTS.length} constants transplanted

  audit · phase 1    ${audit.phase1Refs.length} tables pointed at and stubbed: ${audit.phase1Refs.join(', ')}
  audit · unresolved ${unresolvedRefs.length} foreign keys point at a table no design produced${unresolvedRefs.length ? ':' : ''}
${unresolvedRefs.map(r => `                     ${r.table} → ${r.refTable}`).join('\n')}
  audit · columns    ${audit.columnsAudited} audited · ${unresolvedColumnRefs.length} fk columns point at an unknown table · ${refsNotStated.length} state no target
${[...new Set(unresolvedColumnRefs.map(r => r.refTable))].sort().map(r => `                     → ${r}  (${unresolvedColumnRefs.filter(x => x.refTable === r).length})`).join('\n')}
  inherited          ${inheritedCount} columns merged in from database/schema.sql for ${tables.filter(t => t.existing).length} extension tables${inheritanceMissing.length ? ` · ${inheritanceMissing.length} not found` : ''}
  keys               ${(['primary_key', 'marked', 'unique', 'synthetic'] as const).map(k => `${k} ${tables.filter(t => t.pkSource === k).length}`).join(' · ')}
  audit · abbreviated ${abbreviated.length} CHECKs the design cuts off with an ellipsis
  audit · nullability not declared anywhere in the design's column list
`);
