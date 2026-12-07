/* The trigger registry.
   A trigger is code, chosen from this list by name — never a script an
   administrator writes. The design states 19 of them; 16 are in here, and the
   other three are cross-table rules it describes in English, which the Schema
   browser shows as declared and unenforced rather than pretending. */

import type { Refusal, Row, Table } from './types.ts';

export interface TriggerCtx {
  table: Table;
  op: 'insert' | 'update' | 'delete';
  before?: Row;
  after?: Row;
  /** Columns an update actually changes. Empty for insert and delete. */
  changed: string[];
  /** Reads see the transaction's own uncommitted writes, as in PostgreSQL. */
  get(table: string, key: string): Row | undefined;
  rows(table: string, filter?: Record<string, unknown>): Row[];
  keyOf(table: string, row: Row): string;
  actor: string;
}

export type Trigger = (c: TriggerCtx) => Refusal[] | Refusal | null;

const refuse = (c: TriggerCtx, name: string, sentence: string, ddl: string): Refusal => ({
  table: c.table.name,
  constraint: `${c.table.name}_${name}`,
  kind: 'trigger',
  sentence,
  ddl,
  rowId: c.after ? c.keyOf(c.table.name, c.after) : c.before ? c.keyOf(c.table.name, c.before) : undefined,
});

/* ── Property 1 and Property 3 · a published version is sealed ─────────────── */

/** The guarantee `studio/` demonstrates in PostgreSQL, done here. */
const draft_only_write: Trigger = c => {
  const row = c.after ?? c.before;
  const versionId = row?.workflow_version_id;
  if (typeof versionId !== 'string') return null;
  const v = c.get('workflow_versions', versionId);
  if (!v) return null;                          // the FK check will have this
  if (v.status === 'draft') return null;
  return refuse(
    c, 'draft_only',
    `This version is ${String(v.status)}, not a draft. Published configuration is sealed — clone it to a new draft to make changes.`,
    `CREATE TRIGGER ${c.table.name}_draft_only BEFORE INSERT OR UPDATE OR DELETE ON ${c.table.name}\n  FOR EACH ROW EXECUTE FUNCTION refuse_unless_draft();`,
  );
};

/** A version row itself: its lifecycle moves forward, its content freezes. */
const version_lifecycle: Trigger = c => {
  if (c.op !== 'update' || !c.before || !c.after) return null;
  const order = ['draft', 'validating', 'published', 'retired'];
  const from = order.indexOf(String(c.before.status));
  const to = order.indexOf(String(c.after.status));
  const out: Refusal[] = [];
  if (to < from) {
    out.push(refuse(
      c, 'version_status_forward',
      `A version moves draft → validating → published → retired. It cannot go back from ${String(c.before.status)} to ${String(c.after.status)}.`,
      `CREATE TRIGGER workflow_versions_status_forward BEFORE UPDATE ON workflow_versions\n  FOR EACH ROW EXECUTE FUNCTION refuse_status_regression();`,
    ));
  }
  const FROZEN = ['workflow_definition_id', 'version', 'label', 'cloned_from_version_id', 'content_hash'];
  if (String(c.before.status) === 'published' || String(c.before.status) === 'retired') {
    const touched = c.changed.filter(k => FROZEN.includes(k));
    if (touched.length) {
      out.push(refuse(
        c, 'version_content_frozen',
        `Version ${String(c.before.version)} is ${String(c.before.status)}. ${touched.join(', ')} cannot change — clone it to a new draft instead.`,
        `CREATE TRIGGER workflow_versions_content_frozen BEFORE UPDATE ON workflow_versions\n  FOR EACH ROW EXECUTE FUNCTION freeze_published_content();`,
      ));
    }
  }
  return out;
};

/* ── The audit tables ──────────────────────────────────────────────────────── */

const append_only: Trigger = c => {
  if (c.op === 'insert') return null;
  return refuse(
    c, 'append_only',
    `${c.table.name} is append-only. A row is written once and never ${c.op === 'update' ? 'updated' : 'deleted'}.`,
    `REVOKE UPDATE, DELETE ON ${c.table.name} FROM app;\nCREATE TRIGGER ${c.table.name}_append_only BEFORE UPDATE OR DELETE ON ${c.table.name}\n  FOR EACH ROW EXECUTE FUNCTION refuse();`,
  );
};

/* Append-only with named exceptions — a waiver on a finding, the exit columns
   on a stage instance. Enforcing plain append_only here would refuse the one
   update the process needs, which is why the exception list is data.

   The exceptions are a PATTERN rather than a list of column names. The design
   describes them in prose — "insert-only except for the waiver columns",
   "insert-only apart from the four exit columns" — and a list transcribed from
   prose drifts: `exit_transition_id` was written down and the column is
   `exited_via_transition_id`, so closing a stage was refused and a loan could
   not leave Pre-Approval. Resolving the pattern against the table's real
   columns cannot drift, because the columns are the catalogue. */
export const APPEND_ONLY_EXCEPT: Record<string, RegExp> = {
  version_validation_findings: /^waive/,
  loan_stage_instances: /^exit/,
};

const append_only_except: Trigger = c => {
  if (c.op === 'insert') return null;
  const pattern = APPEND_ONLY_EXCEPT[c.table.name];
  const allowed = pattern
    ? c.table.columns.filter(col => pattern.test(col.name)).map(col => col.name)
    : [];
  if (c.op === 'delete') {
    return refuse(c, 'append_only', `${c.table.name} is append-only. A row is never deleted.`,
      `REVOKE DELETE ON ${c.table.name} FROM app;`);
  }
  const bad = c.changed.filter(k => !allowed.includes(k));
  if (!bad.length) return null;
  return refuse(
    c, 'append_only_except',
    `${c.table.name} is append-only apart from ${allowed.join(', ')}. ${bad.join(', ')} cannot change after the row is written.`,
    `CREATE TRIGGER ${c.table.name}_append_only_except BEFORE UPDATE ON ${c.table.name}\n  FOR EACH ROW EXECUTE FUNCTION refuse_unless_only(ARRAY[${allowed.map(a => `'${a}'`).join(', ')}]);`,
  );
};

const no_delete: Trigger = c =>
  c.op === 'delete'
    ? refuse(c, 'no_delete', `An override is withdrawn, never removed. Nothing deletes from ${c.table.name}.`,
        `REVOKE DELETE ON ${c.table.name} FROM app;`)
    : null;

const compile_only: Trigger = c =>
  c.actor === 'compiler'
    ? null
    : refuse(c, 'compile_only', `${c.table.name} is maintained by the condition compiler. Nothing writes it by hand.`,
        `CREATE TRIGGER ${c.table.name}_compile_only BEFORE INSERT OR UPDATE OR DELETE ON ${c.table.name}\n  FOR EACH ROW EXECUTE FUNCTION refuse_unless_compiler();`);

/* ── The graph rules ───────────────────────────────────────────────────────── */

/** The resolver walks role_parents on every request; an unbounded graph is a
    denial of service, so the design bounds it at four and refuses cycles. */
const no_role_cycle: Trigger = c => {
  if (c.op === 'delete' || !c.after) return null;
  const child = String(c.after.child_role_id), parent = String(c.after.parent_role_id);
  if (child === parent) {
    return refuse(c, 'no_role_cycle', `A role cannot inherit from itself.`,
      `CREATE TRIGGER role_parents_no_cycle BEFORE INSERT OR UPDATE ON role_parents\n  FOR EACH ROW EXECUTE FUNCTION refuse_cycle_or_depth(4);`);
  }
  /* Walk up from the proposed parent. Reaching the child is a cycle; going
     deeper than four is the other half of the same rule. */
  let frontier = [parent];
  const seen = new Set([parent]);
  for (let depth = 1; frontier.length; depth++) {
    if (depth > 4) {
      return refuse(c, 'no_role_cycle', `This would make the inheritance chain deeper than four. The resolver walks it on every request.`,
        `CREATE TRIGGER role_parents_no_cycle BEFORE INSERT OR UPDATE ON role_parents\n  FOR EACH ROW EXECUTE FUNCTION refuse_cycle_or_depth(4);`);
    }
    const next: string[] = [];
    for (const r of frontier) {
      for (const edge of c.rows('role_parents', { child_role_id: r })) {
        const up = String(edge.parent_role_id);
        if (up === child) {
          return refuse(c, 'no_role_cycle', `This would make a cycle: ${child} already sits above ${parent}.`,
            `CREATE TRIGGER role_parents_no_cycle BEFORE INSERT OR UPDATE ON role_parents\n  FOR EACH ROW EXECUTE FUNCTION refuse_cycle_or_depth(4);`);
        }
        if (!seen.has(up)) { seen.add(up); next.push(up); }
      }
    }
    frontier = next;
  }
  return null;
};

const migration_target_published: Trigger = c => {
  if (c.op === 'delete' || !c.after) return null;
  const to = c.after.to_version_id;
  if (typeof to !== 'string') return null;
  const v = c.get('workflow_versions', to);
  if (v && v.status === 'published') return null;
  return refuse(
    c, 'migration_target_published',
    `A migration can only move loans onto a published version. That version is ${v ? String(v.status) : 'missing'}.`,
    `CREATE TRIGGER version_migrations_target_published BEFORE INSERT OR UPDATE ON version_migrations\n  FOR EACH ROW EXECUTE FUNCTION refuse_unless_published(NEW.to_version_id);`,
  );
};

/** The Phase 1 trigger, kept, and now scoping its lookup by version. */
/* Two of the design's own constraints on `loan_status_history` cannot both hold
   as written:

     CHECK (cause <> 'migrated' OR status_transition_id IS NULL)
     "The existing trigger that refuses a (from, to) pair absent from
      status_transitions is kept, and now scopes its lookup by
      workflow_version_id"

   A migration's pair spans two versions — a v4 status to a v5 status — and no
   `status_transitions` row can ever hold it, because a transition belongs to
   one version. So the trigger as kept refuses every row the CHECK was written
   for, and no loan can be migrated at all.

   The column's own note says what was meant: `status_transition_id` is "empty
   for a migration or a system correction, which is how those are told apart
   from process movement". Those two causes are not process movement, so the
   trigger does not speak to them. That is the exception, named after the two
   causes rather than after the migration that found it. */
const NOT_PROCESS_MOVEMENT = new Set(['migrated', 'system']);

const transition_must_exist: Trigger = c => {
  if (c.op !== 'insert' || !c.after) return null;
  const { from_status_id, to_status_id, workflow_version_id, cause } = c.after;
  if (from_status_id === null || from_status_id === undefined) return null;   // loan creation
  if (typeof cause === 'string' && NOT_PROCESS_MOVEMENT.has(cause)) return null;
  const hit = c.rows('status_transitions', {
    from_status_id, to_status_id, workflow_version_id,
  });
  if (hit.length) return null;
  return refuse(
    c, 'transition_must_exist',
    `That move is not in status_transitions for this workflow version. A loan can only take a route the process defines.`,
    `CREATE TRIGGER loan_status_history_legal_move BEFORE INSERT ON loan_status_history\n  FOR EACH ROW WHEN (NEW.cause NOT IN ('migrated','system'))\n  EXECUTE FUNCTION refuse_unless_transition_exists();`,
  );
};

/* ── Deferred · checked at commit, not per statement ───────────────────────── */

export interface DeferredCtx {
  rows(table: string, filter?: Record<string, unknown>): Row[];
  touched: Set<string>;
  keyOf(table: string, row: Row): string;
}
export type Deferred = (c: DeferredCtx) => Refusal[];

const exactly_one_default: Deferred = c => {
  if (!c.touched.has('workflow_definitions')) return [];
  const on = c.rows('workflow_definitions').filter(r => r.is_default === true);
  if (on.length === 1) return [];
  return [{
    table: 'workflow_definitions',
    constraint: 'workflow_definitions_one_default',
    kind: 'trigger',
    sentence: on.length === 0
      ? `Exactly one workflow definition must be the default — the fallback when no selector matches. None is.`
      : `Exactly one workflow definition may be the default. ${on.length} are: ${on.map(r => String(r.name)).join(', ')}.`,
    ddl: `CREATE UNIQUE INDEX workflow_definitions_one_default ON workflow_definitions ((true)) WHERE is_default;`,
  }];
};

const outcome_required: Deferred = c => {
  if (!c.touched.has('template_outcomes') && !c.touched.has('email_templates')) return [];
  const out: Refusal[] = [];
  for (const t of c.rows('email_templates')) {
    if (t.requires_outcome !== true) continue;
    const active = c.rows('template_outcomes', { template_id: t.id }).filter(o => o.active !== false);
    if (active.length) continue;
    out.push({
      table: 'template_outcomes',
      constraint: 'template_outcomes_outcome_required',
      kind: 'trigger',
      sentence: `${String(t.name ?? t.key ?? t.id)} requires an outcome, so it needs at least one active outcome row.`,
      ddl: `CREATE CONSTRAINT TRIGGER template_outcomes_required AFTER INSERT OR UPDATE OR DELETE ON template_outcomes\n  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION require_one_active_outcome();`,
    });
  }
  return out;
};

export const TRIGGERS: Record<string, Trigger> = {
  draft_only_write, version_lifecycle, append_only, append_only_except,
  no_delete, compile_only, no_role_cycle, migration_target_published,
  transition_must_exist,
};

export const DEFERRED: Deferred[] = [exactly_one_default, outcome_required];

/** Triggers the design declares but describes in cross-table English. */
export const DECLARED_ONLY = new Set(['declared']);

/** Tables that get a trigger the design states as a column note rather than a
    constraint — recorded here so the Schema browser can still show it. */
export const EXTRA_TRIGGERS: Record<string, string[]> = {
  workflow_versions: ['version_lifecycle'],
};
