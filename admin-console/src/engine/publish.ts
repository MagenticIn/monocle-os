/* Publishing.

   Everything before this step edits a draft nobody is running. This is the step
   that makes a draft the thing loans are created under, and the design states
   what it must do in one sentence each:

     · the validator runs once more against the content as it stands, because a
       pass recorded against an older hash is a pass for a different draft;
     · the snapshot is "built inside the publish transaction from the rows,
       never lazily afterwards";
     · `effective_permissions` is "refreshed inside the transaction that
       publishes a workflow version and at no other time — never on a request
       path";
     · the previous published version is retired, and retirement "never affects
       a loan already bound to it".

   The CHECK on `workflow_versions` is what makes the first of those unskippable
   — status 'published' is refused unless published_at, published_by and
   last_validation_id are all set — so the publish is one update carrying all
   three rather than a sequence that is briefly illegal. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';
import { validate, type ValidationRun } from './validator.ts';
import { snapshotOf } from './hash.ts';
import { expandVersions } from './expander.ts';

export interface PublishResult {
  ok: boolean;
  /** Why it was not published, in a sentence anybody can act on. */
  why: string | null;
  validation: ValidationRun | null;
  published: Row | null;
  retired: Row | null;
  snapshot: { hash: string; bytes: number; tables: number } | null;
  permissions: { rows: number; versions: number; ms: number } | null;
  refusals: { constraint: string; sentence: string }[];
  ms: number;
}

const empty = (why: string): PublishResult => ({
  ok: false, why, validation: null, published: null, retired: null,
  snapshot: null, permissions: null, refusals: [], ms: 0,
});

export function publishVersion(
  db: Db, versionId: string, opts: { actor: string; effectiveFrom?: string },
): PublishResult {
  const t0 = performance.now();
  const version = db.rows('workflow_versions', { id: versionId })[0];
  if (!version) return empty('There is no version with that id.');

  const status = String(version.status);
  if (status === 'published') {
    return empty(`Version ${String(version.version)} is already the published one.`);
  }
  if (status === 'retired') {
    return empty(`Version ${String(version.version)} is retired. A retired version is not published again — clone it to a new draft.`);
  }

  /* 1 · The validator, once more, against the content as it stands now. */
  const validation = validate(db, versionId, { trigger: 'pre_publish', actor: opts.actor });
  if (validation.result === 'fail') {
    return {
      ...empty(
        `${validation.errors} ${validation.errors === 1 ? 'problem' : 'problems'} would stop this publish. ` +
        `An error cannot be waived — fix it, and check again.`,
      ),
      validation, ms: performance.now() - t0,
    };
  }

  /* 2 · The snapshot and the lifecycle, in one transaction. */
  const refusals: { constraint: string; sentence: string }[] = [];
  const now = opts.effectiveFrom ?? new Date().toISOString();

  const live = db.rows('workflow_versions', { workflow_definition_id: version.workflow_definition_id })
    .filter(v => v.status === 'published' && String(v.id) !== versionId)
    .sort((a, b) => Number(b.version) - Number(a.version))[0] ?? null;

  const snap = snapshotOf(db, versionId);
  const content = JSON.stringify(snap.content);

  const out = db.as(opts.actor).tx(`Publish version ${String(version.version)}`, t => {
    t.insert('config_snapshots', {
      workflow_version_id: versionId,
      content: snap.content,
      content_hash: validation.contentHash,
      row_counts: snap.rowCounts,
      byte_size: content.length,
      built_at: now, built_by: opts.actor,
    });

    /* One update: status and the three columns the CHECK demands, together.
       content_hash goes in the same write because `version_lifecycle` freezes
       it the moment the status is no longer draft — and it reads the row as it
       was BEFORE this update, which is what makes this legal and a second
       update illegal. */
    t.update('workflow_versions', versionId, {
      status: 'published',
      published_at: now,
      published_by: opts.actor,
      last_validation_id: validation.run ? validation.run.id : null,
      validated_at: now,
      content_hash: validation.contentHash,
      effective_from: now,
      updated_at: now,
    });

    if (live) {
      t.update('workflow_versions', db.keyOf('workflow_versions', live), {
        status: 'retired',
        retired_at: now,
        retired_by: opts.actor,
        retire_reason: `Superseded by version ${String(version.version)}`,
      });
    }
  });

  if (!out.ok) {
    refusals.push(...out.refusals.map(r => ({ constraint: r.constraint, sentence: r.sentence })));
    return {
      ...empty(out.refusals[0]?.sentence ?? 'The publish was refused.'),
      validation, refusals, ms: performance.now() - t0,
    };
  }

  /* 3 · The view. Every version a loan can still be running is rebuilt, not
         only the new one — `effective_permissions` is one view over all of
         them, and a loan on the version just retired still reads from it. */
  const bound = [...new Set(
    db.rows('loan_workflow_bindings')
      .filter(b => b.is_current === true)
      .map(b => String(b.workflow_version_id)),
  )];
  const permissions = expandVersions(db, [versionId, ...bound], { actor: opts.actor });

  return {
    ok: true, why: null, validation,
    published: db.rows('workflow_versions', { id: versionId })[0] ?? null,
    retired: live ? db.rows('workflow_versions', { id: live.id })[0] ?? null : null,
    snapshot: {
      hash: validation.contentHash, bytes: content.length,
      tables: Object.keys(snap.rowCounts).length,
    },
    permissions,
    refusals, ms: performance.now() - t0,
  };
}

/* ── Starting the next draft ───────────────────────────────────────────────── */

/** After a publish there is nothing editable. The console offers the next draft
    straight away, because the alternative is a screen where every control is
    disabled and no way to find out why. Cloning is P1's; this only names it. */
export function nextVersionNumber(db: Db, definitionId: string): number {
  const all = db.rows('workflow_versions', { workflow_definition_id: definitionId });
  return all.reduce((n, v) => Math.max(n, Number(v.version)), 0) + 1;
}
