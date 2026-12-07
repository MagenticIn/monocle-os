/* Spreo's process, as rows.
   Everything here comes from design.ts, which is the design document's own
   source. Nothing is invented to make a screen look full: where the record is
   silent the row is absent, and where the record disagrees with itself the
   disagreement is recorded rather than resolved — see `findings` below.

   The seed goes through db.tx() like every other write. It is refused by the
   same constraints as anything else, which is the point: if Spreo's own process
   cannot be stored, the design is wrong and this is where we find out. */

import type { Db } from '../db/kernel.ts';
import { contentHash, hash, snapshotOf } from '../engine/hash.ts';
import { copyVersion, relinkVersion } from '../engine/clone.ts';
import { seedFormDetail } from './forms.ts';
import { seedRuleLanguage } from './rules.ts';
import { seedNeeds } from './needs.ts';
import { seedComms } from './comms.ts';
import { validate } from '../engine/validator.ts';
import { seedLoansInFlight, LOANS_IN_FLIGHT } from './loans.ts';
import type { Refusal } from '../db/types.ts';
import {
  ACTIONS, ADDONS, DIMS, FIELDS_RAW, GRANTS, GROUPS,
  ROLES, STAGES, TABS, TRANSITIONS, WORKFLOWS,
} from './design.ts';

/* The people. `users` is a Phase 1 table, so it is stubbed rather than seeded —
   the design's foreign keys point at it and would otherwise go unenforced. */
export const USERS = {
  priya: { id: 'u-priya', name: 'Priya', role: 'Admin', capabilities: ['read', 'edit', 'publish', 'migrate'] },
  sam: { id: 'u-sam', name: 'Sam', role: 'Admin', capabilities: ['read', 'edit'] },
  dan: { id: 'u-dan', name: 'Dan', role: 'Credit', capabilities: ['read'] },
} as const;

/* A store saved by an earlier build is not discarded quietly: it is kept out,
   the fresh seed runs, and the Overview says what happened.

   Which build it came from is not a constant anybody has to remember to bump —
   that was tried and forgotten within the hour, and the cost was half a day
   chasing a bug that had already been fixed. It is a fingerprint of the seed as
   freshly produced: the row count of every table, and the content hash of the
   two versions it writes. A person's own edits do not move it, because it is
   taken from a clean seed rather than from the store on screen. */
export function fingerprint(s: SeedResult, db: Db): string {
  const shape = Object.entries(s.counts).sort(([a], [b]) => a.localeCompare(b))
    .map(([t, n]) => `${t}:${n}`).join(',');
  return hash([
    shape,
    contentHash(db, s.publishedVersionId),
    contentHash(db, s.draftVersionId),
  ].join('|')).slice(0, 12);
}

/* Two loans, so that "a loan created before the publish still resolves against
   the version it started on" is something you can look at rather than take on
   trust. `loans` is a Phase 1 table, so these are stubs. */
/** The loans in flight, for anything that needs to name one. Seeded by
    `./loans.ts`, which also gives each one a history and a place to stand. */
export const LOANS = LOANS_IN_FLIGHT;

/* Assertions in the client's own terms. The design names four; three of them
   are rules the record already settled, and the fourth is the one Dan was most
   direct about. */
const POLICY_TESTS: {
  key: string; name: string; roles: string[]; principal: string;
  resource?: string; action?: string; expect: string; code?: number;
  fixture?: Record<string, unknown>; src: string;
}[] = [
  {
    key: 'cm_cannot_remove_item',
    name: 'A client manager cannot remove a Needs List item',
    roles: ['client_management'], principal: 'cm_of_loan',
    action: 'remove_needs_item', expect: 'deny', code: 403,
    src: 'D-013 — "I don\u2019t want a button\u2026 it\u2019s distracting." A CM gets 403',
  },
  {
    key: 'buy_rate_credit_only',
    name: 'Only Credit sees the Buy Rate',
    roles: ['client_management'], principal: 'cm_of_loan',
    resource: 'buy_rate', expect: 'hidden', code: 404,
    src: '05-roles.md — the Buy Rate is a restricted field',
  },
  {
    key: 'no_approve_with_open_finding',
    name: 'Nothing approves while a finding is open',
    roles: ['internal_underwrite'], principal: 'in_queue',
    action: 'approve_review', expect: 'allow', code: 409,
    fixture: { open_findings: 1 },
    src: '05-roles.md — the gate answers 409, naming what is unmet',
  },
  {
    key: 'guarantor_sees_own_items_only',
    name: 'A guarantor sees only their own borrower-facing items',
    roles: ['guarantor_portal'], principal: 'guarantor_1',
    resource: 'buy_rate', expect: 'hidden', code: 404,
    src: '05-roles.md — the portal shows only this guarantor\u2019s own record',
  },
];

/* Investor Review's two dead ends, and the way out of each. Both are readings
   rather than records: what the flowchart implies, not what it states. */
const ASSUMED_ROUTES: [string, string, string][] = [
  ['Feedback Requested', 'In Review', 'The feedback is answered'],
  ['Conditionally Approved', 'Approved', 'The conditions are cleared'],
];

/* One Send, as rows. The design describes it as one action with four effects;
   holding them as rows is what lets the fourth be added without a release. */
const EFFECTS: [string, string, string][] = [
  ['generate_document', 'loi_package', 'D-011 — One Send generates the LOI package'],
  ['send_email', 'loi_issued', '06-communications.md — the LOI goes out with it'],
  ['order_vendor', 'appraisal', 'D-011 — and orders the appraisal in the same action'],
  ['regenerate_needs_list', 'needs_list', '01-the-process.md — the Needs List is produced at LOI'],
];

/** What the seed could not resolve, and why. Shown on the Workflows screen. */
export interface Finding { about: string; says: string[]; seeded: string; question?: string }

export interface SeedResult {
  ms: number;
  rows: number;
  refusals: Refusal[];
  publishedVersionId: string;
  draftVersionId: string;
  findings: Finding[];
  /** Counts per table, for the Schema browser. */
  counts: Record<string, number>;
}

/* ── The surfaces, from the design's own admin_surfaces list ────────────────── */

const SURFACES: [string, string, string, string][] = [
  ['workflow_builder', 'Workflows', 'edit', 'Definitions, versions, and the selector that decides which loan runs which'],
  ['stage_editor', 'Stage machine', 'edit', 'Stages, statuses, transitions, effects, branches, overlays'],
  ['field_catalogue', 'Field catalogue', 'edit', 'Every field — type, storage, option set, validation'],
  ['form_builder', 'Tabs & groups', 'edit', 'The tab strip and the groups inside each tab'],
  ['permission_matrix', 'Permission matrix', 'edit', 'The role × field × stage grid'],
  ['rule_builder', 'Rules & gates', 'edit', 'The condition language, the four gates, override policies'],
  ['permutation_editor', 'Permutations', 'edit', 'The dials a loan can be set to, and their value lists'],
  ['requirement_catalogue', 'Requirements', 'edit', 'Everything Spreo can ask for, and the rules that put each item on a list'],
  ['label_vocabulary', 'Label vocabulary', 'edit', 'One state, two words — what staff call it and what the client is shown'],
  ['template_editor', 'Templates', 'edit', 'Documents, merge variables, emails, recipients, triggers'],
  ['simulator', 'Simulator', 'read', 'Dry runs — a made-up loan, a role, and what it would resolve to'],
  ['publish_console', 'Publish console', 'publish', 'Validate, diff against live, publish, migrate loans in flight'],
];

/* ── Seed ──────────────────────────────────────────────────────────────────── */

export function seed(db: Db): SeedResult {
  const t0 = performance.now();
  const refusals: Refusal[] = [];
  const findings: Finding[] = [];
  const collect = (r: { ok: boolean; refusals?: Refusal[] }): void => {
    if (!r.ok && r.refusals) refusals.push(...r.refusals);
  };

  /* Phase 1 tables the design's keys point at. Ten of them, found by the audit
     in scripts/extract.ts rather than guessed at. */
  for (const table of db.catalogue.audit.phase1Refs) {
    if (table === 'users') for (const u of Object.values(USERS)) db.stub('users', u.id);
    else db.stub(table, `${table}-1`);
  }
  for (const u of Object.values(USERS)) db.stub('users', u.id);
  for (const l of LOANS) db.stub('loans', l.id);

  const ids = {
    def: new Map<string, string>(),
    version: new Map<string, string>(),
    stage: new Map<string, string>(),
    status: new Map<string, string>(),
    tab: new Map<string, string>(),
    group: new Map<string, string>(),
    field: new Map<string, string>(),
    role: new Map<string, string>(),
    resource: new Map<string, string>(),
    action: new Map<string, string>(),
    dim: new Map<string, string>(),
    selector: new Map<string, string>(),
    condition: new Map<string, string>(),
    variable: new Map<string, string>(),
    optionSet: new Map<string, string>(),
    computed: new Map<string, string>(),
    policy: new Map<string, string>(),
    list: new Map<string, string>(),
    requirementType: new Map<string, string>(),
    rule: new Map<string, string>(),
    layer: new Map<string, string>(),
    recipientSelector: new Map<string, string>(),
    commsTemplate: new Map<string, string>(),
    templateVersion: new Map<string, string>(),
    package: new Map<string, string>(),
  };

  /* 1 · The surfaces. Not versioned — the screens themselves are code, and these
         rows exist only so permission_grants can name them. */
  collect(db.as('kernel').tx('seed · admin surfaces', t => {
    SURFACES.forEach(([key, name, capability, description], i) => {
      t.insert('admin_surfaces', {
        key, name, description, capability, ordinal: i + 1, active: true,
        requires_version_status: capability === 'publish' ? 'draft' : null,
      });
    });
  }));

  /* 2 · The five definitions, from the design's own selector examples. */
  collect(db.as(USERS.priya.id).tx('seed · workflow definitions', t => {
    for (const w of WORKFLOWS) {
      const isDefault = Object.keys(w.match).length === 0;
      const row = t.insert('workflow_definitions', {
        key: w.key, name: w.name, description: w.note, is_default: isDefault,
        active: true, source_note: `14-dynamic-workflow.html · ${w.code}`,
        created_by: USERS.priya.id,
      });
      if (row) ids.def.set(w.key, String(row.id));
    }
  }));

  /* 3 · Versions. The default definition gets v1 published and v2 draft —
         the app opens on a draft that is safe to break, as studio/ does.
         Publishing needs a recorded validation run: the CHECK on
         workflow_versions refuses `published` without one, which is Property 3
         of the build plan doing its job on the seed itself. */
  const defaultKey = WORKFLOWS.find(w => Object.keys(w.match).length === 0)!.key;
  let publishedVersionId = '';
  let draftVersionId = '';

  collect(db.as(USERS.priya.id).tx('seed · versions', t => {
    for (const w of WORKFLOWS) {
      const defId = ids.def.get(w.key)!;
      const n = Number(w.version.replace('v', '')) || 1;
      const v = t.insert('workflow_versions', {
        workflow_definition_id: defId, version: n, status: 'draft',
        label: w.note, created_by: USERS.priya.id,
      });
      if (v) ids.version.set(w.key, String(v.id));
    }
  }));

  publishedVersionId = ids.version.get(defaultKey)!;

  /* 4 · The stage machine, the forms, the access rules — all into the version
         that will be published. */
  seedMachine(db, publishedVersionId, ids, collect);
  seedForms(db, publishedVersionId, ids, collect);
  seedAccess(db, publishedVersionId, ids, collect);
  seedPermutations(db, ids, collect);
  seedSelectors(db, ids, collect);
  seedRules(db, publishedVersionId, ids, collect);
  seedRequirements(db, {
    condition: ids.condition, variable: ids.variable, dimension: ids.dim,
    list: ids.list, requirementType: ids.requirementType, rule: ids.rule,
    status: ids.status,
  }, collect, publishedVersionId);
  /* Documents and communications point at the layers, the templates and the
     requirement types, so they come after the Needs List. */
  seedComms(db, publishedVersionId, {
    role: ids.role, stage: ids.stage, status: ids.status, field: ids.field,
    condition: ids.condition, requirementType: ids.requirementType,
    layer: ids.layer, selector: ids.recipientSelector, template: ids.commsTemplate,
    templateVersion: ids.templateVersion, package: ids.package,
  }, collect, USERS.priya.id);

  /* Last, because it points at almost everything above it: option sets and
     computed fields at the fields, conditions at the fields and at the same
     table the gates use. */
  seedFormDetail(db, publishedVersionId, {
    field: ids.field, group: ids.group, tab: ids.tab, stage: ids.stage,
    condition: ids.condition, variable: ids.variable,
    optionSet: ids.optionSet, computed: ids.computed,
  }, collect, USERS.priya.id);

  /* 5 · Validate and publish. The validator itself is P2; what P0 establishes is
         that the gate exists and that nothing reaches `published` around it. */
  /* Validate, snapshot, publish — in that order and in one transaction.
     The order is not a preference: config_snapshots carries draft_only_write
     like every other config table, so the snapshot has to be written while the
     version is still a draft. Which is precisely the design's own instruction —
     "built inside the publish transaction from the rows, never lazily
     afterwards" — enforced rather than remembered. */
  const run = validate(db, publishedVersionId, { trigger: 'pre_publish', actor: USERS.priya.id });
  collect(db.as(USERS.priya.id).tx('seed · snapshot and publish v1', t => {
    if (!run.run) return;
    const snap = snapshotOf(db, publishedVersionId);
    const content = JSON.stringify(snap.content);
    t.insert('config_snapshots', {
      workflow_version_id: publishedVersionId,
      content: snap.content, content_hash: run.contentHash,
      row_counts: snap.rowCounts, byte_size: content.length,
      built_at: new Date().toISOString(), built_by: USERS.priya.id,
    });
    t.update('workflow_versions', publishedVersionId, {
      status: 'published',
      published_at: new Date().toISOString(),
      published_by: USERS.priya.id,
      last_validation_id: run.run.id,
      validated_at: new Date().toISOString(),
      content_hash: run.contentHash,
      effective_from: new Date().toISOString(),
    });
  }));

  /* 6 · Clone v2 as a draft. Copying a version touches every table at once,
         which is exactly the path that produces a cross-version reference if the
         keys are not composite — so the clone is done key-by-key through the
         kernel rather than by a blind row copy. */
  const clone = cloneVersion(db, publishedVersionId, collect);
  draftVersionId = clone;

  /* 7 · Six loans in flight, standing in five different stages. A migration's
         whole question is which of them can move and which cannot, and with
         every loan in the same status there is nothing to tell apart. */
  seedLoansInFlight(db, publishedVersionId, USERS.priya.id, collect);

  /* 8 · The disagreements, recorded. */
  findings.push({
    about: 'How many transitions does Spreo’s process have?',
    says: [
      'The design’s TRANSITIONS array enumerates 24',
      'studio/ reads 28 off the stage-by-stage flowcharts in 02-the-flowchart.md',
      'config_snapshots seeds { stages: 6, statuses: 23, transitions: 41 } for the same version',
    ],
    seeded: `${TRANSITIONS.length} — the design's own array, because that is the only one written as rows`,
    question: 'Q14 · the "back to Internal Approved with a different capital partner" path, and the unnamed rewinds',
  });
  findings.push({
    about: 'How many permutation dimensions are there?',
    says: [
      'The design’s comment says "Six dimensions, ten add-ons"',
      `The arrays hold ${DIMS.length} dimensions and ${ADDONS.length} add-ons`,
    ],
    seeded: `${DIMS.length} dimensions plus Guarantors, which is a count and so has no value list, and ${ADDONS.length} add-ons`,
  });
  findings.push({
    about: 'What does the LOI print that nothing on the loan holds?',
    says: [
      'The design names 28 merge variables for the LOI package',
      '26 of them resolve to a field in Jonathan\u2019s register',
      'Origination fee, LTV and LTC do not — nothing in the 169 fields holds them',
    ],
    seeded: 'The three are seeded as `manual` resolvers and say so, which is what `merge_variables.resolver_kind` is for. A manual variable is typed at generation rather than read',
    question: 'Are they calculated, or are they three fields the register is missing? LTV and LTC read like computed fields',
  });
  findings.push({
    about: 'Which catalogue does an email token resolve against?',
    says: [
      '`merge_variables.template_version_id` points at `document_template_versions`',
      'So the only merge-variable catalogue in the schema belongs to a document',
      'Every email footer carries `{{loan_number}}`, and the LOI\u2019s 28 do not include it',
    ],
    seeded: 'A twenty-ninth variable on the LOI version, marked as an assumption. Without it sixteen templates name a token nothing resolves to',
    question: 'Emails need a merge catalogue of their own, or merge_variables needs to hang off something both kinds of template share',
  });
  findings.push({
    about: 'Which version\u2019s field does a condition variable read?',
    says: [
      '`condition_variables` has no workflow_version_id, and carries UNIQUE (key) \u2014 so it is global',
      'It also carries `field_definition_id`, and `field_definitions` is versioned',
      'So a variable can only point at one version\u2019s field, and every clone reads the original\u2019s',
    ],
    seeded: 'The variable list is shared, as the schema says, and the validator matches a variable to a field by KEY rather than by id \u2014 which is what a real implementation would have to do',
    question: 'The design needs either workflow_version_id on condition_variables or a key-based reference instead of an id. It cannot have both as they stand',
  });
  findings.push({
    about: 'Where does a loan go from Feedback Requested, or from Conditionally Approved?',
    says: [
      'The design\u2019s transition array names no route out of either',
      'Both are in Investor Review, and neither is marked terminal',
      'The validator calls a status that can be entered and never left an error, not a warning',
    ],
    seeded: `${ASSUMED_ROUTES.length} routes, marked ASSUMED in their own source_note — "${ASSUMED_ROUTES.map(r => r[2]).join('" and "')}" — because without them the machine will not publish at all`,
    question: 'Q14 · the same gap as the missing thirteen transitions, at the scale of two rows',
  });
  findings.push({
    about: 'How does a migrated loan get a history row at all?',
    says: [
      '`loan_status_history` CHECKs (cause <> \'migrated\' OR status_transition_id IS NULL)',
      'and keeps "the existing trigger that refuses a (from, to) pair absent from status_transitions, now scoped by workflow_version_id"',
      'A migration\'s pair spans two versions, and a transition belongs to one — so no such row can ever exist',
    ],
    seeded: 'The trigger excepts `cause IN (\'migrated\', \'system\')` — the two the column\'s own note calls "empty for a migration or a system correction, which is how those are told apart from process movement". Without the exception no loan can be migrated at all',
    question: 'The trigger needs a WHEN clause in the DDL, or the CHECK needs to go. As written they contradict each other',
  });
  findings.push({
    about: 'What does a migration map map?',
    says: [
      '`version_migration_map.object_kind` enumerates ten kinds, including requirement_type, role and permutation_value',
      'None of those three tables carries `workflow_version_id`',
      'So none of them can differ between two versions, and a migration can never need to map one',
    ],
    seeded: 'Seven kinds — the seven that are versioned: stage, status, tab, field_group, field, review_layer, email_template',
    question: 'Either the enumeration is aspirational, or three tables are missing a version column. The second reading is the alarming one: a change to the Needs List catalogue takes effect on every loan immediately, with no version and no publish',
  });
  findings.push({
    about: 'How many statuses?',
    says: ['The stage-machine section says twenty', 'The stage list enumerates 23 per-stage rows'],
    seeded: '23 — In Review appears in both review stages and is two rows, not one',
  });

  const counts: Record<string, number> = {};
  let rows = 0;
  for (const t of db.tables) {
    const n = db.count(t.name);
    if (n) { counts[t.name] = n; rows += n; }
  }

  return {
    ms: performance.now() - t0, rows, refusals,
    publishedVersionId, draftVersionId, findings, counts,
  };
}

type Collect = (r: { ok: boolean; refusals?: Refusal[] }) => void;

/* ── The stage machine ─────────────────────────────────────────────────────── */

function seedMachine(
  db: Db, v: string,
  ids: { stage: Map<string, string>; status: Map<string, string>; role: Map<string, string> },
  collect: Collect,
): void {
  collect(db.as(USERS.priya.id).tx('seed · stages and statuses', t => {
    for (const s of STAGES) {
      const row = t.insert('stages', {
        workflow_version_id: v, key: s.key, name: s.name, short_name: s.name,
        ordinal: s.ord, is_pipeline_visible: true,
        source_note: '01-the-process.md Part 1',
      });
      if (!row) continue;
      ids.stage.set(s.key, String(row.id));

      s.statuses.forEach((name, i) => {
        /* A status key is scoped to its stage, not global — In Review exists in
           both review stages and is two rows. */
        const key = `${s.key}.${slug(name)}`;
        const terminal = name === 'Not Pre-Approved' || name === 'Funded';
        const status = t.insert('statuses', {
          workflow_version_id: v, stage_id: row.id, key, name, ordinal: i + 1,
          /* One entry status per stage, not one for the whole process: a loan
             arriving at a stage has to have somewhere to land, and the
             validator treats a stage without one as an error. */
          is_entry: i === 0,
          is_terminal: terminal,
          is_repeatable: !terminal && (s.key === 'internal_review' || s.key === 'investor_review'),
          source_note: '14-dynamic-workflow.html · stage list',
        });
        if (status) ids.status.set(`${s.key}|${name}`, String(status.id));
      });
    }
  }));

  collect(db.as(USERS.priya.id).tx('seed · transitions', t => {
    /* How a loan starts. The design's array has no such row, but
       status_transitions.from_status_id is nullable in three of its own CHECK
       constraints precisely for this, and the record is clear that a loan
       begins at Credit Review. */
    const firstStatus = ids.status.get('pre_approval|Credit Review');
    if (firstStatus) {
      t.insert('status_transitions', {
        workflow_version_id: v, key: 'create',
        from_status_id: null, to_status_id: firstStatus,
        label: 'Create the loan', verb: 'Create', trigger_kind: 'manual',
        is_loop_back: false, allows_override: false, ordinal: 0, active: true,
        source_note: '04-process-steps.md §1 — a loan begins at Credit Review',
      });
    }

    /* A status name is scoped to its stage — In Review exists in both review
       stages — so resolving one needs to know which stage is meant.

       `to` is always in the transition's own stage. `from` is not: the FIRST
       transition listed for a stage is the move INTO it, so its `from` comes
       from an earlier stage, and every one after it is a move within the stage.
       Reading it any other way makes "Approved → In Review" a loop inside
       Investor Review, and then three statuses have no way out. */
    const stagesSeen = new Set<string>();
    TRANSITIONS.forEach(([stage, from, to, trigger, gate, note, owner], i) => {
      const entersStage = !stagesSeen.has(stage);
      stagesSeen.add(stage);
      const fromId = entersStage
        ? findStatusBefore(ids.status, from, stage) ?? findStatus(ids.status, from, stage)
        : findStatus(ids.status, from, stage);
      const toId = findStatus(ids.status, to, stage);
      if (!toId) return;
      const kind = triggerKind(trigger);
      t.insert('status_transitions', {
        workflow_version_id: v,
        /* Scoped to the stage, because a status key is: "In Review → Items
           Requested" exists in both review stages and is two routes, not one.
           A global key here collides, which is how we found out. */
        key: `${stage}.${slug(from)}__${slug(to)}`,
        from_status_id: fromId, to_status_id: toId,
        label: `${from} → ${to}`, verb: to,
        trigger_kind: kind,
        trigger_ref: kind === 'system' ? note : null,
        is_loop_back: false, allows_override: false,
        refusal_message: gate ? `Refused — the ${gate.replace(/_/g, ' ')} is not met` : null,
        ordinal: i + 1, active: true,
        source_note: `02-the-flowchart.md · ${stage} · ${owner}`,
      });
    });
  }));

  /* Three routes the design's transition array does not name, without which
     the machine will not publish: two statuses could be entered and never left.
     They are seeded as assumptions and say so in their own source_note, and the
     gap is recorded as a finding — this is a smaller instance of the same thing
     the 24/28/41 disagreement is about. */
  collect(db.as(USERS.priya.id).tx('seed · the routes the array leaves out', t => {
    for (const [fromName, toName, label] of ASSUMED_ROUTES) {
      const from = ids.status.get(`investor_review|${fromName}`);
      const to = ids.status.get(`investor_review|${toName}`);
      if (!from || !to) continue;
      t.insert('status_transitions', {
        workflow_version_id: v, key: `investor_review.${slug(fromName)}__${slug(toName)}`,
        from_status_id: from, to_status_id: to,
        label, verb: toName, trigger_kind: 'manual',
        is_loop_back: false, allows_override: false, ordinal: 90, active: true,
        source_note: 'ASSUMED — the design\u2019s transition array leaves this status with no way out. Q14',
      });
    }
  }));

  /* The four effects of One Send, on the transition that issues the LOI.
     D-011: one action generates the LOI package AND orders the appraisal. */
  collect(db.as(USERS.priya.id).tx('seed · One Send effects', t => {
    const loi = db.rows('status_transitions', { workflow_version_id: v })
      .find(x => String(x.key).endsWith('pre_approved__loi_issued'));
    if (!loi) return;
    EFFECTS.forEach(([kind, target, note], i) => {
      t.insert('workflow_effects', {
        workflow_version_id: v, anchor_kind: 'transition', transition_id: loi.id,
        stage_id: null, branch_id: null, ordinal: i + 1,
        effect_kind: kind, target_key: target, target_id: null,
        params: {}, run_mode: kind === 'set_field' ? 'in_transaction' : 'outbox',
        is_required: true, active: true, source_note: note,
      });
    });
  }));

  /* On-Hold is an overlay across every stage, not a status inside one. */
  collect(db.as(USERS.priya.id).tx('seed · On-Hold overlay', t => {
    t.insert('workflow_overlay_states', {
      workflow_version_id: v, key: 'on_hold', name: 'On-Hold',
      pipeline_position: 'rightmost', blocks_transitions: true,
      requires_reason_to_set: true, requires_reason_to_clear: false,
      ordinal: 1, active: true,
      source_note: '00-what-we-are-building.md — On-Hold applies across every stage',
    });
  }));
}

const slug = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** A status name, resolved against whichever stage owns it. */
function findStatus(map: Map<string, string>, name: string, preferStage?: string): string | null {
  if (preferStage) {
    const hit = map.get(`${preferStage}|${name}`);
    if (hit) return hit;
  }
  for (const [k, id] of map) if (k.endsWith(`|${name}`)) return id;
  return null;
}

/** The same name, in the nearest stage BEFORE this one. Nearest, not first:
    Approved exists in both review stages, and a loan reaching Closing came
    from the later of the two. */
function findStatusBefore(map: Map<string, string>, name: string, stageKey: string): string | null {
  const here = STAGES.find(s => s.key === stageKey);
  if (!here) return null;
  const earlier = STAGES.filter(s => s.ord < here.ord).sort((a, b) => b.ord - a.ord);
  for (const s of earlier) {
    const hit = map.get(`${s.key}|${name}`);
    if (hit) return hit;
  }
  return null;
}

function triggerKind(trigger: string): string {
  if (trigger.includes('email sent') || trigger.includes('One Send')) return 'email_sent';
  if (trigger.includes('reply recorded')) return 'reply_recorded';
  if (trigger.includes('system')) return 'system';
  if (trigger.includes('portal')) return 'portal';
  if (trigger.includes('schedule')) return 'schedule';
  return 'manual';
}

/* ── The forms ─────────────────────────────────────────────────────────────── */

function seedForms(
  db: Db, v: string,
  ids: { tab: Map<string, string>; group: Map<string, string>; field: Map<string, string>; stage: Map<string, string> },
  collect: Collect,
): void {
  collect(db.as(USERS.priya.id).tx('seed · tabs', t => {
    for (const tab of TABS) {
      const row = t.insert('tabs', {
        workflow_version_id: v, key: tab.key, label: tab.name, ordinal: tab.ord,
        pinned: tab.ord === 1,
        surface_kind: tab.key === 'workflow' ? 'task_list' : tab.key === 'reporting' || tab.key === 'pulse' ? 'report' : 'record',
        max_access: 'edit',
        is_assumption: false, active: true,
        source_note: tab.added ? '00-what-we-are-building.md §1 · 17 September — new' : '03-scope.md',
      });
      if (row) ids.tab.set(tab.key, String(row.id));
    }
  }));

  collect(db.as(USERS.priya.id).tx('seed · field groups', t => {
    const perTab = new Map<string, number>();
    for (const g of GROUPS) {
      const tabId = ids.tab.get(g.tab);
      if (!tabId) continue;
      const ord = (perTab.get(g.tab) ?? 0) + 1;
      perTab.set(g.tab, ord);
      const stageId = stageByOrdinal(ids.stage, g.stage_from);
      const row = t.insert('field_groups', {
        workflow_version_id: v, tab_id: tabId, key: g.key, label: g.name, ordinal: ord,
        render_mode: g.render, column_count: 2,
        repeat_kind: g.render === 'repeater' ? 'party' : null,
        repeat_party_role: g.render === 'repeater' ? g.key : null,
        stage_from_id: stageId,
        /* D-027: phase gating is applied per group, not per field. */
        hidden_reason: g.cond ? `Shown only when ${g.cond}` : null,
        is_assumption: false, active: true,
        source_note: g.gate === 'or' ? 'D-027 — the condition can stand in for the stage' : '07-data-fields.md',
      });
      if (row) ids.group.set(g.key, String(row.id));
    }
  }));

  collect(db.as(USERS.priya.id).tx('seed · field definitions', t => {
    const perGroup = new Map<string, number>();
    FIELDS_RAW.forEach(f => {
      const [key, label, tab, group, stageFrom, type, extra] = f;
      const groupId = group ? ids.group.get(group) ?? null : null;
      const bucket = group || tab;
      const ord = (perGroup.get(bucket) ?? 0) + 1;
      perGroup.set(bucket, ord);
      const row = t.insert('field_definitions', {
        workflow_version_id: v, key, label, field_group_id: groupId,
        data_type: type === 'computed' ? 'number' : type,
        /* The hinge: a field is a typed column, an overlay value or a formula.
           169 of these exist already, so they are columns unless computed. */
        storage: type === 'computed' ? 'computed' : 'column',
        entity: tab, field: key,
        stage_from_id: stageByOrdinal(ids.stage, stageFrom),
        applies_to_ordinal: extra?.rep ? null : null,
        col_span: 1, sensitivity: 'none', ordinal: ord,
        is_assumption: false, active: true,
        source_note: extra?.note ?? '07-data-fields.md',
      });
      if (row) ids.field.set(key, String(row.id));
    });
  }));
}

function stageByOrdinal(stages: Map<string, string>, ord: number): string | null {
  const s = STAGES.find(x => x.ord === ord);
  return s ? stages.get(s.key) ?? null : null;
}

/* ── Access ────────────────────────────────────────────────────────────────── */

function seedAccess(
  db: Db, v: string,
  ids: {
    def: Map<string, string>; role: Map<string, string>; resource: Map<string, string>;
    action: Map<string, string>; tab: Map<string, string>; group: Map<string, string>;
    field: Map<string, string>; stage: Map<string, string>; condition: Map<string, string>;
    variable: Map<string, string>;
  },
  collect: Collect,
): void {
  collect(db.as(USERS.priya.id).tx('seed · roles', t => {
    ROLES.forEach((r, i) => {
      const row = t.insert('roles', {
        workflow_id: null, key: r.key, name: r.name,
        description: `Row scope: ${r.scope}`,
        role_kind: r.key === 'guarantor_portal' ? 'external' : 'base',
        principal_kind: r.key === 'guarantor_portal' ? 'party' : 'user',
        condition_id: null, rank: i + 1, is_system: false, active: true,
        /* The five roles the 17 September reconciliation adds are the team's
           reading, not the client's confirmation. They say so on screen. */
        is_assumption: Boolean(r.added),
        source_note: r.added ? '00-what-we-are-building.md §2 · 17 September — added' : '05-roles.md',
      });
      if (row) ids.role.set(r.key, String(row.id));
    });
  }));

  /* The resource tree. A grant names a resource, so every tab, group and field
     has one, and `path` is what makes the tree readable in a refusal. */
  collect(db.as(USERS.priya.id).tx('seed · permission resources', t => {
    const root = t.insert('permission_resources', {
      workflow_id: null, parent_id: null, kind: 'workflow', key: 'spreo',
      label: 'Spreo Standard', path: 'spreo', depth: 0,
      resolution_mode: 'inherit', default_effect: 'hidden', is_sensitive: false, active: true,
      source_note: '13-system-design.md Part 3',
    });
    if (!root) return;
    ids.resource.set('all|*', String(root.id));

    for (const s of SURFACES) {
      const r = t.insert('permission_resources', {
        workflow_id: null, parent_id: root.id, kind: 'surface', key: s[0],
        label: s[1], path: `spreo.surface.${s[0]}`, depth: 1,
        resolution_mode: 'inherit', default_effect: 'hidden',
        is_sensitive: s[2] === 'publish' || s[2] === 'migrate', active: true,
        source_note: 'admin_surfaces',
      });
      if (r) ids.resource.set(`surface|${s[0]}`, String(r.id));
    }

    for (const tab of TABS) {
      const r = t.insert('permission_resources', {
        workflow_id: null, parent_id: root.id, kind: 'tab', key: tab.key,
        label: tab.name, path: `spreo.tab.${tab.key}`, depth: 1,
        resolution_mode: 'inherit', default_effect: 'hidden', is_sensitive: false,
        tab_id: ids.tab.get(tab.key) ?? null, active: true, source_note: '03-scope.md',
      });
      if (r) ids.resource.set(`tab|${tab.key}`, String(r.id));
    }
    for (const g of GROUPS) {
      const parent = ids.resource.get(`tab|${g.tab}`);
      if (!parent) continue;
      const r = t.insert('permission_resources', {
        workflow_id: null, parent_id: parent, kind: 'field_group', key: g.key,
        label: g.name, path: `spreo.tab.${g.tab}.${g.key}`, depth: 2,
        resolution_mode: 'inherit', default_effect: 'hidden', is_sensitive: false,
        field_group_id: ids.group.get(g.key) ?? null, active: true, source_note: '07-data-fields.md',
      });
      if (r) ids.resource.set(`group|${g.key}`, String(r.id));
    }
    FIELDS_RAW.forEach(f => {
      const [key, label, tab, group] = f;
      const parent = group ? ids.resource.get(`group|${group}`) : ids.resource.get(`tab|${tab}`);
      if (!parent) return;
      const r = t.insert('permission_resources', {
        workflow_id: null, parent_id: parent, kind: 'field', key,
        label, path: `spreo.tab.${tab}.${group || '_'}.${key}`, depth: group ? 3 : 2,
        resolution_mode: 'inherit', default_effect: 'hidden',
        /* The design names them: "Buy Rate, SSN, the identity document, the
           sponsor credit-risk block". FICO is the credit-risk block. */
        is_sensitive: /^buy_rate$|ssn|fico|identity|credit_risk/i.test(key),
        field_definition_id: ids.field.get(key) ?? null, active: true, source_note: '07-data-fields.md',
      });
      if (r) ids.resource.set(`field|${key}`, String(r.id));
    });
  }));

  collect(db.as(USERS.priya.id).tx('seed · actions', t => {
    for (const a of ACTIONS) {
      const row = t.insert('permission_actions', {
        workflow_id: null, key: a.key, name: a.label, verb: a.key.split('_')[0],
        resource_kind: 'workflow', requires_reason: a.key.startsWith('override'),
        requires_note: false, is_override: a.key.startsWith('override'),
        surfaced_as: 'button', default_effect: 'deny',
        refusal_code: a.gate ? '409' : '403', active: true, source_note: a.src,
      });
      if (row) ids.action.set(a.key, String(row.id));
    }
  }));

  /* The grants. 123 of them, 38 marked as assumptions — which is the stage half
     of the matrix that Dan still owes, and it renders as an assumption until he
     confirms it rather than looking like a fact. */
  collect(db.as(USERS.priya.id).tx('seed · permission grants', t => {
    GRANTS.forEach((g, i) => {
      const resourceKey = g.t === 'all' ? 'all|*' : `${g.t}|${g.k}`;
      const resource = ids.resource.get(resourceKey);
      if (!resource) return;
      const roleId = g.r === '*' ? null : ids.role.get(g.r) ?? null;
      if (g.r !== '*' && !roleId) return;
      const stageId = g.s ? ids.stage.get(g.s) ?? null : null;
      t.insert('permission_grants', {
        workflow_version_id: v, grant_kind: 'field',
        subject_kind: g.r === '*' ? 'any' : 'role',
        role_id: roleId, action_id: null, resource_id: resource,
        stage_id: stageId, stage_scope: stageId ? 'at' : 'any',
        effect: g.e, effect_rank: EFFECT_RANK[g.e] ?? 0,
        row_scope: false, is_override: false, exempt_from_stage_downgrade: false,
        priority: i,
        /* The design generates this one: user 3, role 2, principal_kind 1,
           any 0. A rule about a person beats a rule about their role. How
           narrowly the grant is AIMED is `permission_resources.depth`, which is
           a different axis and already in the tree. */
        subject_specificity: g.r === '*' ? 0 : 2,
        reason: g.src, source_note: g.src,
        is_assumption: Boolean(g.assumed), active: true, created_by: USERS.priya.id,
      });
    });

    for (const a of ACTIONS) {
      const actionId = ids.action.get(a.key);
      if (!actionId) continue;
      for (const roleKey of a.roles) {
        const roleId = ids.role.get(roleKey);
        if (!roleId) continue;
        const stageId = a.stages?.length ? ids.stage.get(a.stages[0]) ?? null : null;
        t.insert('permission_grants', {
          workflow_version_id: v, grant_kind: 'action', subject_kind: 'role',
          role_id: roleId, action_id: actionId,
          resource_id: ids.resource.get('all|*'),
          stage_id: stageId, stage_scope: stageId ? 'at' : 'any',
          effect: 'allow', effect_rank: EFFECT_RANK.allow, priority: 0,
          subject_specificity: 2, reason: a.src, source_note: a.src,
          row_scope: false, is_override: false, exempt_from_stage_downgrade: false,
          is_assumption: false, active: true, created_by: USERS.priya.id,
        });
      }
    }
  }));

  /* The policy tests. Assertions in the client's own terms, so a matrix edit
     that breaks a rule the record already settled cannot reach production.
     `must_pass` is what makes them a gate rather than a report. */
  collect(db.as(USERS.priya.id).tx('seed · permission policy tests', t => {
    for (const test of POLICY_TESTS) {
      t.insert('permission_policy_tests', {
        workflow_id: null, key: test.key, name: test.name,
        principal_role_keys: test.roles, principal_ref: test.principal,
        loan_fixture: test.fixture ?? {},
        resource_key: test.resource ?? null, action_key: test.action ?? null,
        expect_effect: test.expect, expect_refusal_code: test.code ?? null,
        must_pass: true, active: true, source_note: test.src,
      });
    }
  }));

  /* Row scope, as the design holds it: a condition per role, with the WHERE
     fragment in compiled_ast, and row_scope = true on the grant that carries
     it. "The row scope is compiled into the list query's WHERE clause rather
     than filtered after the fact." */
  collect(db.as(USERS.priya.id).tx('seed · row scopes', t => {
    /* A row scope is a condition like any other, so it gets a clause rather
       than only a compiled fragment. Holding just the SQL would mean the studio
       could show the scope and never edit it — and a condition with no clauses
       is always true, which the validator rightly calls out. */
    const SCOPE_CLAUSE: Record<string, { variable: string; label: string; operator: string; value: unknown; type: string }> = {
      own_loans: { variable: 'assigned_to_me', label: 'Assigned to me', operator: 'is_true', value: null, type: 'boolean' },
      queue_only: { variable: 'in_my_queue', label: 'In my review queue', operator: 'is_true', value: null, type: 'boolean' },
      approved_only: { variable: 'investor_approved', label: 'Investor approved', operator: 'is_true', value: null, type: 'boolean' },
      own_items: { variable: 'my_own_items', label: 'My own borrower-facing items', operator: 'is_true', value: null, type: 'boolean' },
    };

    for (const r of ROLES) {
      const roleId = ids.role.get(r.key);
      if (!roleId || r.scope === 'all') continue;
      const clause = SCOPE_CLAUSE[r.scope];
      const condition = t.insert('conditions', {
        workflow_version_id: v, key: `scope_${r.key}`,
        label: `${r.name} — ${r.scope.replace(/_/g, ' ')}`,
        purpose: 'row_scope', severity: 'block', is_system: true,
        validation_state: 'valid', max_nodes: 16, is_assumption: false, active: true,
        compiled_ast: { where: r.scopeSql },
        default_message: `A ${r.name} sees ${r.scope.replace(/_/g, ' ')}.`,
        source_note: `05-roles.md — ${r.scope}`,
        created_by: USERS.priya.id,
      });
      if (!condition) continue;
      if (clause) {
        let variableId = ids.variable.get(clause.variable);
        if (!variableId) {
          const made = t.insert('condition_variables', {
            key: clause.variable, label: clause.label, kind: 'context',
            data_type: clause.type, row_cap: 1000, is_sensitive: false, active: true,
            source_note: `05-roles.md — the ${r.scope.replace(/_/g, ' ')} row scope`,
          });
          if (made) { variableId = String(made.id); ids.variable.set(clause.variable, variableId); }
        }
        const node = t.insert('condition_nodes', {
          condition_id: condition.id, parent_id: null, ordinal: 0,
          node_type: 'compare', variable_id: variableId ?? null,
          operator: clause.operator, value_json: clause.value, negate: false,
          fail_message: `This loan is not ${r.scope.replace(/_/g, ' ')}.`,
          note: r.scopeSql,
        });
        if (node) t.update('conditions', String(condition.id), { root_node_id: node.id });
      }
      ids.condition.set(`scope_${r.key}`, String(condition.id));
      /* Attached to the role's widest grant, which is where a list query would
         pick it up. */
      const widest = db.rows('permission_grants', { workflow_version_id: v })
        .find(g => String(g.role_id) === roleId && String(g.grant_kind) === 'field');
      if (widest) {
        t.update('permission_grants', db.keyOf('permission_grants', widest), {
          condition_id: condition.id, row_scope: true,
        });
      }
    }
  }));

  /* A sealed resource needs a grant of its own or none at all, and the record
     marks these restricted without saying who may edit them. Credit and Admin
     are the reading the team took; both rows say so. */
  collect(db.as(USERS.priya.id).tx('seed · grants on the sensitive fields', t => {
    const sensitive = db.rows('permission_resources').filter(x => x.is_sensitive === true);
    for (const resource of sensitive) {
      for (const roleKey of ['credit', 'admin']) {
        const roleId = ids.role.get(roleKey);
        if (!roleId) continue;
        t.insert('permission_grants', {
          workflow_version_id: v, grant_kind: 'field', subject_kind: 'role',
          role_id: roleId, action_id: null, resource_id: resource.id,
          stage_id: null, stage_scope: 'any', effect: 'edit', effect_rank: EFFECT_RANK.edit,
          row_scope: false, is_override: false, exempt_from_stage_downgrade: false,
          priority: 500, subject_specificity: 2,
          reason: `${String(resource.label)} is restricted; ${roleKey} may edit it`,
          source_note: 'ASSUMED — 05-roles.md marks this field restricted but does not say who may edit it',
          is_assumption: true, active: true, created_by: USERS.priya.id,
        });
      }
    }
  }));

  collect(db.as(USERS.priya.id).tx('seed · user roles', t => {
    for (const [key, u] of Object.entries(USERS)) {
      const roleKey = key === 'dan' ? 'credit' : 'admin';
      const roleId = ids.role.get(roleKey);
      if (!roleId) continue;
      t.insert('user_roles', {
        user_id: u.id, role_id: roleId, role_kind: 'base',
        scope_kind: 'global', scope_id: null, granted_by: USERS.priya.id,
        granted_at: new Date().toISOString(),
        /* No `active` column — a grant is live while revoked_at is null, which
           is what the partial unique index on this table keys off. */
        revoked_at: null, reason: 'seed',
      });
    }
  }));
}

/* The design stores the effect as a number too, "so the resolver can compare
   without a lookup": hidden and deny 0, read 1, edit 2, required 3. */
export const EFFECT_RANK: Record<string, number> = {
  hidden: 0, deny: 0, read: 1, allow: 1, edit: 2, required: 3,
};

/* ── Permutations ──────────────────────────────────────────────────────────── */

function seedPermutations(db: Db, ids: { dim: Map<string, string> }, collect: Collect): void {
  collect(db.as(USERS.priya.id).tx('seed · permutation dimensions', t => {
    DIMS.forEach((d, i) => {
      const row = t.insert('permutation_dimensions', {
        workflow_id: null, key: d.key, label: d.name, kind: 'single_select',
        source: 'captured', capture_tab: 'project', capture_field_key: d.key,
        ordinal: i + 1, active: true, source_note: '00-what-we-are-building.md §3',
      });
      if (!row) return;
      ids.dim.set(d.key, String(row.id));
      d.values.forEach((value, j) => {
        t.insert('permutation_values', {
          dimension_id: row.id, key: slug(value), label: value,
          ordinal: j + 1, is_default: j === 0, active: true,
          source_note: '00-what-we-are-building.md §3',
        });
      });
    });

    /* The sixth dimension. Guarantors is a count, so it has no value list —
       which is why the design's own comment says six and the array holds five. */
    const g = t.insert('permutation_dimensions', {
      workflow_id: null, key: 'guarantors', label: 'Guarantors', kind: 'count',
      source: 'captured', capture_tab: 'sponsor', capture_field_key: 'guarantor_count',
      ordinal: DIMS.length + 1, active: true,
      source_note: '00-what-we-are-building.md §3 — a dimension of its own, with no value list',
      assumption_note: 'The design’s comment says six dimensions; the array lists five. This is the sixth.',
    });
    if (g) ids.dim.set('guarantors', String(g.id));

    ADDONS.forEach((a, i) => {
      const row = t.insert('permutation_dimensions', {
        workflow_id: null, key: a.key, label: a.name, kind: 'flag',
        source: 'captured', parent_dimension_id: ids.dim.get(a.dim) ?? null,
        capture_tab: 'project', capture_field_key: a.key,
        ordinal: 100 + i, active: true,
        source_note: `00-what-we-are-building.md §3 — add-on on ${a.dim}${a.inert ? ', inert' : ''}`,
      });
      if (row) ids.dim.set(a.key, String(row.id));
    });
  }));
}

/* ── Selectors ─────────────────────────────────────────────────────────────── */

/* The design states each definition's rule as a `match` object. Turning it into
   rows loses one special case and gains nothing else: `broker_yn` is not a
   permutation dimension, and the design's own evaluator special-cases it into
   `channel === 'Broker'`. As a term it is just that, with no special case left
   to remember. */
function seedSelectors(
  db: Db,
  ids: { def: Map<string, string>; dim: Map<string, string>; selector: Map<string, string> },
  collect: Collect,
): void {
  collect(db.as(USERS.priya.id).tx('seed · selectors', t => {
    for (const w of WORKFLOWS) {
      const axes = Object.keys(w.match);
      /* The fallback has no selector at all — is_default is what picks it. */
      if (!axes.length) continue;
      const defId = ids.def.get(w.key);
      if (!defId) continue;

      const selector = t.insert('workflow_selectors', {
        workflow_definition_id: defId,
        name: `${w.code} · ${w.name}`,
        priority: 500, specificity: axes.length,
        effective_from: null, effective_to: null, active: true,
        source_note: `14-dynamic-workflow.html · ${w.note}`,
        created_by: USERS.priya.id,
      });
      if (!selector) continue;
      ids.selector.set(w.key, String(selector.id));

      for (const axis of axes) {
        const want = w.match[axis];
        const { key, operator, values } = asTerm(axis, want);
        t.insert('workflow_selector_terms', {
          workflow_selector_id: selector.id,
          axis_key: key,
          permutation_axis_id: ids.dim.get(key) ?? null,
          operator, values, weight: 1,
        });
      }
    }
  }));
}

function asTerm(axis: string, want: unknown): { key: string; operator: string; values: string[] } {
  /* broker_yn is the design's shorthand for the Channel dimension. */
  if (axis === 'broker_yn') {
    return { key: 'channel', operator: want === true ? 'eq' : 'not_in', values: ['Broker'] };
  }
  if (want === true) return { key: axis, operator: 'is_true', values: [] };
  if (want === false) return { key: axis, operator: 'is_false', values: [] };
  if (Array.isArray(want)) return { key: axis, operator: 'in', values: want.map(String) };
  return { key: axis, operator: 'eq', values: [String(want)] };
}

/* ── Rules and gates ───────────────────────────────────────────────────────── */

/* The whole of it lives in seed/rules.ts, because the four gates are the one
   place where a clause has to be written out rather than summarised. */
function seedRules(
  db: Db, v: string,
  ids: {
    condition: Map<string, string>; variable: Map<string, string>;
    stage: Map<string, string>; role: Map<string, string>;
    field: Map<string, string>; policy: Map<string, string>;
  },
  collect: Collect,
): void {
  seedRuleLanguage(db, v, ids, collect, USERS.priya.id);
}

/* ── Requirements ──────────────────────────────────────────────────────────── */

function seedRequirements(
  db: Db,
  ids: {
    condition: Map<string, string>; variable: Map<string, string>;
    dimension: Map<string, string>; list: Map<string, string>;
    requirementType: Map<string, string>; rule: Map<string, string>;
    status: Map<string, string>;
  },
  collect: Collect, v: string,
): void {
  collect(db.as(USERS.priya.id).tx('seed · the Needs List itself', t => {
    const list = t.insert('requirement_lists', {
      workflow_id: null, key: 'needs_list', label: 'Needs List',
      counterparty: 'borrower', release_event_key: 'kickoff_email_sent',
      generated_at_status_id: ids.status.get('pre_approval|LOI Issued') ?? null,
      regenerate_on_change: true, carry_over_enabled: true,
      carry_over_match_key: 'email', default_validity_days: 90,
      settles_on_layer_key: 'third_party', ordinal: 1, active: true,
      source_note: '06-communications.md — built at LOI Issued, released at the Kick-off',
    });
    if (list) ids.list.set('needs_list', String(list.id));
  }));

  seedNeeds(db, v, ids, collect, USERS.priya.id);
}


/* ── Cloning a version ─────────────────────────────────────────────────────── */

/* The path that produces a cross-version reference if the keys are not
   composite: it touches every table at once. The copy itself lives in
   engine/clone.ts, in one place, because it used to live in three. */
function cloneVersion(db: Db, from: string, collect: Collect): string {
  let newId = '';
  const source = db.rows('workflow_versions', { id: from })[0];
  if (!source) return '';

  collect(db.as(USERS.priya.id).tx('clone v1 \u2192 v2 draft', t => {
    const v2 = t.insert('workflow_versions', {
      workflow_definition_id: source.workflow_definition_id,
      version: Number(source.version) + 1, status: 'draft',
      label: 'Draft \u2014 a copy of the published version, safe to break',
      cloned_from_version_id: from, created_by: USERS.priya.id,
    });
    if (!v2) return;
    newId = String(v2.id);
    const map = copyVersion(db, t, from, newId);
    relinkVersion(db, t, map, from);
  }));
  return newId;
}

