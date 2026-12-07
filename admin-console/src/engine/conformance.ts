/* The conformance suite — P0's acceptance criterion.

   "A scripted attempt to violate one of each constraint class is refused with
   the right name." Each case names the constraint it expects by the name
   PostgreSQL would use, and a case passes only when that exact constraint
   refuses it. A different refusal is a fail, because being refused for the
   wrong reason is not enforcement.

   The `allow` cases matter as much as the `refuse` ones. Over-enforcement reads
   as rigour and is a bug: a warning must still be waivable, a stage must still
   be reorderable. */

import { createDb, uuid, type Db } from '../db/kernel.ts';
import { seed, USERS, type SeedResult } from '../seed/build.ts';
import { diffVersions } from './diff.ts';
import { copyVersion, relinkVersion, rowsOfVersion } from './clone.ts';
import { contentHash } from './hash.ts';
import { validate } from './validator.ts';
import { renderForm } from './form.ts';
import { buildIndex, resolve, resolveAction } from './resolver.ts';
import { expand } from './expander.ts';
import { runPolicyTests } from './rbac-rules.ts';
import { evaluateGate } from './gates.ts';
import { simulate } from './simulate.ts';
import { generate, rebuild, type Existing } from './needs.ts';
import * as Loan from './loan.ts';
import { publishVersion } from './publish.ts';
import { planMigration, dryRun, markReady, optIn, applyMigration, rollbackLoan, previewAgainst } from './migrate.ts';
import type { Refusal, Row } from '../db/types.ts';

export interface Case {
  id: string;
  klass: string;
  /** What is attempted, in one line. */
  what: string;
  /** The constraint that should stop it — or 'none' for an allow case. */
  expect: string;
  mode: 'refuse' | 'allow';
  /** Rows a case needs in place first. Run before the attempt is measured, so
      that setting a case up is never mistaken for a refusal leaking rows. */
  setup?: (db: Db, s: SeedResult, ctx: Ctx) => void;
  run: (db: Db, s: SeedResult, ctx: Ctx) => Attempt;
}

/** A scratchpad a case's setup hands to its attempt. */
export type Ctx = Record<string, string>;

/** A transaction's outcome, either way. */
export type Attempt = { ok: true; value?: unknown } | { ok: false; refusals: Refusal[] };

export interface CaseResult extends Case {
  passed: boolean;
  got: string[];
  sentence: string;
  ddl: string;
  ms: number;
  /** Rows the attempt left behind. A refusal must leave exactly none. */
  delta: number;
}

const V = (s: SeedResult) => s.draftVersionId;
const P = (s: SeedResult) => s.publishedVersionId;
const first = (db: Db, table: string, filter?: Record<string, unknown>) => db.rows(table, filter)[0];

/** A case that cannot even set itself up says so, rather than passing quietly. */
const missing = (table: string, why: string): Refusal => ({
  table, constraint: 'setup_failed', kind: 'note', sentence: why, ddl: '',
});

/** The permutation dials at their defaults, as a screen would set them. */
function baseScenario(db: Db): Record<string, unknown> {
  const s: Record<string, unknown> = {};
  for (const d of db.rows('permutation_dimensions')) {
    const values = db.rows('permutation_values', { dimension_id: d.id })
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
    s[String(d.key)] = d.kind === 'flag' ? false : d.kind === 'count' ? 2 : String(values[0]?.label ?? '');
  }
  s.property_state = 'CA';
  s.loi_delivery = 'docusign';
  return s;
}

/** Not a refusal from the kernel — an assertion this suite makes itself. */
const assertion = (constraint: string, sentence: string): Refusal => ({
  table: '—', constraint, kind: 'note', sentence, ddl: '',
});


export const CASES: Case[] = [
  /* ── Keys ──────────────────────────────────────────────────────────────── */
  {
    id: 'pk-duplicate', klass: 'PRIMARY KEY', mode: 'refuse',
    what: 'Insert a stage whose id is already taken',
    expect: 'stages_pkey',
    run: (db, s) => {
      const existing = first(db, 'stages', { workflow_version_id: V(s) });
      return db.tx('conformance', t => {
        t.insert('stages', { id: existing.id, workflow_version_id: V(s), key: 'dup', name: 'Duplicate', ordinal: 99 });
      });
    },
  },
  {
    id: 'unique-scoped', klass: 'UNIQUE', mode: 'refuse',
    what: 'Add a second stage called pre_approval in the same version',
    expect: 'stages_workflow_version_id_key_key',
    run: (db, s) => db.tx('conformance', t => {
      t.insert('stages', { workflow_version_id: V(s), key: 'pre_approval', name: 'Pre-Approval again', ordinal: 98 });
    }),
  },
  {
    id: 'unique-other-version', klass: 'UNIQUE', mode: 'allow',
    what: 'The same stage key in a different version — scoped, so it is fine',
    expect: 'none',
    run: (db, s) => {
      const other = db.rows('workflow_versions').find(v => v.id !== V(s) && v.id !== P(s) && v.status === 'draft');
      if (!other) return { ok: true };
      return db.tx('conformance', t => {
        t.insert('stages', { workflow_version_id: other.id, key: 'pre_approval', name: 'Pre-Approval', ordinal: 1 });
      });
    },
  },
  {
    id: 'unique-nulls-not-distinct', klass: 'UNIQUE NULLS NOT DISTINCT', mode: 'refuse',
    what: 'Two global roles called credit — NULL workflow_id must still collide',
    expect: 'roles_workflow_id_key_key',
    run: db => db.tx('conformance', t => {
      t.insert('roles', {
        workflow_id: null, key: 'credit', name: 'Credit (again)', role_kind: 'base',
        principal_kind: 'user', rank: 99, is_system: false, active: true, is_assumption: false,
      });
    }),
  },
  {
    id: 'unique-deferred-reorder', klass: 'UNIQUE … DEFERRABLE', mode: 'allow',
    what: 'Swap two stages’ ordinals in one transaction — momentarily in conflict',
    expect: 'none',
    run: (db, s) => {
      const rows = db.rows('stages', { workflow_version_id: V(s) }).sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
      const [a, b] = rows;
      return db.tx('conformance', t => {
        t.update('stages', db.keyOf('stages', a), { ordinal: b.ordinal });
        t.update('stages', db.keyOf('stages', b), { ordinal: a.ordinal });
      });
    },
  },
  {
    id: 'unique-deferred-collide', klass: 'UNIQUE … DEFERRABLE', mode: 'refuse',
    what: 'Leave two stages on the same ordinal when the transaction ends',
    expect: 'stages_workflow_version_id_ordinal_key',
    run: (db, s) => {
      const rows = db.rows('stages', { workflow_version_id: V(s) }).sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
      return db.tx('conformance', t => {
        t.update('stages', db.keyOf('stages', rows[0]), { ordinal: rows[1].ordinal });
      });
    },
  },

  /* ── Foreign keys · Property 1 ─────────────────────────────────────────── */
  {
    id: 'fk-missing', klass: 'FOREIGN KEY', mode: 'refuse',
    what: 'A status in a stage that does not exist',
    expect: 'statuses_stage_id_fkey',
    run: (db, s) => db.tx('conformance', t => {
      t.insert('statuses', {
        workflow_version_id: V(s), stage_id: uuid(), key: 'orphan.x', name: 'Orphan', ordinal: 1,
        is_entry: false, is_terminal: false, is_repeatable: false,
      });
    }),
  },
  {
    id: 'fk-composite-cross-version', klass: 'FOREIGN KEY (composite)', mode: 'refuse',
    what: 'A group in the v2 draft pointing at a tab in published v1 — the seal',
    expect: 'field_groups_tab_id_workflow_version_id_fkey',
    run: (db, s) => {
      const v1Tab = first(db, 'tabs', { workflow_version_id: P(s) });
      return db.tx('conformance', t => {
        t.insert('field_groups', {
          workflow_version_id: V(s), tab_id: v1Tab.id, key: 'smuggled',
          label: 'Smuggled across versions', ordinal: 99, render_mode: 'grid',
          column_count: 2, is_assumption: false, active: true,
        });
      });
    },
  },
  {
    id: 'fk-restrict-delete', klass: 'FOREIGN KEY (restrict)', mode: 'refuse',
    what: 'Delete a stage that statuses still point at',
    expect: 'statuses_stage_id_fkey',
    run: (db, s) => {
      const stage = first(db, 'stages', { workflow_version_id: V(s) });
      return db.tx('conformance', t => { t.delete('stages', db.keyOf('stages', stage)); });
    },
  },
  {
    id: 'fk-external-stub', klass: 'FOREIGN KEY (Phase 1)', mode: 'refuse',
    what: 'A custom field value on a loan that does not exist',
    expect: 'custom_field_values_loan_id_fkey',
    run: (db, s) => {
      const field = first(db, 'field_definitions', { workflow_version_id: V(s) });
      return db.tx('conformance', t => {
        t.insert('custom_field_values', {
          loan_id: uuid(), entity_type: 'loan', entity_id: uuid(), instance_ordinal: 1,
          field_definition_id: field.id, value_text: 'x', updated_by: USERS.priya.id,
        });
      });
    },
  },

  /* ── Checks ────────────────────────────────────────────────────────────── */
  {
    id: 'check-in-list', klass: 'CHECK (IN)', mode: 'refuse',
    what: 'A transition triggered by telepathy',
    expect: 'status_transitions_trigger_kind_check',
    run: (db, s) => {
      const from = first(db, 'statuses', { workflow_version_id: V(s) });
      const to = db.rows('statuses', { workflow_version_id: V(s) })[1];
      return db.tx('conformance', t => {
        t.insert('status_transitions', {
          workflow_version_id: V(s), key: 'telepathy', from_status_id: from.id, to_status_id: to.id,
          label: 'By telepathy', verb: 'think', trigger_kind: 'telepathy',
          is_loop_back: false, allows_override: false, ordinal: 99, active: true,
        });
      });
    },
  },
  {
    id: 'check-regex', klass: 'CHECK (regex)', mode: 'refuse',
    what: 'A workflow key with capitals and a space',
    expect: 'workflow_definitions_key_check',
    run: db => db.tx('conformance', t => {
      t.insert('workflow_definitions', {
        key: 'Spreo Standard', name: 'Bad key', is_default: false, active: true,
      });
    }),
  },
  {
    id: 'check-implication', klass: 'CHECK (implication)', mode: 'refuse',
    what: 'Publish a version without recording who published it or what validated it',
    expect: 'workflow_versions_check',
    run: (db, s) => db.tx('conformance', t => {
      t.update('workflow_versions', V(s), { status: 'published' });
    }),
  },
  {
    id: 'check-num-nonnulls', klass: 'CHECK (num_nonnulls)', mode: 'refuse',
    what: 'A field value stored as text and as a number at the same time',
    expect: 'custom_field_values_check',
    run: (db, s) => {
      const field = first(db, 'field_definitions', { workflow_version_id: V(s) });
      const loan = db.externalIds('loans')[0];
      return db.tx('conformance', t => {
        t.insert('custom_field_values', {
          loan_id: loan, entity_type: 'loan', entity_id: uuid(), instance_ordinal: 1,
          field_definition_id: field.id, value_text: 'seven', value_numeric: 7,
          updated_by: USERS.priya.id,
        });
      });
    },
  },
  {
    id: 'check-terminal-entry', klass: 'CHECK (NOT both)', mode: 'refuse',
    what: 'A status that is both where a loan starts and where it ends',
    expect: 'statuses_check',
    run: (db, s) => {
      const stage = first(db, 'stages', { workflow_version_id: V(s) });
      return db.tx('conformance', t => {
        t.insert('statuses', {
          workflow_version_id: V(s), stage_id: stage.id, key: 'both.ends', name: 'Both ends',
          ordinal: 97, is_entry: true, is_terminal: true, is_repeatable: false,
        });
      });
    },
  },

  /* ── Triggers ──────────────────────────────────────────────────────────── */
  {
    id: 'trigger-draft-only', klass: 'TRIGGER (sealed version)', mode: 'refuse',
    what: 'Rename a status in the published version',
    expect: 'statuses_draft_only',
    run: (db, s) => {
      const status = first(db, 'statuses', { workflow_version_id: P(s) });
      return db.tx('conformance', t => {
        t.update('statuses', db.keyOf('statuses', status), { name: 'Tampered' });
      });
    },
  },
  {
    id: 'trigger-version-lifecycle', klass: 'TRIGGER (lifecycle)', mode: 'refuse',
    what: 'Move the published version back to draft',
    expect: 'workflow_versions_version_status_forward',
    run: (db, s) => db.tx('conformance', t => {
      t.update('workflow_versions', P(s), { status: 'draft' });
    }),
  },
  {
    id: 'trigger-append-only', klass: 'TRIGGER (append-only)', mode: 'refuse',
    what: 'Edit an event after the fact',
    expect: 'events_append_only',
    run: db => {
      const e = db.rows('events')[0];
      if (!e) return { ok: false, refusals: [missing('events', 'no event rows to try to edit')] };
      return db.tx('conformance', t => {
        t.update('events', db.keyOf('events', e), { note: 'never happened' });
      });
    },
  },
  {
    id: 'trigger-waiver-allowed', klass: 'TRIGGER (append-only except)', mode: 'allow',
    what: 'Waive a warning with a reason — the one update the table must permit',
    expect: 'none',
    setup: (db, s, ctx) => {
      const run = first(db, 'version_validations', { workflow_version_id: P(s) });
      db.tx('conformance setup', t => {
        const f = t.insert('version_validation_findings', {
          validation_id: run.id, severity: 'warning', code: 'stage_without_statuses',
          entity_type: 'stages', entity_id: uuid(), entity_key: 'workflow',
          message: 'The Workflow tab has no fields', waived: false,
        });
        if (f) ctx.finding = db.keyOf('version_validation_findings', f);
      });
    },
    run: (db, _s, ctx) => {
      if (!ctx.finding) return { ok: false, refusals: [missing('version_validation_findings', 'the setup insert was refused')] };
      return db.tx('conformance', t => {
        t.update('version_validation_findings', ctx.finding, {
          waived: true, waived_by: USERS.priya.id, waived_at: new Date().toISOString(),
          waiver_reason: 'It is a task list, not a form',
        });
      });
    },
  },
  {
    id: 'trigger-waiver-scope', klass: 'TRIGGER (append-only except)', mode: 'refuse',
    what: 'Rewrite a finding’s code instead of waiving it',
    expect: 'version_validation_findings_append_only_except',
    setup: (db, s, ctx) => {
      const run = first(db, 'version_validations', { workflow_version_id: P(s) });
      db.tx('conformance setup', t => {
        const f = t.insert('version_validation_findings', {
          validation_id: run.id, severity: 'error', code: 'unreachable_status',
          entity_type: 'statuses', entity_id: uuid(), entity_key: 'closed',
          message: 'Closed has nothing leading into it', waived: false,
        });
        if (f) ctx.finding = db.keyOf('version_validation_findings', f);
      });
    },
    run: (db, _s, ctx) => db.tx('conformance', t => {
      t.update('version_validation_findings', ctx.finding ?? '', { code: 'something_milder' });
    }),
  },
  {
    id: 'check-error-not-waivable', klass: 'CHECK (no waiving errors)', mode: 'refuse',
    what: 'Waive an error rather than fixing it',
    expect: 'version_validation_findings_check',
    run: (db, s) => {
      const run = first(db, 'version_validations', { workflow_version_id: P(s) });
      return db.tx('conformance', t => {
        t.insert('version_validation_findings', {
          validation_id: run.id, severity: 'error', code: 'unreachable_status',
          entity_type: 'statuses', entity_id: uuid(), entity_key: 'closed',
          message: 'Closed has nothing leading into it',
          waived: true, waived_by: USERS.priya.id, waiver_reason: 'I would rather not',
          waived_at: new Date().toISOString(),
        });
      });
    },
  },
  {
    id: 'trigger-role-cycle', klass: 'TRIGGER (no cycle)', mode: 'refuse',
    what: 'Make two roles inherit from each other',
    expect: 'role_parents_no_role_cycle',
    setup: db => {
      const [a, b] = db.rows('roles');
      db.tx('conformance setup', t => {
        t.insert('role_parents', { child_role_id: a.id, parent_role_id: b.id, note: 'setup' });
      });
    },
    run: db => {
      const [a, b] = db.rows('roles');
      return db.tx('conformance', t => {
        t.insert('role_parents', { child_role_id: b.id, parent_role_id: a.id, note: 'the cycle' });
      });
    },
  },
  {
    id: 'deferred-one-default', klass: 'DEFERRED (one default)', mode: 'refuse',
    what: 'Mark a second workflow definition as the fallback',
    expect: 'workflow_definitions_one_default',
    run: db => {
      const other = db.rows('workflow_definitions').find(d => d.is_default !== true);
      if (!other) return { ok: false, refusals: [missing('workflow_definitions', 'there is only one definition')] };
      return db.tx('conformance', t => {
        t.update('workflow_definitions', db.keyOf('workflow_definitions', other), { is_default: true });
      });
    },
  },

  /* ── P1 · the version spine ────────────────────────────────────────────
     These do not test a constraint; they test that the four operations the
     version spine rests on actually hold. A failure here is not a refusal that
     went missing — it is the spine being wrong. */
  {
    id: 'p1-clone-is-faithful', klass: 'CLONE', mode: 'allow',
    what: 'A clone of the published version differs from it in nothing',
    expect: 'none',
    run: (db, s) => {
      const from = P(s);
      const source = db.rows('workflow_versions', { id: from })[0];
      let newId = '';
      const out = db.tx('conformance · clone', t => {
        const v2 = t.insert('workflow_versions', {
          workflow_definition_id: source.workflow_definition_id,
          version: 99, status: 'draft', label: 'conformance clone',
          cloned_from_version_id: from, created_by: USERS.priya.id,
        });
        if (!v2) return;
        newId = String(v2.id);
        const map = copyVersion(db, t, from, newId);
        relinkVersion(db, t, map, from);
      });
      if (!out.ok) return out;
      const d = diffVersions(db, from, newId);
      const n = d.added + d.changed + d.removed;
      return n === 0 ? { ok: true } : { ok: false, refusals: [assertion(
        'clone_is_faithful',
        `The clone differs from its source by ${d.added} added, ${d.changed} changed, ${d.removed} removed. A clone that is not identical is not a clone.`,
      )] };
    },
  },
  {
    id: 'p1-clone-copies-dependents', klass: 'CLONE (dependents)', mode: 'allow',
    what: 'A clone copies the rows that hang off a version as well as the versioned ones',
    expect: 'none',
    run: (db, s) => {
      /* condition_nodes carries no workflow_version_id — the node belongs to
         the condition, and the condition belongs to the version. A clone that
         copies only the versioned tables leaves the new draft's conditions
         pointing at the published version's nodes, and every hash agrees
         because both sides are missing the same thing. */
      const v1 = rowsOfVersion(db, P(s));
      const v2 = rowsOfVersion(db, V(s));
      const count = (m: typeof v1, table: string): number =>
        [...m.values()].filter(x => x.table === table).length;
      const problems: string[] = [];
      for (const table of ['condition_nodes', 'workflow_effects', 'status_transitions']) {
        const a = count(v1, table), b = count(v2, table);
        if (a === 0) problems.push(`${table} is not seeded at all`);
        else if (a !== b) problems.push(`${table}: ${a} in the published version, ${b} in the draft`);
      }
      /* And nothing in the draft may point at a row belonging to v1. */
      const v1Ids = new Set(v1.keys());
      for (const { table, row } of v2.values()) {
        const meta = db.table(table);
        if (!meta) continue;
        for (const c of meta.columns) {
          if (c.key !== 'fk') continue;
          const ref = row[c.name];
          if (typeof ref === 'string' && v1Ids.has(ref)) {
            problems.push(`${table}.${c.name} in the draft points at a row in the published version`);
          }
        }
      }
      return problems.length === 0 ? { ok: true } : { ok: false, refusals: [assertion(
        'clone_left_rows_behind', problems.slice(0, 3).join('; '))] };
    },
  },
  {
    id: 'p1-hash-follows-content', klass: 'CONTENT HASH', mode: 'allow',
    what: 'The hash is stable across a reread and moves when the content does',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const a = contentHash(db, v);
      if (a !== contentHash(db, v)) {
        return { ok: false, refusals: [assertion('hash_unstable', 'The same content hashed twice gave two answers.')] };
      }
      const stage = first(db, 'stages', { workflow_version_id: v });
      const out = db.tx('conformance · rename a stage', t => {
        t.update('stages', db.keyOf('stages', stage), { name: `${String(stage.name)} (edited)` });
      });
      if (!out.ok) return out;
      const b = contentHash(db, v);
      if (a === b) {
        return { ok: false, refusals: [assertion('hash_did_not_move', 'The content changed and the hash did not. A stale run could then be mistaken for a fresh one.')] };
      }
      db.undo();
      const c = contentHash(db, v);
      return c === a ? { ok: true } : { ok: false, refusals: [assertion(
        'hash_did_not_return', `Undoing the change left the hash at ${c} rather than back at ${a}.`,
      )] };
    },
  },
  {
    id: 'p1-validation-is-recorded', klass: 'VALIDATOR', mode: 'allow',
    what: 'A run is written, tied to the content it ran on, with a finding per problem',
    expect: 'none',
    run: (db, s) => {
      const out = validate(db, V(s), { trigger: 'manual', actor: USERS.priya.id });
      if (out.refusals.length) {
        return { ok: false, refusals: out.refusals.map(r => assertion(r.constraint, r.sentence)) };
      }
      const run = out.run as Row | null;
      if (!run) return { ok: false, refusals: [assertion('no_run_recorded', 'The validator did not record a run.')] };
      const written = db.rows('version_validation_findings', { validation_id: run.id });
      if (written.length !== out.findings.length) {
        return { ok: false, refusals: [assertion(
          'findings_not_recorded',
          `The run found ${out.findings.length} problems and recorded ${written.length}.`,
        )] };
      }
      if (String(run.content_hash) !== contentHash(db, V(s))) {
        return { ok: false, refusals: [assertion(
          'run_not_tied_to_content',
          'The run is not tied to the content it validated, so a stale pass could be mistaken for a fresh one.',
        )] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p1-undo-reverses-one', klass: 'UNDO', mode: 'allow',
    what: 'Undo reverses exactly the last commit, and no more',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const before = contentHash(db, v);
      const stage = first(db, 'stages', { workflow_version_id: v });
      const status = first(db, 'statuses', { workflow_version_id: v });
      const one = db.tx('conformance · edit one', t => {
        t.update('stages', db.keyOf('stages', stage), { name: 'First edit' });
      });
      const middle = contentHash(db, v);
      const two = db.tx('conformance · edit two', t => {
        t.update('statuses', db.keyOf('statuses', status), { name: 'Second edit' });
      });
      if (!one.ok || !two.ok) return one.ok ? two : one;
      const undo = db.undo();
      if (!undo.ok) return undo;
      const after = contentHash(db, v);
      if (after !== middle) {
        return { ok: false, refusals: [assertion(
          'undo_reversed_too_much',
          'Undoing once did not land on the state after the first edit. The journal is the undo stack, so one undo is one commit.',
        )] };
      }
      db.undo();
      return contentHash(db, v) === before ? { ok: true } : { ok: false, refusals: [assertion(
        'undo_did_not_return', 'Undoing both edits did not return to where it started.',
      )] };
    },
  },

  /* ── P2 · the stage machine ────────────────────────────────────────────
     The design illustrates its validator with a failure. If the console cannot
     reproduce that failure, in those words, it is not the same validator. */
  {
    id: 'p2-closed-status', klass: 'VALIDATOR (the machine)', mode: 'allow',
    what: 'Adding a status called Closed produces the design\u2019s own two errors',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const closing = db.rows('stages', { workflow_version_id: v }).find(x => x.key === 'closing');
      if (!closing) return { ok: false, refusals: [assertion('no_closing_stage', 'The seed has no Approved / Closing stage.')] };
      const made = db.tx('conformance · add Closed', t => {
        t.insert('statuses', {
          workflow_version_id: v, stage_id: closing.id, key: 'closing.closed',
          name: 'Closed', ordinal: 9, is_entry: false, is_terminal: false, is_repeatable: false,
        });
      });
      if (!made.ok) return made;

      const out = validate(db, v, { actor: USERS.priya.id, record: false });
      const codes = out.findings.filter(f => f.severity === 'error').map(f => f.code);
      const want = ['unreachable_status', 'status_without_outbound_transition'];
      const missing = want.filter(c => !codes.includes(c));
      if (missing.length) {
        return { ok: false, refusals: [assertion('worked_example_not_reproduced',
          `Adding Closed should produce ${want.join(' and ')}; it produced ${codes.join(', ') || 'no errors at all'}.`)] };
      }
      const sentences = out.findings.filter(f => f.severity === 'error').map(f => f.message);
      if (!sentences.some(m => m.includes('has nothing leading into it. A loan can never reach it.'))
        || !sentences.some(m => m.includes('can be entered but never left, and it is not marked terminal.'))) {
        return { ok: false, refusals: [assertion('worked_example_wrong_words',
          `The right codes came back in the wrong words: ${sentences.join(' / ')}`)] };
      }

      /* And the fix the design describes clears them: draw the move, move
         terminal from Funded onto Closed. */
      const funded = db.rows('statuses', { workflow_version_id: v }).find(x => x.name === 'Funded');
      const closed = db.rows('statuses', { workflow_version_id: v }).find(x => x.name === 'Closed');
      if (!funded || !closed) return { ok: false, refusals: [assertion('setup', 'Funded or Closed is missing.')] };
      const fix = db.tx('conformance · fix it', t => {
        t.insert('status_transitions', {
          workflow_version_id: v, key: 'closing.funded__closed',
          from_status_id: funded.id, to_status_id: closed.id,
          label: 'Funded → Closed', verb: 'Close', trigger_kind: 'manual',
          is_loop_back: false, allows_override: false, ordinal: 99, active: true,
        });
        t.update('statuses', db.keyOf('statuses', funded), { is_terminal: false });
        t.update('statuses', db.keyOf('statuses', closed), { is_terminal: true });
      });
      if (!fix.ok) return fix;
      const after = validate(db, v, { actor: USERS.priya.id, record: false });
      return after.errors === 0 ? { ok: true } : { ok: false, refusals: [assertion(
        'fix_did_not_clear', `The design's own fix left ${after.errors} errors standing.`)] };
    },
  },
  {
    id: 'p2-overlay-is-not-a-status', klass: 'OVERLAY', mode: 'allow',
    what: 'On-Hold is an overlay across every stage, not a status inside one',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const overlays = db.rows('workflow_overlay_states', { workflow_version_id: v });
      const asStatus = db.rows('statuses', { workflow_version_id: v })
        .filter(x => /on.?hold/i.test(String(x.name)));
      if (!overlays.some(o => /on.?hold/i.test(String(o.name)))) {
        return { ok: false, refusals: [assertion('no_overlay', 'On-Hold is not in workflow_overlay_states.')] };
      }
      return asStatus.length === 0 ? { ok: true } : { ok: false, refusals: [assertion(
        'overlay_modelled_as_a_status',
        `On-Hold is also a status in ${asStatus.length} stage(s). It applies across every stage, so it is one row, not six.`)] };
    },
  },
  {
    id: 'p2-effect-without-target', klass: 'VALIDATOR (effects)', mode: 'allow',
    what: 'An effect that does not say which one is an error',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const t0 = first(db, 'status_transitions', { workflow_version_id: v });
      const made = db.tx('conformance · an effect with no target', t => {
        t.insert('workflow_effects', {
          workflow_version_id: v, anchor_kind: 'transition', transition_id: t0.id,
          ordinal: 50, effect_kind: 'generate_document', target_key: null, target_id: null,
          params: {}, run_mode: 'outbox', is_required: true, active: true,
        });
      });
      if (!made.ok) return made;
      const out = validate(db, v, { actor: USERS.priya.id, record: false });
      return out.findings.some(f => f.code === 'effect_missing_target')
        ? { ok: true }
        : { ok: false, refusals: [assertion('effect_missing_target_not_reported',
            'An effect with no target was not reported. The design\u2019s own CHECK for this is one of the three it abbreviates, so nothing else catches it.')] };
    },
  },

  /* ── P3 · the form builder ─────────────────────────────────────────────
     The milestone's claim is that a field can be added after go-live without a
     migration. These check the three halves of it: that a new field renders,
     that where it renders is decided by the group and not the field, and that
     its storage is invisible to the person looking at the screen. */
  {
    id: 'p3-field-without-a-migration', klass: 'FORMS (a new field)', mode: 'allow',
    what: 'A field created in the catalogue renders on the right tab, in the right group, from the right stage',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const group = db.rows('field_groups', { workflow_version_id: v })
        .find(g => String(g.key) === 'guarantors');
      const stage = db.rows('stages', { workflow_version_id: v }).find(x => Number(x.ordinal) === 3);
      if (!group || !stage) return { ok: false, refusals: [assertion('setup', 'The Guarantors group or Processing stage is missing.')] };

      const made = db.tx('conformance · add Sponsor FICO', t => {
        t.insert('field_definitions', {
          workflow_version_id: v, key: 'sponsor_fico', label: 'Sponsor FICO',
          field_group_id: group.id, data_type: 'number',
          /* An overlay field: no column, no migration. */
          storage: 'overlay', entity: 'sponsor', field: 'sponsor_fico',
          stage_from_id: stage.id, col_span: 1, sensitivity: 'restricted',
          ordinal: 99, is_assumption: false, active: true,
          source_note: 'Added by the conformance suite',
        });
      });
      if (!made.ok) return made;

      const scenario = baseScenario(db);
      const at = (ordinal: number) => renderForm(db, v, { scenario, role: 'credit', stageOrdinal: ordinal, guarantors: 2 });
      const findIt = (tabs: ReturnType<typeof renderForm>) =>
        tabs.flatMap(t => t.groups).flatMap(g => g.fields.map(f => ({ g, f })))
          .find(x => String(x.f.field.key) === 'sponsor_fico');

      const early = findIt(at(1));
      const later = findIt(at(3));
      if (!later) return { ok: false, refusals: [assertion('field_did_not_render', 'The new field does not appear on the loan screen at all.')] };
      if (String(later.g.group.key) !== 'guarantors') {
        return { ok: false, refusals: [assertion('field_in_the_wrong_group', `It rendered in ${String(later.g.group.label)}.`)] };
      }
      if (!later.g.visible) {
        return { ok: false, refusals: [assertion('group_not_visible', 'Its group is hidden at Processing, so the field never shows.')] };
      }
      /* Guarantors opens at Pre-Approval, so the group is visible early — which
         is exactly the point of D-027: the FIELD's own stage does not gate it
         once it is in a group. */
      if (!early || !early.g.visible) {
        return { ok: false, refusals: [assertion('group_gating_not_applied', 'The Guarantors group should be visible from Pre-Approval.')] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p3-storage-is-invisible', klass: 'FORMS (the hinge)', mode: 'allow',
    what: 'A column field and an overlay field are indistinguishable on the loan screen',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const scenario = baseScenario(db);
      const tabs = renderForm(db, v, { scenario, role: 'credit', stageOrdinal: 6, guarantors: 2 });
      const rendered = tabs.flatMap(t => [...t.groups.flatMap(g => g.fields), ...t.loose]);
      const byStorage = (kind: string) => rendered.filter(f => String(f.field.storage) === kind && f.visible);
      const column = byStorage('column'), overlay = byStorage('overlay'), computed = byStorage('computed');
      if (!column.length || !overlay.length || !computed.length) {
        return { ok: false, refusals: [assertion('storages_not_all_present',
          `column ${column.length}, overlay ${overlay.length}, computed ${computed.length} — the claim needs one of each on screen.`)] };
      }
      /* Nothing the renderer produces may differ by storage alone. */
      const shape = (f: (typeof column)[number]) => JSON.stringify({ visible: f.visible, why: f.why });
      const shapes = new Set([...column, ...overlay].map(shape));
      return shapes.size === 1 ? { ok: true } : { ok: false, refusals: [assertion(
        'storage_leaks_into_the_screen',
        'A column field and an overlay field rendered differently. The whole point of field_definitions.storage is that they do not.')] };
    },
  },
  {
    id: 'p3-d027-group-not-field', klass: 'FORMS (D-027)', mode: 'allow',
    what: 'Raising a group\u2019s stage hides the whole group, not each field in turn',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const group = db.rows('field_groups', { workflow_version_id: v }).find(g => String(g.key) === 'guarantors');
      const internal = db.rows('stages', { workflow_version_id: v }).find(x => Number(x.ordinal) === 4);
      if (!group || !internal) return { ok: false, refusals: [assertion('setup', 'Setup missing.')] };
      const scenario = baseScenario(db);

      const before = renderForm(db, v, { scenario, role: 'credit', stageOrdinal: 1, guarantors: 2 })
        .flatMap(t => t.groups).find(g => String(g.group.key) === 'guarantors');
      if (!before?.visible) return { ok: false, refusals: [assertion('setup', 'Guarantors is already hidden at Pre-Approval.')] };

      const moved = db.tx('conformance · raise the group to Internal Review', t => {
        t.update('field_groups', db.keyOf('field_groups', group), { stage_from_id: internal.id });
      });
      if (!moved.ok) return moved;

      const after = renderForm(db, v, { scenario, role: 'credit', stageOrdinal: 1, guarantors: 2 })
        .flatMap(t => t.groups).find(g => String(g.group.key) === 'guarantors');
      if (!after) return { ok: false, refusals: [assertion('group_vanished', 'The group is not in the render at all.')] };
      if (after.visible) {
        return { ok: false, refusals: [assertion('group_still_visible', 'Raising the group\u2019s stage did not hide it.')] };
      }
      if (!after.note.includes('per group, not per field')) {
        return { ok: false, refusals: [assertion('reason_not_given',
          `The group is hidden but does not say why in D-027's terms: "${after.note}"`)] };
      }
      db.undo();
      return { ok: true };
    },
  },
  {
    id: 'p3-closing-sees-loan-documents', klass: 'FORMS (D-027\u2019s exception)', mode: 'allow',
    what: 'The Closing role sees Loan Documents before Investor Review; nobody else does',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const scenario = baseScenario(db);
      const find = (role: string) =>
        renderForm(db, v, { scenario, role, stageOrdinal: 1, guarantors: 1 })
          .flatMap(t => t.groups).find(g => String(g.group.key) === 'lightning_docs');
      const closing = find('closing'), credit = find('credit');
      if (!closing || !credit) return { ok: false, refusals: [assertion('setup', 'The Loan Documents group is missing.')] };
      if (!closing.visible) {
        return { ok: false, refusals: [assertion('closing_locked_out',
          'The Closing role cannot see Loan Documents at Pre-Approval. Without D-027\u2019s or-gate the phase gate locks out the one role the tab exists for.')] };
      }
      if (credit.visible) {
        return { ok: false, refusals: [assertion('or_gate_too_wide',
          'Credit can see Loan Documents at Pre-Approval too, so the condition is not doing any work.')] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p3-storage-unconstrained', klass: 'FORMS (an unguarded column)', mode: 'allow',
    what: 'Nothing in the schema refuses a nonsense storage, so the validator does',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const f = first(db, 'field_definitions', { workflow_version_id: v });
      const made = db.tx('conformance · storage = banana', t => {
        t.update('field_definitions', db.keyOf('field_definitions', f), { storage: 'banana' });
      });
      /* If the kernel refuses it, the design has a CHECK after all and this
         case should be rewritten — that is a better outcome, not a failure. */
      if (!made.ok) {
        return { ok: false, refusals: [assertion('schema_caught_it',
          `The row was refused by ${made.refusals[0].constraint}. The design does constrain storage after all — delete this case.`)] };
      }
      const out = validate(db, v, { actor: USERS.priya.id, record: false });
      const caught = out.findings.some(x => x.code === 'field_storage_unknown');
      db.undo();
      return caught ? { ok: true } : { ok: false, refusals: [assertion('nothing_caught_it',
        'storage = "banana" was stored and nothing reported it. field_definitions carries one constraint and it is the unique key.')] };
    },
  },

  /* ── P4 · the permission matrix ────────────────────────────────────────
     Property 2: both axes in one table, and an answer that says which grant
     decided it. */
  {
    id: 'p4-explorer-names-what-it-beat', klass: 'RESOLVER', mode: 'allow',
    what: 'The answer names the grant that won and the grant it beat',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const index = buildIndex(db, v);
      const field = index.resources.find(r => r.kind === 'field' && String(r.path).includes('.sponsor.'));
      if (!field) return { ok: false, refusals: [assertion('setup', 'No field on the Sponsor tab.')] };
      const stage = index.stages[0];
      const r = resolve(db, index, String(field.id), {
        scenario: {}, role: 'loan_officer', roleKey: 'loan_officer',
        stageId: String(stage.id), stageOrdinal: 1,
      });
      if (!r.winner) return { ok: false, refusals: [assertion('no_winner', `Nothing decided it: ${r.note}`)] };
      if (!r.beaten) return { ok: false, refusals: [assertion('nothing_beaten',
        'The answer names no grant it beat. The floor is a row, so there is always at least one.')] };
      if (r.winner.depth <= r.beaten.depth) return { ok: false, refusals: [assertion('wrong_winner',
        `The winner sits at depth ${r.winner.depth} and the loser at ${r.beaten.depth}. Deeper beats shallower.`)] };
      return { ok: true };
    },
  },
  {
    id: 'p4-deny-by-default', klass: 'RESOLVER (the floor)', mode: 'allow',
    what: 'A role no grant reaches gets deny by default, said in those words',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const index = buildIndex(db, v);
      const field = index.resources.find(r => r.kind === 'field');
      if (!field) return { ok: false, refusals: [assertion('setup', 'No fields.')] };
      const r = resolve(db, index, String(field.id), {
        scenario: {}, role: 'construction_mgmt', roleKey: 'construction_mgmt',
        stageId: String(index.stages[0].id), stageOrdinal: 1,
      });
      if (r.effect !== 'hidden') {
        return { ok: false, refusals: [assertion('not_hidden', `A role with no grants got ${r.effect}.`)] };
      }
      return /deny by default/i.test(r.note) ? { ok: true } : { ok: false, refusals: [assertion(
        'floor_not_explained',
        `It said "${r.note}" rather than naming the floor. An empty panel is not an answer.`)] };
    },
  },
  {
    id: 'p4-sealed-sensitive', klass: 'RESOLVER (sealed)', mode: 'allow',
    what: 'A sensitive field is not readable because somebody was granted its tab',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const index = buildIndex(db, v);
      const sensitive = index.resources.find(r => r.is_sensitive === true);
      if (!sensitive) return { ok: false, refusals: [assertion('setup', 'Nothing is marked sensitive.')] };
      const stage = index.stages[0];
      const cm = resolve(db, index, String(sensitive.id), {
        scenario: {}, role: 'client_management', roleKey: 'client_management',
        stageId: String(stage.id), stageOrdinal: 1,
      });
      const credit = resolve(db, index, String(sensitive.id), {
        scenario: {}, role: 'credit', roleKey: 'credit',
        stageId: String(stage.id), stageOrdinal: 1,
      });
      if (cm.effect !== 'hidden') {
        return { ok: false, refusals: [assertion('seal_leaks',
          `Client Management gets ${cm.effect} on ${String(sensitive.label)} — inherited from a grant above it. Sealing exists to stop exactly that.`)] };
      }
      if (credit.effect !== 'edit') {
        return { ok: false, refusals: [assertion('seal_too_tight',
          `Credit gets ${credit.effect} on ${String(sensitive.label)} despite an explicit grant.`)] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p4-stage-axis', klass: 'RESOLVER (both axes)', mode: 'allow',
    what: 'A stage-scoped grant beats an unscoped one at that stage and nowhere else',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const index0 = buildIndex(db, v);
      const field = index0.resources.find(r => r.kind === 'field' && String(r.path).includes('.project.'));
      const role = db.rows('roles').find(r => String(r.key) === 'loan_officer');
      const late = index0.stages.find(x => Number(x.ordinal) === 5);
      if (!field || !role || !late) return { ok: false, refusals: [assertion('setup', 'Setup missing.')] };

      const at = (stageOrdinal: number, index = buildIndex(db, v)) => resolve(db, index, String(field.id), {
        scenario: {}, role: 'loan_officer', roleKey: 'loan_officer',
        stageId: String(index.stages.find(x => Number(x.ordinal) === stageOrdinal)?.id ?? ''),
        stageOrdinal,
      });
      const before = at(5);

      const made = db.tx('conformance · a grant scoped to one stage', t => {
        t.insert('permission_grants', {
          workflow_version_id: v, grant_kind: 'field', subject_kind: 'role',
          role_id: role.id, resource_id: field.id, action_id: null,
          stage_id: late.id, stage_scope: 'at', effect: 'edit', effect_rank: 2,
          row_scope: false, is_override: false, exempt_from_stage_downgrade: false,
          priority: 900, subject_specificity: 2, reason: 'conformance',
          is_assumption: false, active: true, created_by: USERS.priya.id,
        });
      });
      if (!made.ok) return made;

      const atFive = at(5), atOne = at(1);
      db.undo();
      if (atFive.effect !== 'edit') {
        return { ok: false, refusals: [assertion('stage_axis_ignored',
          `The stage-scoped grant did not apply at its own stage — got ${atFive.effect}.`)] };
      }
      if (atOne.effect === 'edit' && before.effect !== 'edit') {
        return { ok: false, refusals: [assertion('stage_axis_leaks',
          'A grant scoped to Investor Review applied at Pre-Approval as well. Both axes are supposed to be in the one table, not one of them.')] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p4-policy-test-gates-publish', klass: 'POLICY TESTS', mode: 'allow',
    what: 'Granting a CM the remove action makes the publish refuse, in D-013\u2019s terms',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const before = validate(db, v, { actor: USERS.priya.id, record: false });
      if (before.findings.some(f => f.code === 'policy_test_failed')) {
        return { ok: false, refusals: [assertion('already_failing', 'A policy test is already failing before the case does anything.')] };
      }
      const cm = db.rows('roles').find(r => String(r.key) === 'client_management');
      const action = db.rows('permission_actions').find(a => String(a.key) === 'remove_needs_item');
      const root = db.rows('permission_resources').find(r => String(r.kind) === 'workflow');
      if (!cm || !action || !root) return { ok: false, refusals: [assertion('setup', 'Setup missing.')] };

      const made = db.tx('conformance · let a CM remove a Needs List item', t => {
        t.insert('permission_grants', {
          workflow_version_id: v, grant_kind: 'action', subject_kind: 'role',
          role_id: cm.id, action_id: action.id, resource_id: root.id,
          stage_id: null, stage_scope: 'any', effect: 'allow', effect_rank: 1,
          row_scope: false, is_override: false, exempt_from_stage_downgrade: false,
          priority: 900, subject_specificity: 2, reason: 'conformance',
          is_assumption: false, active: true, created_by: USERS.priya.id,
        });
      });
      if (!made.ok) return made;

      const after = validate(db, v, { actor: USERS.priya.id, record: false });
      const failed = after.findings.find(f => f.code === 'policy_test_failed');
      db.undo();
      if (!failed) {
        return { ok: false, refusals: [assertion('policy_test_did_not_fire',
          'A CM was granted the remove action and no policy test failed. D-013 is a rule the record already settled.')] };
      }
      return after.errors > 0 ? { ok: true } : { ok: false, refusals: [assertion(
        'not_an_error', 'The policy test failed as a warning. A must_pass test refuses the publish.')] };
    },
  },
  {
    id: 'p4-orphan-grant', klass: 'VALIDATOR (orphans)', mode: 'allow',
    what: 'Retiring a role the matrix still names is reported, not silently ignored',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const role = db.rows('roles').find(r => String(r.key) === 'pre_approval_review');
      if (!role) return { ok: false, refusals: [assertion('setup', 'The reviewer role is missing.')] };
      const made = db.tx('conformance · retire a role', t => {
        t.update('roles', db.keyOf('roles', role), { active: false });
      });
      if (!made.ok) return made;
      const out = validate(db, v, { actor: USERS.priya.id, record: false });
      const found = out.findings.find(f => f.code === 'orphan_grant');
      db.undo();
      return found ? { ok: true } : { ok: false, refusals: [assertion('orphan_not_reported',
        'A role was retired while grants still name it, and nothing said so. That is the design\u2019s own second seeded finding.')] };
    },
  },
  {
    id: 'p4-expansion', klass: 'EXPANSION', mode: 'allow',
    what: 'The grants expand to a table keyed by version, and every row names the grant that decided it',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const e = expand(db, v, { actor: USERS.priya.id });
      const rows = db.rows('effective_permissions', { workflow_version_id: v });
      if (rows.length !== e.rows) {
        return { ok: false, refusals: [assertion('not_materialized',
          `The expansion produced ${e.rows} rows and ${rows.length} landed in the view.`)] };
      }
      const undecided = rows.filter(r => !r.decided_by_grant_id);
      if (undecided.length) {
        return { ok: false, refusals: [assertion('row_without_a_reason',
          `${undecided.length} rows do not name the grant that decided them, so "why can I not see this" is not answerable in one query.`)] };
      }
      /* Every stored answer must match what the resolver says now. */
      const index = buildIndex(db, v);
      const sample = rows.filter((_, i) => i % 400 === 0);
      for (const row of sample) {
        const stage = index.stages.find(x => String(x.id) === String(row.stage_id));
        const role = db.rows('roles', { id: row.role_id })[0];
        if (!stage || !role) continue;
        const again = resolve(db, index, String(row.resource_id), {
          scenario: {}, role: String(role.key), roleKey: String(role.key),
          stageId: String(stage.id), stageOrdinal: Number(stage.ordinal),
        });
        if (again.effect !== String(row.effect)) {
          return { ok: false, refusals: [assertion('materialization_disagrees',
            `The view says ${String(row.effect)} where the resolver says ${again.effect}. A stale materialization has to be impossible, not unlikely.`)] };
        }
      }
      const policy = runPolicyTests(db, v);
      void resolveAction;
      return policy.every(p => p.passed) ? { ok: true } : { ok: false, refusals: [assertion(
        'policy_broken_by_expansion', 'A policy test fails against the expanded version.')] };
    },
  },

  /* ── P5 · one condition language ───────────────────────────────────────
     The milestone's claim is that the four gates are rows, that the Processing
     gate can be changed without a release, that a refusal is explained in the
     audience's own wording, and that a dry run shows which clause failed. */
  {
    id: 'p5-gates-are-rows', klass: 'GATES', mode: 'allow',
    what: 'All four gates are rows, each with a condition and a refusal code',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const want = ['processing_gate', 'no_open_findings', 'no_fly_clear', 'investor_approved'];
      const gates = db.rows('gate_definitions', { workflow_version_id: v });
      const missing = want.filter(k => !gates.some(g => String(g.key) === k));
      if (missing.length) {
        return { ok: false, refusals: [assertion('gate_missing', `${missing.join(', ')} are not rows.`)] };
      }
      for (const g of gates) {
        if (!g.condition_id) {
          return { ok: false, refusals: [assertion('gate_without_condition',
            `${String(g.label)} has no condition, so it lets everything through.`)] };
        }
        const nodes = db.rows('condition_nodes', { condition_id: g.condition_id });
        if (nodes.length < 1) {
          return { ok: false, refusals: [assertion('gate_without_clauses',
            `${String(g.label)} has a condition with no clauses.`)] };
        }
      }
      return { ok: true };
    },
  },
  {
    id: 'p5-processing-gate-without-a-release', klass: 'GATES (edited)', mode: 'allow',
    what: 'Deleting a clause changes what the Processing gate refuses, with no code change',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const gate = db.rows('gate_definitions', { workflow_version_id: v }).find(g => String(g.key) === 'processing_gate');
      if (!gate) return { ok: false, refusals: [assertion('setup', 'No Processing gate.')] };
      /* A loan with everything done except the appraisal. */
      const values = {
        appraisal_status: 'Requested', transaction_type: 'Purchase',
        escrow_contact_provided: true, guarantor_authorizations_outstanding: 0,
        track_record: 'Complete',
      };
      const before = evaluateGate(db, gate, { scenario: {}, values }, 'staff');
      if (before.passed) return { ok: false, refusals: [assertion('gate_too_loose', 'The gate passed an unpaid appraisal.')] };
      if (!before.refusal.includes('The appraisal is not paid')) {
        return { ok: false, refusals: [assertion('wrong_refusal', `It said: ${before.refusal}`)] };
      }

      const clause = db.rows('condition_nodes', { condition_id: gate.condition_id })
        .find(n => String(n.fail_message) === 'The appraisal is not paid');
      if (!clause) return { ok: false, refusals: [assertion('setup', 'The appraisal clause is not there.')] };
      const cut = db.tx('conformance · drop the appraisal clause', t => {
        for (const m of db.rows('condition_messages').filter(x => String(x.condition_node_id) === String(clause.id))) {
          t.delete('condition_messages', db.keyOf('condition_messages', m));
        }
        t.delete('condition_nodes', db.keyOf('condition_nodes', clause));
      });
      if (!cut.ok) return cut;

      const after = evaluateGate(db, gate, { scenario: {}, values }, 'staff');
      db.undo();
      return after.passed ? { ok: true } : { ok: false, refusals: [assertion(
        'gate_did_not_change',
        `The clause was removed and the gate still refuses: ${after.refusal}. The Processing gate is supposed to be changeable without a release.`)] };
    },
  },
  {
    id: 'p5-audience-wording', klass: 'GATES (wording)', mode: 'allow',
    what: 'The same refusal reads differently to staff and to the borrower, and never leaks',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const gate = db.rows('gate_definitions', { workflow_version_id: v }).find(g => String(g.key) === 'processing_gate');
      if (!gate) return { ok: false, refusals: [assertion('setup', 'No Processing gate.')] };
      const values = {
        appraisal_status: 'Requested', transaction_type: 'Purchase',
        escrow_contact_provided: false, guarantor_authorizations_outstanding: 2,
        track_record: 'No Initial',
      };
      const staff = evaluateGate(db, gate, { scenario: {}, values }, 'staff');
      const borrower = evaluateGate(db, gate, { scenario: {}, values }, 'borrower');
      if (staff.refusal === borrower.refusal) {
        return { ok: false, refusals: [assertion('one_wording_for_everyone',
          'Staff and the borrower were told the same thing. condition_messages exists so that they are not.')] };
      }
      /* The leak: a staff sentence with no borrower wording must contribute
         nothing, not fall back. */
      const staffOnly = 'Track record has not reached Initial';
      if (!staff.refusal.includes(staffOnly)) {
        return { ok: false, refusals: [assertion('staff_wording_missing', `Staff were not told about the track record: ${staff.refusal}`)] };
      }
      if (borrower.refusal.includes(staffOnly)) {
        return { ok: false, refusals: [assertion('internal_language_leaked',
          `"${staffOnly}" was said to the borrower. A clause with no wording for an audience says nothing to them.`)] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p5-ladder-order', klass: 'CONDITIONS (ladders)', mode: 'allow',
    what: 'A ladder compares by position, not alphabetically',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const gate = db.rows('gate_definitions', { workflow_version_id: v }).find(g => String(g.key) === 'processing_gate');
      if (!gate) return { ok: false, refusals: [assertion('setup', 'No Processing gate.')] };
      const base = {
        transaction_type: 'Purchase', escrow_contact_provided: true,
        guarantor_authorizations_outstanding: 0, track_record: 'Complete',
      };
      /* "Received" sorts before "Paid" alphabetically and after it on the
         ladder. Getting this wrong refuses a loan whose appraisal is done. */
      const received = evaluateGate(db, gate, { scenario: {}, values: { ...base, appraisal_status: 'Received' } }, 'staff');
      const invoiced = evaluateGate(db, gate, { scenario: {}, values: { ...base, appraisal_status: 'Invoice Sent' } }, 'staff');
      if (!received.passed) {
        return { ok: false, refusals: [assertion('ladder_compared_as_text',
          '"Received" was treated as less than "Paid" — which is true alphabetically and false on the ladder.')] };
      }
      if (invoiced.passed) {
        return { ok: false, refusals: [assertion('ladder_too_loose',
          '"Invoice Sent" passed a gate that wants at least "Paid".')] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p5-simulation-is-read-only', klass: 'SIMULATOR', mode: 'allow',
    what: 'A dry run records itself and writes nothing else',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const counts = () => Object.fromEntries(
        db.tables.filter(t => t.name !== 'rule_simulations' && t.name !== 'events')
          .map(t => [t.name, db.count(t.name)]),
      );
      const before = counts();
      const out = simulate(db, v, {
        scenario: {}, values: { open_findings: 2, no_fly_matches: 1, no_fly_overrides: 0 },
        stageOrdinal: 4, guarantors: 2, roles: ['credit', 'client_management'], audience: 'staff',
      }, { record: true, actor: USERS.priya.id, label: 'conformance' });
      const after = counts();

      const moved = Object.keys(after).filter(k => after[k] !== before[k]);
      if (moved.length) {
        return { ok: false, refusals: [assertion('simulation_wrote_something',
          `A simulation changed ${moved.join(', ')}. It never writes to loans, never sends and never generates.`)] };
      }
      if (!out.row) return { ok: false, refusals: [assertion('not_recorded', 'The run was not written to rule_simulations.')] };
      const failed = out.gates.filter(g => !g.passed);
      if (!failed.length) return { ok: false, refusals: [assertion('nothing_failed', 'With an open finding and a No Fly match, no gate refused.')] };
      if (!failed.every(g => g.unmet.length)) {
        return { ok: false, refusals: [assertion('no_clause_named',
          'A gate refused without naming which clause failed. "409, naming what is unmet" is the whole requirement.')] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p5-condition-names-a-deleted-field', klass: 'VALIDATOR (conditions)', mode: 'allow',
    what: 'Retiring a field a condition reads is reported before a publish',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const variable = db.rows('condition_variables').find(x => x.field_definition_id);
      if (!variable) return { ok: false, refusals: [assertion('setup', 'No condition reads a field.')] };
      /* The variable points at the PUBLISHED version's field, because
         condition_variables is global and field_definitions is not. The draft's
         copy is the one to retire, found by key — which is the same reason the
         validator matches by key rather than by id. */
      const named = db.rows('field_definitions', { id: variable.field_definition_id })[0];
      const field = db.rows('field_definitions', { workflow_version_id: v })
        .find(f => String(f.key) === String(named?.key ?? variable.key));
      if (!field) return { ok: false, refusals: [assertion('setup', 'The field is not in this draft.')] };
      const made = db.tx('conformance · retire the field a condition reads', t => {
        t.update('field_definitions', db.keyOf('field_definitions', field), { active: false });
      });
      if (!made.ok) return made;
      const out = validate(db, v, { actor: USERS.priya.id, record: false });
      const found = out.findings.find(f => f.code === 'condition_names_deleted_field');
      db.undo();
      return found ? { ok: true } : { ok: false, refusals: [assertion('not_reported',
        'A condition reads a retired field and nothing said so. That is the design\u2019s own example of what the validator has to catch.')] };
    },
  },

  /* ── P6 · the Needs List ───────────────────────────────────────────────
     The one genuinely automatic thing in Phase 1. Three claims: every item
     names the rule that put it there, a rebuild writes a diff a person can
     read, and an item Credit removed with a reason survives the item
     returning. */
  {
    id: 'p6-every-item-names-its-rule', klass: 'NEEDS LIST', mode: 'allow',
    what: 'Every generated item carries the rule, the dial and the value that produced it',
    expect: 'none',
    run: db => {
      const list = db.rows('requirement_lists')[0];
      if (!list) return { ok: false, refusals: [assertion('setup', 'No list.')] };
      const dials = {
        channel: 'Broker', transaction_type: 'C/O', property_type: 'MFR',
        loan_type: 'DSCR', capital_source: 'Churchill', guarantors: 2, global_required: true,
      };
      const g = generate(db, String(list.id), dials);
      if (!g.items.length) return { ok: false, refusals: [assertion('nothing_generated', 'No rule fired at all.')] };

      const silent = g.items.filter(i => !i.reasons.length || i.reasons.some(r => !r.text));
      if (silent.length) {
        return { ok: false, refusals: [assertion('item_cannot_explain_itself',
          `${silent.length} items carry no reason. provenance_text is NOT NULL because a rule that cannot explain itself does not go on a client's list.`)] };
      }
      /* The dial is a link, not a string: a rule with a condition names which
         dimension fired it. */
      const conditional = g.items.filter(i => i.reasons.some(r => r.dimensionKey));
      if (!conditional.length) {
        return { ok: false, refusals: [assertion('no_dial_named',
          'No item says which dial put it there. "Because this is a Purchase" is supposed to be a link.')] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p6-dials-change-the-list', klass: 'NEEDS LIST (dials)', mode: 'allow',
    what: 'Turning one dial changes the list, and the diff says which items and why',
    expect: 'none',
    run: db => {
      const list = db.rows('requirement_lists')[0];
      if (!list) return { ok: false, refusals: [assertion('setup', 'No list.')] };
      const base = {
        channel: 'Direct', transaction_type: 'Purchase', property_type: 'SFR',
        loan_type: 'Bridge', capital_source: 'Fortress', guarantors: 1,
      };
      const purchase = generate(db, String(list.id), base);
      const refi = generate(db, String(list.id), { ...base, transaction_type: 'C/O' });
      if (purchase.items.length === refi.items.length) {
        return { ok: false, refusals: [assertion('dial_did_nothing',
          `Purchase and C/O both produced ${purchase.items.length} items. The Transaction dial is supposed to change the list.`)] };
      }

      const before: Existing[] = purchase.items.map(i => ({
        key: i.key, label: i.label, ordinal: i.ordinal, touched: false,
        submitted: false, manual: false, removedReason: null,
        reasonKeys: i.reasons.map(r => r.ruleKey),
      }));
      const d = rebuild(before, refi.items);
      if (!d.added || !d.retired) {
        return { ok: false, refusals: [assertion('diff_is_not_a_diff',
          `${d.added} added, ${d.retired} retired. Turning Purchase into a refinance should do both.`)] };
      }
      const mute = d.lines.filter(l => !l.explanation);
      if (mute.length) {
        return { ok: false, refusals: [assertion('diff_line_without_an_explanation',
          `${mute.length} diff lines say nothing. CHECK (explanation <> '') exists because that is the failure this table prevents.`)] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p6-work-survives-a-rebuild', klass: 'NEEDS LIST (retention)', mode: 'allow',
    what: 'An item the client has uploaded is retained when no rule asks for it any more',
    expect: 'none',
    run: db => {
      const list = db.rows('requirement_lists')[0];
      if (!list) return { ok: false, refusals: [assertion('setup', 'No list.')] };
      const base = {
        channel: 'Direct', transaction_type: 'C/O', property_type: 'SFR',
        loan_type: 'Bridge', capital_source: 'Fortress', guarantors: 1,
      };
      const refi = generate(db, String(list.id), base);
      const purchase = generate(db, String(list.id), { ...base, transaction_type: 'Purchase' });
      /* Something the refinance asks for and the purchase does not. */
      const dropped = refi.items.find(i => !purchase.items.some(p => p.key === i.key));
      if (!dropped) return { ok: false, refusals: [assertion('setup', 'Nothing is dropped by the change.')] };

      const uploaded: Existing[] = refi.items.map(i => ({
        key: i.key, label: i.label, ordinal: i.ordinal,
        touched: i.key === dropped.key, submitted: i.key === dropped.key,
        manual: false, removedReason: null, reasonKeys: i.reasons.map(r => r.ruleKey),
      }));
      const d = rebuild(uploaded, purchase.items);
      const line = d.lines.find(l => l.key === dropped.key);
      if (!line) return { ok: false, refusals: [assertion('item_vanished', 'The dropped item has no diff line at all.')] };
      if (line.outcome !== 'retained_submitted') {
        return { ok: false, refusals: [assertion('work_lost',
          `${dropped.label} was ${line.outcome} after the client had already uploaded it. items_retained is the count that must never be silently zero.`)] };
      }
      if (d.retained === 0) {
        return { ok: false, refusals: [assertion('retained_is_zero', 'items_retained came back zero on a rebuild that retained something.')] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p6-removal-survives-the-item-returning', klass: 'NEEDS LIST (D-013)', mode: 'allow',
    what: 'An item Credit removed with a reason stays removed when the rule asks again',
    expect: 'none',
    run: db => {
      const list = db.rows('requirement_lists')[0];
      if (!list) return { ok: false, refusals: [assertion('setup', 'No list.')] };
      const dials = {
        channel: 'Direct', transaction_type: 'Purchase', property_type: 'SFR',
        loan_type: 'Bridge', capital_source: 'Fortress', guarantors: 1,
      };
      const g = generate(db, String(list.id), dials);
      const target = g.items[0];
      const before: Existing[] = g.items.map(i => ({
        key: i.key, label: i.label, ordinal: i.ordinal, touched: false, submitted: false,
        manual: false,
        removedReason: i.key === target.key ? 'Already on file from the last loan' : null,
        reasonKeys: i.reasons.map(r => r.ruleKey),
      }));
      /* The same dials: every rule asks for it again. */
      const d = rebuild(before, generate(db, String(list.id), dials).items);
      const line = d.lines.find(l => l.key === target.key);
      if (!line) return { ok: false, refusals: [assertion('no_line', 'The removed item has no diff line.')] };
      if (line.outcome !== 'retained_manual') {
        return { ok: false, refusals: [assertion('removal_forgotten',
          `${target.label} came back as "${line.outcome}". Credit's decision is supposed to survive the rule asking again.`)] };
      }
      if (!line.explanation.includes('Already on file from the last loan')) {
        return { ok: false, refusals: [assertion('reason_forgotten',
          `The item stayed removed and the reason is gone: "${line.explanation}"`)] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p6-no-hard-delete', klass: 'NEEDS LIST (soft only)', mode: 'refuse',
    what: 'A list action that could destroy a row is refused by the schema',
    expect: 'requirement_list_actions_soft_only_check',
    run: db => {
      /* Updating an existing action rather than inserting a new one, so the
         unique key on (list_id, action) does not answer first and mask which
         constraint is actually being tested. */
      const action = db.rows('requirement_list_actions').find(a => String(a.action) === 'remove_item');
      if (!action) return { ok: false, refusals: [assertion('setup', 'No remove_item action.')] };
      return db.tx('conformance · let an action destroy a row', t => {
        t.update('requirement_list_actions', db.keyOf('requirement_list_actions', action), { soft_only: false });
      });
    },
  },

  /* ── P7 · documents and communications ─────────────────────────────────
     The milestone names two: a template referencing a merge variable that does
     not exist fails validation before publish, and the Final Approval email's
     non-standard sender is a row rather than an exception in code. */
  {
    id: 'p7-unresolved-merge-token', klass: 'TEMPLATES', mode: 'allow',
    what: 'A token naming nothing fails validation before the publish',
    expect: 'none',
    run: (db, s) => {
      const v = V(s);
      const template = db.rows('email_templates', { workflow_version_id: v })
        .find(t => String(t.key) === 'kickoff');
      if (!template) return { ok: false, refusals: [assertion('setup', 'No Kick-off template.')] };
      const version = db.rows('email_template_versions', { template_id: template.id })[0];
      if (!version) return { ok: false, refusals: [assertion('setup', 'No version.')] };

      const before = validate(db, v, { actor: USERS.priya.id, record: false });
      if (before.findings.some(f => f.code === 'merge_token_unresolved')) {
        return { ok: false, refusals: [assertion('already_unresolved', 'A token is already unresolved before the case does anything.')] };
      }

      /* Exactly as written, including a typo — that is the point. */
      const made = db.tx('conformance · a token nobody has', t => {
        t.insert('template_merge_refs', {
          template_version_id: version.id, variant_id: null, location: 'body',
          token_text: '{{sponsor_middle_name}}', merge_variable_id: null,
          resolved: false, occurrences: 1, extracted_at: new Date().toISOString(),
        });
      });
      if (!made.ok) return made;

      const after = validate(db, v, { actor: USERS.priya.id, record: false });
      const found = after.findings.find(f => f.code === 'merge_token_unresolved');
      db.undo();
      if (!found) {
        return { ok: false, refusals: [assertion('token_not_caught',
          'A template writes a token nothing resolves to and validation passed. It would render as a blank in somebody\u2019s inbox.')] };
      }
      return after.errors > 0 ? { ok: true } : { ok: false, refusals: [assertion(
        'not_an_error', 'The unresolved token was a warning. A publish is supposed to be refused.')] };
    },
  },
  {
    id: 'p7-sender-is-a-row', klass: 'TEMPLATES (the sender)', mode: 'allow',
    what: 'The non-standard sender of the approval emails is a row, not an exception',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const templates = db.rows('email_templates', { workflow_version_id: v });
      const odd = templates.filter(t => db.rows('template_sender_rules', { template_id: t.id }).length > 0);
      if (!odd.length) {
        return { ok: false, refusals: [assertion('no_sender_rules',
          'No template has a sender rule, so a non-standard sender could only be a branch in code.')] };
      }
      const investor = odd.find(t => String(t.key) === 'investor_submission');
      if (!investor) {
        return { ok: false, refusals: [assertion('final_approval_not_covered',
          'The capital-partner submission has no sender rule. It is the one the record names.')] };
      }
      const rule = db.rows('template_sender_rules', { template_id: investor.id })[0];
      const role = db.rows('roles', { id: rule.role_id })[0];
      if (!role) {
        return { ok: false, refusals: [assertion('sender_names_nothing', 'The sender rule names no role.')] };
      }
      /* And changing it is a row change: no code path reads the template key. */
      const moved = db.tx('conformance · send it as Credit instead', t => {
        const credit = db.rows('roles').find(r => String(r.key) === 'credit');
        t.update('template_sender_rules', db.keyOf('template_sender_rules', rule), { role_id: credit?.id });
      });
      if (!moved.ok) return moved;
      const now = db.rows('template_sender_rules', { template_id: investor.id })[0];
      db.undo();
      return String(now.role_id) !== String(rule.role_id)
        ? { ok: true }
        : { ok: false, refusals: [assertion('sender_did_not_change', 'The sender could not be changed.')] };
    },
  },
  {
    id: 'p7-nothing-is-late', klass: 'COMMS (no SLAs)', mode: 'allow',
    what: 'No schedule sends into an empty week, and every trigger names its anchor',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const schedules = db.rows('schedule_definitions', { workflow_version_id: v });
      if (!schedules.length) return { ok: false, refusals: [assertion('setup', 'No schedule.')] };
      const noisy = schedules.filter(x => x.suppress_when_empty !== true);
      if (noisy.length) {
        return { ok: false, refusals: [assertion('schedule_sends_when_empty',
          'A recurring email sends with nothing outstanding. Nothing outstanding, no email — and no record anywhere that anything was late.')] };
      }
      const endless = schedules.filter(x => !x.stop_event_kind || String(x.stop_event_kind) === 'never');
      if (endless.length) {
        return { ok: false, refusals: [assertion('schedule_never_stops', 'A schedule has no stopping condition.')] };
      }
      const triggers = db.rows('trigger_definitions', { workflow_version_id: v });
      if (triggers.length !== 6) {
        return { ok: false, refusals: [assertion('wrong_trigger_count',
          `${triggers.length} triggers; the record names six, and Q-019 is still open on the definitive list.`)] };
      }
      const anchorless = triggers.filter(t => t.offset_hours === null || t.offset_hours === undefined);
      if (anchorless.length) {
        return { ok: false, refusals: [assertion('trigger_without_an_anchor',
          `${anchorless.length} triggers fire without saying how long after what.`)] };
      }
      /* All six are assumptions until Dan sends the definitive list. */
      if (!triggers.every(t => t.is_assumption === true)) {
        return { ok: false, refusals: [assertion('trigger_not_marked_assumed',
          'A trigger is presented as settled. Dan said he would send the definitive list — Q-019.')] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p7-one-state-two-words', klass: 'LABELS', mode: 'allow',
    what: 'The client reads Under Review where staff read Received',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const labels = db.rows('document_state_labels', { workflow_version_id: v });
      const staff = labels.find(l => String(l.audience) === 'internal' && String(l.state_key) === 'received');
      const client = labels.find(l => String(l.audience) === 'borrower' && String(l.state_key) === 'received');
      if (!staff || !client) {
        return { ok: false, refusals: [assertion('missing_wording', 'One of the two vocabularies is missing for "received".')] };
      }
      if (String(staff.label) === String(client.label)) {
        return { ok: false, refusals: [assertion('one_vocabulary',
          `Both audiences read "${String(staff.label)}". Dan rejected "Received" for the client outright.`)] };
      }
      if (/received/i.test(String(client.label))) {
        return { ok: false, refusals: [assertion('rejected_wording_used',
          `The client is shown "${String(client.label)}" — "why are you sending them a list if you're saying it's already been received?"`)] };
      }
      /* A state hidden from an audience must name what they see instead. */
      const hidden = labels.filter(l => l.visible === false);
      if (!hidden.length) {
        return { ok: false, refusals: [assertion('nothing_hidden',
          'No state is hidden from any audience, so the fallback rule is untested. An internal rejection should not reach the borrower as a rejection.')] };
      }
      const silent = hidden.filter(l => !l.fallback_state_key);
      return silent.length === 0 ? { ok: true } : { ok: false, refusals: [assertion(
        'hidden_without_a_fallback', `${silent.length} hidden states do not say what the audience sees instead.`)] };
    },
  },
  {
    id: 'p7-layers-are-rows', klass: 'REVIEW LAYERS', mode: 'allow',
    what: 'The proposed second internal review is a row, and marked as proposed',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const layers = db.rows('review_layers', { workflow_version_id: v });
      if (layers.length < 4) {
        return { ok: false, refusals: [assertion('layers_missing',
          `${layers.length} review layers. The record has three and the reconciliation proposes a fourth.`)] };
      }
      const proposed = layers.find(l => l.assumed === true);
      if (!proposed) {
        return { ok: false, refusals: [assertion('proposal_presented_as_fact',
          'Every layer is presented as settled. The second internal review is a proposal, and a proposal that looks like a fact is worse than a gap.')] };
      }
      if (proposed.is_optional !== true) {
        return { ok: false, refusals: [assertion('proposal_not_optional',
          'The proposed layer is not marked optional, so every document would have to pass through a review nobody has agreed to.')] };
      }
      /* Every layer has a way forward. */
      for (const l of layers) {
        const outs = db.rows('review_layer_outcomes', { review_layer_id: l.id });
        if (!outs.length) {
          return { ok: false, refusals: [assertion('layer_without_outcomes',
            `${String(l.label)} has no outcomes — a document could enter it and never leave.`)] };
        }
      }
      return { ok: true };
    },
  },

  /* ── P8 · the loan runner ──────────────────────────────────────────────
     The step that makes this a dashboard rather than eleven editors. One loan,
     Credit Review to Funded, entirely through configured transitions. */
  {
    id: 'p8-credit-review-to-funded', klass: 'THE LOAN', mode: 'allow',
    what: 'One loan goes Credit Review to Funded through configured transitions only',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      const made = Loan.createLoan(db, v, {
        loanId: 'l-walk',
        dials: {
          channel: 'Direct', transaction_type: 'Purchase', property_type: 'SFR',
          loan_type: 'Bridge', capital_source: 'Fortress', guarantors: 2,
        },
        values: { appraisal_status: 'Paid', track_record: 'Initial', escrow_contact_provided: true },
        actor: USERS.priya.id,
      });
      if (!made.ok) {
        return { ok: false, refusals: [assertion('create_refused', made.refusals[0]?.sentence ?? 'Refused.')] };
      }
      let loan = Loan.readLoan(db, 'l-walk');
      if (!loan) return { ok: false, refusals: [assertion('no_loan', 'The loan has no binding.')] };
      Loan.buildNeedsList(db, loan, { actor: USERS.priya.id });

      /* The client signs the authorization forms. The Processing gate counts
         them off the Needs List rather than from a field, so the only way to
         satisfy it is to satisfy the items — which is the point. */
      db.tx('conformance · the guarantors sign', t => {
        for (const req of db.rows('loan_requirements', { loan_id: 'l-walk' })) {
          if (!/authorization/i.test(String(req.label_override))) continue;
          t.update('loan_requirements', db.keyOf('loan_requirements', req), {
            submission_state: 'received',
            touched_at: new Date().toISOString(),
            satisfied_at: new Date().toISOString(),
          });
        }
      });

      const facts = { openFindings: 0, noFlyMatches: 0, noFlyOverrides: 0 };
      const taken: string[] = [];
      for (let i = 0; i < 40; i++) {
        loan = Loan.readLoan(db, 'l-walk')!;
        if (String(loan.status?.name) === 'Funded') {
          /* Every leg recorded, and the trigger on loan_status_history means
             every one of them was a move the process defines. */
          return taken.length >= 15
            ? { ok: true }
            : { ok: false, refusals: [assertion('too_few_moves',
                `Reached Funded in ${taken.length} moves. Spreo's process is six stages.`)] };
        }
        const moves = Loan.offeredMoves(db, loan, 'credit', facts);
        const go = Loan.forwardMove(loan, moves);
        if (!go) {
          const gated = moves.find(m => m.state === 'gated');
          return { ok: false, refusals: [assertion('stuck',
            gated
              ? `Stuck at ${String(loan.status?.name)} — ${String(gated.transition.label)} is gated: ${gated.gateResult?.unmet.map(u => u.message).join('; ')}`
              : `Stuck at ${String(loan.status?.name)} with nothing forward.`)] };
        }
        const out = Loan.move(db, loan, go.transition, { actor: USERS.priya.id, roleKey: 'credit', facts });
        if (!out.ok) {
          return { ok: false, refusals: [assertion('move_refused',
            `${String(go.transition.label)} was refused: ${out.message}`)] };
        }
        taken.push(String(go.transition.label));
      }
      return { ok: false, refusals: [assertion('never_funded', `Ran out of moves at ${String(loan.status?.name)}.`)] };
    },
  },
  {
    id: 'p8-processing-gate-refuses', klass: 'THE LOAN (the gate)', mode: 'allow',
    what: 'The Processing gate refuses the move and names the unmet clause',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      Loan.createLoan(db, v, {
        loanId: 'l-gate',
        dials: {
          channel: 'Direct', transaction_type: 'Purchase', property_type: 'SFR',
          loan_type: 'Bridge', capital_source: 'Fortress', guarantors: 1,
        },
        /* Nothing done: every one of the four conditions is unmet. */
        values: { appraisal_status: 'Requested', track_record: 'No Initial', escrow_contact_provided: false },
        actor: USERS.priya.id,
      });
      let loan = Loan.readLoan(db, 'l-gate');
      if (!loan) return { ok: false, refusals: [assertion('no_loan', 'No binding.')] };
      const facts = { openFindings: 0, noFlyMatches: 0, noFlyOverrides: 0 };

      for (let i = 0; i < 20; i++) {
        loan = Loan.readLoan(db, 'l-gate')!;
        const moves = Loan.offeredMoves(db, loan, 'credit', facts);
        const gated = moves.find(m => m.state === 'gated');
        if (gated) {
          const result = gated.gateResult!;
          if (result.code !== 409) {
            return { ok: false, refusals: [assertion('wrong_code', `It refused with ${result.code}; a gate answers 409.`)] };
          }
          if (!result.unmet.length) {
            return { ok: false, refusals: [assertion('nothing_named',
              'The gate refused without naming what is unmet. "409, naming what is unmet" is the whole requirement.')] };
          }
          /* Attempting it anyway is refused, the loan does not move, and the
             attempt is recorded — offering a move only evaluates the gate;
             recording is what pressing it does. */
          const before = String(loan.status?.id);
          const out = Loan.move(db, loan, gated.transition, { actor: USERS.priya.id, roleKey: 'credit', facts });
          const after = Loan.readLoan(db, 'l-gate')!;
          if (out.ok || String(after.status?.id) !== before) {
            return { ok: false, refusals: [assertion('gate_let_it_through', 'The gate refused and the loan moved anyway.')] };
          }
          const evaluations = db.rows('loan_gate_evaluations', { loan_id: 'l-gate' })
            .filter(e => String(e.outcome) === 'refused');
          if (!evaluations.length) {
            return { ok: false, refusals: [assertion('not_recorded',
              'The gate refused and nothing was written to loan_gate_evaluations.')] };
          }
          const recorded = evaluations[0].unmet;
          if (!Array.isArray(recorded) || !recorded.length) {
            return { ok: false, refusals: [assertion('unmet_not_recorded',
              'The evaluation row records no unmet clauses, so the refusal cannot be explained later.')] };
          }
          return { ok: true };
        }
        const go = Loan.forwardMove(loan, moves);
        if (!go) return { ok: false, refusals: [assertion('never_gated', `No gate was reached; stuck at ${String(loan.status?.name)}.`)] };
        Loan.move(db, loan, go.transition, { actor: USERS.priya.id, roleKey: 'credit', facts });
      }
      return { ok: false, refusals: [assertion('never_gated', 'The Processing gate was never reached.')] };
    },
  },
  {
    id: 'p8-role-changes-everything', klass: 'THE LOAN (acting as)', mode: 'allow',
    what: 'Switching role changes the visible fields and the offered actions at once',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      Loan.createLoan(db, v, {
        loanId: 'l-role',
        dials: {
          channel: 'Direct', transaction_type: 'Purchase', property_type: 'SFR',
          loan_type: 'Bridge', capital_source: 'Fortress', guarantors: 1,
        },
        actor: USERS.priya.id,
      });
      const loan = Loan.readLoan(db, 'l-role');
      if (!loan) return { ok: false, refusals: [assertion('no_loan', 'No binding.')] };
      const index = Loan.buildIndex(db, v);

      /* Fields, not groups. The group decides whether a field is on the
         screen; the matrix decides what the role may do with it, and until the
         two meet, switching role changes the buttons and not the fields. */
      const seenBy = (roleKey: string): { fields: number; editable: number } => {
        const form = renderForm(db, v, {
          scenario: loan.dials, values: loan.values, role: roleKey,
          stageOrdinal: loan.stage ? Number(loan.stage.ordinal) : 1, guarantors: 1,
        });
        const effects = Loan.fieldEffects(db, index, loan, roleKey);
        const onScreen = form.flatMap(t => t.groups).filter(g => g.visible).flatMap(g => g.fields)
          .filter(f => f.visible);
        return {
          fields: onScreen.filter(f => (effects.get(String(f.field.id))?.effect ?? 'hidden') !== 'hidden').length,
          editable: onScreen.filter(f => ['edit', 'required'].includes(effects.get(String(f.field.id))?.effect ?? '')).length,
        };
      };
      const credit = seenBy('credit');
      const lo = seenBy('loan_officer');
      const portal = seenBy('guarantor_portal');
      if (credit.fields === 0) return { ok: false, refusals: [assertion('credit_sees_nothing', 'Credit sees no fields at all.')] };
      if (credit.editable === 0) return { ok: false, refusals: [assertion('credit_cannot_edit', 'Credit can edit nothing.')] };
      if (lo.editable >= credit.editable) {
        return { ok: false, refusals: [assertion('roles_look_the_same',
          `Credit may edit ${credit.editable} fields and the loan officer ${lo.editable}. 05-roles.md gives the loan officer read, not edit.`)] };
      }
      if (portal.fields >= credit.fields) {
        return { ok: false, refusals: [assertion('portal_sees_too_much',
          `The guarantor portal sees ${portal.fields} fields and Credit ${credit.fields}.`)] };
      }

      /* And the actions. D-013 is the one the record settles outright. */
      const creditMay = Loan.mayDo(db, index, 'remove_needs_item', loan, 'credit');
      const cmMay = Loan.mayDo(db, index, 'remove_needs_item', loan, 'client_management');
      if (!creditMay.allowed) {
        return { ok: false, refusals: [assertion('credit_cannot_remove', `Credit cannot remove an item: ${creditMay.why}`)] };
      }
      if (cmMay.allowed) {
        return { ok: false, refusals: [assertion('cm_can_remove',
          'A client manager may remove a Needs List item. D-013 settles that they may not.')] };
      }
      if (cmMay.renderControl !== false) {
        return { ok: false, refusals: [assertion('button_still_shown',
          'A client manager is shown the Remove button and refused on press. Dan asked for the button to go — "I don\u2019t want a button… it\u2019s distracting."')] };
      }
      if (!cmMay.hint) {
        return { ok: false, refusals: [assertion('no_way_forward',
          'The button is gone and nothing says what to do instead. D-013 asked for the button to go; it did not ask for the person to be stuck.')] };
      }
      return { ok: true };
    },
  },
  {
    id: 'p8-overlay-blocks-every-move', klass: 'THE LOAN (On-Hold)', mode: 'allow',
    what: 'On-Hold blocks every move across every stage, and the loan keeps its status',
    expect: 'none',
    run: (db, s) => {
      const v = P(s);
      Loan.createLoan(db, v, {
        loanId: 'l-hold',
        dials: {
          channel: 'Direct', transaction_type: 'Purchase', property_type: 'SFR',
          loan_type: 'Bridge', capital_source: 'Fortress', guarantors: 1,
        },
        actor: USERS.priya.id,
      });
      let loan = Loan.readLoan(db, 'l-hold');
      if (!loan) return { ok: false, refusals: [assertion('no_loan', 'No binding.')] };
      const facts = { openFindings: 0, noFlyMatches: 0, noFlyOverrides: 0 };
      const before = Loan.offeredMoves(db, loan, 'credit', facts).filter(m => m.state === 'allowed').length;
      if (!before) return { ok: false, refusals: [assertion('setup', 'Nothing was offered to start with.')] };

      const overlay = db.rows('workflow_overlay_states', { workflow_version_id: v })[0];
      const held = db.tx('conformance · put it on hold', t => {
        t.insert('loan_overlay_states', {
          loan_id: 'l-hold', overlay_state_id: overlay.id,
          started_at: new Date().toISOString(), started_by: USERS.priya.id,
          start_reason: 'conformance',
          stage_id_at_start: loan!.stage?.id ?? null,
          status_id_at_start: loan!.status?.id ?? null, correlation_id: null,
        });
      });
      if (!held.ok) return held;

      loan = Loan.readLoan(db, 'l-hold')!;
      const after = Loan.offeredMoves(db, loan, 'credit', facts);
      if (after.some(m => m.state === 'allowed')) {
        return { ok: false, refusals: [assertion('overlay_leaks',
          'On-Hold is set and a move is still offered. It blocks transitions across every stage.')] };
      }
      /* And the loan keeps whatever status it had underneath. */
      const status = Loan.readLoan(db, 'l-hold')!.status;
      return status && String(status.name) === 'Credit Review'
        ? { ok: true }
        : { ok: false, refusals: [assertion('status_lost',
            `The loan is on hold and its status reads ${String(status?.name)}. An overlay is carried across the process, not instead of it.`)] };
    },
  },

  /* ── The relation itself ───────────────────────────────────────────────── */
  {
    id: 'view-write', klass: 'RELATION (a view)', mode: 'refuse',
    what: 'Insert a row into effective_permissions, which is a materialized view',
    expect: 'effective_permissions_is_a_view',
    run: db => db.tx('conformance', t => {
      t.insert('effective_permissions', { workflow_version_id: uuid(), effect: 'edit' });
    }),
  },
  {
    id: 'unknown-column', klass: 'COLUMN', mode: 'refuse',
    what: 'Give a stage a colour — a column the design does not have',
    expect: 'stages_column',
    run: (db, s) => db.tx('conformance', t => {
      t.insert('stages', { workflow_version_id: V(s), key: 'colourful', name: 'Colourful', ordinal: 96, colour: 'teal' });
    }),
  },

  /* ── P9 · publishing, and moving loans that are already running ────────── */
  {
    id: 'p9-publish', klass: 'PUBLISH', mode: 'allow',
    what: 'Publishing writes the snapshot, retires the version it supersedes, and moves no loan',
    expect: 'none',
    run: (db, s) => {
      const before = db.rows('loan_workflow_bindings')
        .filter(b => b.is_current === true && String(b.workflow_version_id) === P(s)).length;
      const out = publishVersion(db, V(s), { actor: USERS.priya.id });
      if (!out.ok) return { ok: false, refusals: [assertion('publish_refused', out.why ?? '')] };
      const draft = db.rows('workflow_versions', { id: V(s) })[0];
      const old = db.rows('workflow_versions', { id: P(s) })[0];
      if (String(draft.status) !== 'published') {
        return { ok: false, refusals: [assertion('not_published', `The version is ${String(draft.status)}.`)] };
      }
      if (String(old.status) !== 'retired') {
        return { ok: false, refusals: [assertion('not_retired', `The old version is ${String(old.status)}.`)] };
      }
      if (!db.rows('config_snapshots', { workflow_version_id: V(s) }).length) {
        return { ok: false, refusals: [assertion('no_snapshot', 'Nothing was written to config_snapshots.')] };
      }
      const after = db.rows('loan_workflow_bindings')
        .filter(b => b.is_current === true && String(b.workflow_version_id) === P(s)).length;
      return before === after
        ? { ok: true }
        : { ok: false, refusals: [assertion('loans_moved', `${before} loans were on the old version and ${after} are now — publishing moved a loan.`)] };
    },
  },
  {
    id: 'p9-publish-needs-validation', klass: 'PUBLISH (the gate)', mode: 'refuse',
    what: 'A version reaches published without a validation run behind it',
    expect: 'workflow_versions_check',
    run: (db, s) => db.tx('conformance · publish by hand', t => {
      t.update('workflow_versions', V(s), {
        status: 'published',
        published_at: new Date().toISOString(),
        published_by: USERS.priya.id,
        last_validation_id: null,
      });
    }),
  },
  {
    id: 'p9-migration-target-draft', klass: 'MIGRATION (the target)', mode: 'refuse',
    what: 'A migration is planned onto a draft, which no loan can be moved to',
    expect: 'version_migrations_migration_target_published',
    run: (db, s) => db.tx('conformance · migrate onto a draft', t => {
      t.insert('version_migrations', {
        from_version_id: P(s), to_version_id: V(s),
        name: 'onto a draft', reason: 'conformance', status: 'draft',
        opt_in: true, candidate_count: 0, mappable_count: 0, blocked_count: 0,
        migrated_count: 0, created_by: USERS.priya.id, created_at: new Date().toISOString(),
      });
    }),
  },
  {
    id: 'p9-migration-self', klass: 'MIGRATION (nowhere)', mode: 'refuse',
    what: 'A migration from a version to itself',
    expect: 'version_migrations_check',
    run: (db, s) => db.tx('conformance · migrate to itself', t => {
      t.insert('version_migrations', {
        from_version_id: P(s), to_version_id: P(s),
        name: 'nowhere', reason: 'conformance', status: 'draft',
        opt_in: true, candidate_count: 0, mappable_count: 0, blocked_count: 0,
        migrated_count: 0, created_by: USERS.priya.id, created_at: new Date().toISOString(),
      });
    }),
  },
  {
    id: 'p9-migration-opt-in-hard-true', klass: 'MIGRATION (opt-in)', mode: 'refuse',
    what: 'A migration that does not ask each loan — opt_in is a CHECK, not a setting',
    expect: 'version_migrations_opt_in_check',
    run: (db, s) => db.tx('conformance · switch opting-in off', t => {
      t.insert('version_migrations', {
        from_version_id: P(s), to_version_id: uuid(), name: 'no asking',
        reason: 'conformance', status: 'draft', opt_in: false,
        candidate_count: 0, mappable_count: 0, blocked_count: 0, migrated_count: 0,
        created_by: USERS.priya.id, created_at: new Date().toISOString(),
      });
    }),
  },
  {
    id: 'p9-block-needs-a-reason', klass: 'MIGRATION (the report)', mode: 'refuse',
    what: 'A blocking map row with no note — a report nobody can act on',
    expect: 'version_migration_map_check1',
    setup: (db, s, ctx) => {
      publishVersion(db, V(s), { actor: USERS.priya.id });
      const plan = planMigration(db, {
        from: P(s), to: V(s), reason: 'conformance', actor: USERS.priya.id,
      });
      ctx.migration = String(plan.migration?.id ?? '');
    },
    run: (db, _s, ctx) => db.tx('conformance · block with no reason', t => {
      t.insert('version_migration_map', {
        migration_id: ctx.migration, object_kind: 'status',
        from_key: 'gone.away', from_id: null, to_key: null, to_id: null,
        disposition: 'block', note: null, auto_generated: false,
      });
    }),
  },
  {
    id: 'p9-nothing-moves-unasked', klass: 'MIGRATION (nobody asked)', mode: 'refuse',
    what: 'A loan is marked as moved without anybody opting it in',
    expect: 'version_migration_loans_check1',
    setup: (db, s, ctx) => {
      publishVersion(db, V(s), { actor: USERS.priya.id });
      const plan = planMigration(db, {
        from: P(s), to: V(s), reason: 'conformance', actor: USERS.priya.id,
      });
      ctx.migration = String(plan.migration?.id ?? '');
      dryRun(db, ctx.migration, { actor: USERS.priya.id });
      const row = db.rows('version_migration_loans', { migration_id: ctx.migration })
        .find(r => String(r.eligibility) === 'mappable');
      ctx.row = row ? db.keyOf('version_migration_loans', row) : '';
    },
    run: (db, _s, ctx) => db.tx('conformance · move it anyway', t => {
      t.update('version_migration_loans', ctx.row, {
        applied_at: new Date().toISOString(), applied_by: USERS.priya.id,
      });
    }),
  },
  {
    id: 'p9-ready-needs-a-dry-run', klass: 'MIGRATION (ready)', mode: 'refuse',
    what: 'A migration is marked applicable before anybody has worked out what it would do',
    expect: 'version_migrations_check1',
    setup: (db, s, ctx) => {
      publishVersion(db, V(s), { actor: USERS.priya.id });
      const plan = planMigration(db, {
        from: P(s), to: V(s), reason: 'conformance', actor: USERS.priya.id,
      });
      ctx.migration = String(plan.migration?.id ?? '');
    },
    run: (db, _s, ctx) => db.tx('conformance · ready without a dry run', t => {
      t.update('version_migrations', ctx.migration, { status: 'ready' });
    }),
  },
  {
    id: 'p9-blocked-loan-named', klass: 'MIGRATION (the number read)', mode: 'allow',
    what: 'A loan standing on a status the new version removed is refused, by name and with the reason',
    expect: 'none',
    run: (db, s) => {
      /* Remove the one status a loan is standing on. Nothing else points at it,
         which is the only reason the kernel allows it to go at all. */
      const target = db.rows('statuses', { workflow_version_id: V(s) })
        .find(x => String(x.key) === 'investor_review.items_requested');
      if (!target) return { ok: false, refusals: [assertion('setup', 'That status is not in the draft.')] };
      const gone = db.tx('conformance · remove Items Requested', t => {
        for (const tr of t.rows('status_transitions', { workflow_version_id: V(s) })) {
          if (String(tr.from_status_id) === String(target.id) || String(tr.to_status_id) === String(target.id)) {
            t.delete('status_transitions', db.keyOf('status_transitions', tr));
          }
        }
        t.delete('statuses', db.keyOf('statuses', target));
      });
      if (!gone.ok) return { ok: false, refusals: gone.refusals };

      const published = publishVersion(db, V(s), { actor: USERS.priya.id });
      if (!published.ok) return { ok: false, refusals: [assertion('publish', published.why ?? '')] };

      const plan = planMigration(db, {
        from: P(s), to: V(s), reason: 'Items Requested was removed', actor: USERS.priya.id,
      });
      const id = String(plan.migration?.id ?? '');
      const report = dryRun(db, id, { actor: USERS.priya.id });
      if (report.counts.blocked !== 1) {
        return { ok: false, refusals: [assertion(
          'wrong_count', `${report.counts.blocked} loans were blocked; exactly one stands on the removed status.`,
        )] };
      }
      const stuck = report.verdicts.find(v => v.eligibility === 'blocked')!;
      if (!stuck.blockedBy.length || !stuck.blockedBy[0].note.includes('no status with this key')) {
        return { ok: false, refusals: [assertion('no_reason', 'The blocked loan carries no reason.')] };
      }
      const stored = db.rows('version_migration_loans', { migration_id: id, loan_id: stuck.loanId })[0];
      if (!stored?.blocked_by) {
        return { ok: false, refusals: [assertion('not_recorded', 'blocked_by was not written.')] };
      }

      /* And the rest come across, each one asked for by name. */
      markReady(db, id, { actor: USERS.priya.id });
      for (const v of report.verdicts.filter(v => v.eligibility === 'mappable')) {
        optIn(db, id, v.loanId, { actor: USERS.priya.id });
      }
      const applied = applyMigration(db, id, { actor: USERS.priya.id });
      if (applied.moved.length !== report.counts.mappable) {
        return { ok: false, refusals: [assertion(
          'not_moved', `${applied.moved.length} of ${report.counts.mappable} moved: ${applied.skipped.map(x => x.why).join('; ')}`,
        )] };
      }
      const left = db.rows('loan_workflow_bindings')
        .find(b => b.is_current === true && String(b.loan_id) === stuck.loanId);
      return String(left?.workflow_version_id) === P(s)
        ? { ok: true }
        : { ok: false, refusals: [assertion('blocked_moved', 'The blocked loan was moved anyway.')] };
    },
  },
  {
    id: 'p9-migrated-is-not-movement', klass: 'MIGRATION (the history)', mode: 'allow',
    what: 'A migrated loan closes its leg as migrated, not advanced, and names no transition',
    expect: 'none',
    run: (db, s) => {
      publishVersion(db, V(s), { actor: USERS.priya.id });
      const plan = planMigration(db, { from: P(s), to: V(s), reason: 'conformance', actor: USERS.priya.id });
      const id = String(plan.migration?.id ?? '');
      const report = dryRun(db, id, { actor: USERS.priya.id });
      const one = report.verdicts.find(v => v.eligibility === 'mappable');
      if (!one) return { ok: false, refusals: [assertion('setup', 'Nothing could move.')] };
      optIn(db, id, one.loanId, { actor: USERS.priya.id });
      const applied = applyMigration(db, id, { actor: USERS.priya.id });
      if (!applied.moved.includes(one.loanId)) {
        return { ok: false, refusals: [assertion('not_moved', applied.skipped.map(x => x.why).join('; '))] };
      }
      const closed = db.rows('loan_stage_instances', { loan_id: one.loanId })
        .filter(x => String(x.exit_reason) === 'migrated');
      if (closed.length !== 1) {
        return { ok: false, refusals: [assertion('exit_reason', `${closed.length} legs closed as migrated.`)] };
      }
      const move = db.rows('loan_status_history', { loan_id: one.loanId })
        .filter(h => String(h.cause) === 'migrated');
      if (move.length !== 1 || move[0].status_transition_id) {
        return { ok: false, refusals: [assertion(
          'transition_named', 'A migration named a transition, which spans two versions and cannot exist.',
        )] };
      }
      const old = db.rows('loan_workflow_bindings', { loan_id: one.loanId })
        .find(b => String(b.workflow_version_id) === P(s));
      return old && old.is_current === false && old.superseded_by_id
        ? { ok: true }
        : { ok: false, refusals: [assertion('binding', 'The old binding was overwritten rather than superseded.')] };
    },
  },
  {
    id: 'p9-rollback-needs-a-move', klass: 'MIGRATION (putting one back)', mode: 'refuse',
    what: 'A loan is rolled back that never moved',
    expect: 'version_migration_loans_check2',
    setup: (db, s, ctx) => {
      publishVersion(db, V(s), { actor: USERS.priya.id });
      const plan = planMigration(db, { from: P(s), to: V(s), reason: 'conformance', actor: USERS.priya.id });
      ctx.migration = String(plan.migration?.id ?? '');
      dryRun(db, ctx.migration, { actor: USERS.priya.id });
      const row = db.rows('version_migration_loans', { migration_id: ctx.migration })[0];
      ctx.row = row ? db.keyOf('version_migration_loans', row) : '';
    },
    run: (db, _s, ctx) => db.tx('conformance · roll back what never moved', t => {
      t.update('version_migration_loans', ctx.row, {
        rolled_back_at: new Date().toISOString(), rollback_reason: 'conformance',
      });
    }),
  },
  {
    id: 'p9-preview-writes-nothing', klass: 'MIGRATION (the preview)', mode: 'allow',
    what: 'Asking what a draft would do to the loans in flight stores nothing at all',
    expect: 'none',
    run: (db, s) => {
      const before = countAll(db);
      const out = previewAgainst(db, P(s), V(s));
      if (!out.counts.candidates) {
        return { ok: false, refusals: [assertion('no_loans', 'No loans are in flight to preview.')] };
      }
      const after = countAll(db);
      return before === after
        ? { ok: true }
        : { ok: false, refusals: [assertion('wrote', `The preview wrote ${after - before} rows.`)] };
    },
  },
  {
    id: 'p9-rollback-restores', klass: 'MIGRATION (putting one back)', mode: 'allow',
    what: 'A loan put back is on its old version again, and both bindings are kept',
    expect: 'none',
    run: (db, s) => {
      publishVersion(db, V(s), { actor: USERS.priya.id });
      const plan = planMigration(db, { from: P(s), to: V(s), reason: 'conformance', actor: USERS.priya.id });
      const id = String(plan.migration?.id ?? '');
      const report = dryRun(db, id, { actor: USERS.priya.id });
      const one = report.verdicts.find(v => v.eligibility === 'mappable');
      if (!one) return { ok: false, refusals: [assertion('setup', 'Nothing could move.')] };
      optIn(db, id, one.loanId, { actor: USERS.priya.id });
      applyMigration(db, id, { actor: USERS.priya.id });
      const back = rollbackLoan(db, id, one.loanId, {
        actor: USERS.priya.id, reason: 'The client manager asked for it back',
      });
      if (!back.ok) return { ok: false, refusals: [assertion('rollback', back.why ?? '')] };
      const now = db.rows('loan_workflow_bindings', { loan_id: one.loanId }).find(b => b.is_current === true);
      const all = db.rows('loan_workflow_bindings', { loan_id: one.loanId }).length;
      return String(now?.workflow_version_id) === P(s) && all === 3
        ? { ok: true }
        : { ok: false, refusals: [assertion(
            'not_back', `On v${String(db.rows('workflow_versions', { id: now?.workflow_version_id })[0]?.version)}, ${all} bindings kept — three are expected.`,
          )] };
    },
  },
];

export interface Report {
  results: CaseResult[];
  passed: number;
  failed: number;
  ms: number;
  /** Rows the refused cases left behind, together. Must be zero. */
  leaked: number;
  /** Rows the allowed cases committed, as they are meant to. */
  committed: number;
}

/** Runs on a throwaway store, so it never touches the one on screen. */
export function runConformance(): Report {
  const t0 = performance.now();
  const db = createDb();
  const s = seed(db);
  const results: CaseResult[] = [];

  /* Every case starts from the same store.

     They did not, and it cost two false failures: the deferred-unique case
     swaps two stages' ordinals and commits, so every case after it ran against
     a process whose first stage was Pre-Processing. Case order was deciding
     outcomes invisibly, which is the one thing a suite must not do. */
  const pristine = db.snapshot();

  for (const c of CASES) {
    db.restore(pristine);
    const ctx: Ctx = {};
    try { c.setup?.(db, s, ctx); } catch { /* the attempt will report it */ }
    const started = performance.now();
    const before = countAll(db);
    let out: Attempt;
    try { out = c.run(db, s, ctx); }
    catch (e) {
      results.push({
        ...c, passed: false, got: [`threw: ${e instanceof Error ? e.message : String(e)}`],
        sentence: '', ddl: '', ms: performance.now() - started, delta: countAll(db) - before,
      });
      continue;
    }
    const refusals = out.ok ? [] : out.refusals;
    const got = refusals.map(r => r.constraint);
    const delta = countAll(db) - before;
    /* A refused case must be refused by the constraint it names AND must leave
       the store exactly as it found it. Half-applying a refused transaction is
       the failure mode this whole design exists to prevent, so it is asserted
       per case rather than summed at the end. */
    const passed = c.mode === 'allow'
      ? out.ok
      : !out.ok && got.includes(c.expect) && delta === 0;
    const hit = refusals.find(r => r.constraint === c.expect) ?? refusals[0];
    results.push({
      ...c, passed, got, delta,
      sentence: hit?.sentence ?? '', ddl: hit?.ddl ?? '',
      ms: performance.now() - started,
    });
  }

  db.restore(pristine);
  return {
    results,
    passed: results.filter(r => r.passed).length,
    failed: results.filter(r => !r.passed).length,
    ms: performance.now() - t0,
    leaked: results.filter(r => r.mode === 'refuse').reduce((n, r) => n + r.delta, 0),
    committed: results.filter(r => r.mode === 'allow').reduce((n, r) => n + r.delta, 0),
  };
}

function countAll(db: Db): number {
  let n = 0;
  for (const t of db.tables) n += db.count(t.name);
  return n;
}
