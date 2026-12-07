/* The shape of the catalogue and of everything the kernel refuses.
   Nothing here is hand-authored data — `catalogue.gen.ts` fills it from
   ../../14-dynamic-workflow.html at build time. */

export type AreaKey =
  | 'workflow' | 'forms' | 'rbac' | 'rules' | 'needs'
  | 'documents' | 'comms' | 'publish' | 'instance';

export type TableKind = 'config' | 'runtime' | 'audit';

/* Three of the 101 "tables" are views in the design — two plain, one
   materialized. They hold no rows of their own and nothing may write to them. */
export type Relation = 'table' | 'view' | 'materialized_view';

export interface Column {
  name: string;
  type: string;
  /** 'pk' | 'unique' | 'fk' | '' — the design's own marking. */
  key: 'pk' | 'unique' | 'fk' | '';
  /** For fk columns: the table referenced. Empty when the design left it open. */
  ref: string;
  note: string;
  /** True when the column comes from the Phase 1 table this one extends,
      rather than from the design's own list of what it adds. */
  inherited?: boolean;
}

/* ── Constraints ───────────────────────────────────────────────────────────
   Every constraint carries the SQL it came from, the name PostgreSQL would
   give it, and whether this kernel can actually enforce it. `enforced: false`
   is not a failure — it is the honest half of the coverage report, and the
   Schema browser shows it in orange.                                        */

export type ConstraintKind =
  | 'primary_key' | 'unique' | 'foreign_key' | 'check' | 'trigger' | 'note';

export interface ConstraintBase {
  kind: ConstraintKind;
  /** The name PostgreSQL would use, e.g. statuses_workflow_version_id_key_key. */
  name: string;
  /** The verbatim string from the design document, notes and all. */
  sql: string;
  /** The design's own explanation, when it appended one after an em dash. */
  note: string;
  enforced: boolean;
  /** Why not, when enforced is false. Shown in the coverage report. */
  reason?: string;
}

export interface PrimaryKey extends ConstraintBase { kind: 'primary_key'; columns: string[] }
export interface Unique extends ConstraintBase {
  kind: 'unique'; columns: string[]; deferrable: boolean;
  /** PostgreSQL 15's NULLS NOT DISTINCT — how the design lets a NULL
      workflow_id mean "global" and still collide with another global row.
      A COALESCE(col, sentinel) in a unique index means the same thing. */
  nullsNotDistinct: boolean;
  /** UNIQUE (…) WHERE … — a partial index. */
  where?: Predicate;
}
export interface ForeignKey extends ConstraintBase {
  kind: 'foreign_key'; columns: string[]; refTable: string; refColumns: string[];
  /** True when the version column rides along — the seal in Property 1. */
  composite: boolean;
}
export interface Check extends ConstraintBase { kind: 'check'; predicate?: Predicate }
export interface TriggerRef extends ConstraintBase { kind: 'trigger'; trigger: string }
export interface Note extends ConstraintBase { kind: 'note' }

export type Constraint = PrimaryKey | Unique | ForeignKey | Check | TriggerRef | Note;

/* ── The CHECK predicate subset ────────────────────────────────────────────
   Every shape that actually occurs in the design's 255 CHECKs, and nothing
   else. A predicate this cannot express is loaded as declared-only.         */

export type Predicate =
  | { op: 'and' | 'or'; terms: Predicate[] }
  | { op: 'not'; term: Predicate }
  | { op: 'is_null' | 'is_not_null'; col: string }
  | { op: 'in'; col: string; values: Literal[]; negated: boolean }
  | { op: 'regex'; col: string; pattern: string; negated: boolean }
  | { op: 'compare'; left: Expr; cmp: Cmp; right: Expr }
  /** (a IS NOT NULL) = (b = 'x') — boolean equality, and <> for XOR. */
  | { op: 'iff'; left: Predicate; right: Predicate; negated: boolean }
  /** 'write' = ANY (evaluate_on) */
  | { op: 'any'; value: Literal; col: string }
  /** default_days_of_week <@ ARRAY[0,1,2,3,4,5,6] */
  | { op: 'contained_by'; col: string; values: Literal[] }
  | { op: 'bool_col'; col: string; negated: boolean };

export type Cmp = '=' | '<>' | '>' | '>=' | '<' | '<=';
export type Literal = string | number | boolean | null;

export type Expr =
  | { e: 'col'; col: string }
  | { e: 'lit'; value: Literal }
  | { e: 'interval'; ms: number }
  /** num_nonnulls · length · array_length · cardinality · coalesce · btrim · lower · now */
  | { e: 'call'; fn: string; args: Expr[] }
  | { e: 'minus'; left: Expr; right: Expr };

/* ── Tables ───────────────────────────────────────────────────────────────── */

export interface Table {
  name: string;
  area: AreaKey;
  kind: TableKind;
  relation: Relation;
  purpose: string;
  columns: Column[];
  constraints: Constraint[];
  seedExample: string;
  /** The Phase 1 table this one extends, when it extends one. */
  existing: string;
  /** How a row is addressed. Preferring the declared PRIMARY KEY, then the
      columns the design marks `pk`, then the first UNIQUE. */
  pkColumns: string[];
  pkSource: 'primary_key' | 'marked' | 'unique' | 'synthetic';
  /** Indexed columns — the FK columns the screens filter by. */
  indexes: string[];
  /** Triggers from the registry that apply to this table. */
  triggers: string[];
}

export interface Area { key: AreaKey; title: string; blurb: string; tables: string[] }

export interface Coverage {
  constraints: number;
  byKind: Record<ConstraintKind, { total: number; enforced: number }>;
  enforced: number;
  declaredOnly: { table: string; name: string; sql: string; reason: string }[];
}

/* Part 4 of the build plan schedules "foreign keys pointing at tables no design
   actually produced" as a one-time audit of all 1,435 columns. Extraction does
   it for free, so it is here rather than owed. */
export interface Audit {
  /** Phase 1 tables (database/schema.sql) the design's FKs point at. Stubbed. */
  phase1Refs: string[];
  /** FK targets in neither the 101 nor the 59. Unenforceable, and a finding. */
  unresolvedRefs: { table: string; constraint: string; refTable: string }[];
  /** Every fk-marked column, audited the same way. `where` is table.column. */
  unresolvedColumnRefs: { where: string; refTable: string }[];
  /** fk-marked columns the design left without a target at all. */
  refsNotStated: string[];
  columnsAudited: number;
  /** The design's column list has no nullability column, so NOT NULL is unknown. */
  nullabilityDeclared: boolean;
  /** CHECKs the design abbreviates with an ellipsis rather than writing out. */
  abbreviated: { table: string; name: string; sql: string }[];
  /** Columns merged in from database/schema.sql for the extension tables. */
  inheritedColumns: number;
  /** Extension tables whose Phase 1 definition could not be found. */
  inheritanceMissing: string[];
}

export interface Catalogue {
  areas: Area[];
  tables: Table[];
  /** Phase 1 tables stubbed so the design's foreign keys resolve. */
  external: { name: string; columns: string[] }[];
  audit: Audit;
  coverage: Coverage;
  /** Totals the design asserts about itself, recomputed here. */
  stats: { areas: number; tables: number; columns: number; constraints: number };
  generatedFrom: string;
}

/* ── Refusals ─────────────────────────────────────────────────────────────── */

export interface Refusal {
  table: string;
  /** The constraint name, exactly as PostgreSQL would report it. */
  constraint: string;
  kind: ConstraintKind;
  /** One sentence an administrator can act on. */
  sentence: string;
  /** The DDL line that does this in production. */
  ddl: string;
  rowId?: string;
  column?: string;
}

export type Row = Record<string, unknown> & { id: string };
export type Result<T> = { ok: true; value: T } | { ok: false; refusals: Refusal[] };
