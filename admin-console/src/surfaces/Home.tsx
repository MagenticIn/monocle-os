/* The overview.

   The console used to open on a page of counts — 101 tables, 803 constraints,
   5,057 rows. All true, and none of it answers the question somebody actually
   arrives with, which is *what is this process, and is anything wrong with it?*

   So it opens on the journey a loan takes, and on the things waiting for a
   decision. Everything else is one click away. */

import { useMemo } from 'react';
import { useApp, useCanSee } from '../lib/hooks.ts';
import { validate, RULES } from '../engine/validator.ts';
import { diffVersions } from '../engine/diff.ts';
import type { Row } from '../db/types.ts';

export function Home({ go }: { go(v: string): void }) {
  const { db, version, versionId, seeded } = useApp();
  const canSee = useCanSee();
  /* Sam is an Admin without publish. Nothing on this page offers a way in. */
  const canPublish = canSee('publish_console');

  const current = db.rows('workflow_versions', { id: versionId })[0];
  const definition = current
    ? db.rows('workflow_definitions', { id: current.workflow_definition_id })[0]
    : undefined;
  const live = current
    ? db.rows('workflow_versions', { workflow_definition_id: current.workflow_definition_id })
      .filter(v => v.status === 'published')
      .sort((a, b) => Number(b.version) - Number(a.version))[0]
    : undefined;

  const stages = useMemo(
    () => db.rows('stages', { workflow_version_id: versionId })
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal)),
    [db, version, versionId],
  );
  const statuses = useMemo(
    () => db.rows('statuses', { workflow_version_id: versionId }),
    [db, version, versionId],
  );
  const check = useMemo(
    () => validate(db, versionId, { actor: 'u-priya', record: false }),
    [db, version, versionId],
  );
  const drift = useMemo(
    () => (live && current && String(live.id) !== String(current.id)
      ? diffVersions(db, String(live.id), String(current.id)) : null),
    [db, version, live, current],
  );

  /* An assumption is a row somebody chose because nobody had said. They are
     marked in the data rather than in a document, which is the only reason a
     count like this can be true at all. */
  const assumed = useMemo(() => {
    const by: { table: string; n: number; of: number }[] = [];
    for (const t of db.tables) {
      if (!t.columns.some(c => c.name === 'is_assumption' || c.name === 'assumed')) continue;
      const rows = db.rows(t.name);
      const n = rows.filter(r => r.is_assumption === true || r.assumed === true).length;
      if (n) by.push({ table: t.name, n, of: rows.length });
    }
    by.sort((a, b) => b.n - a.n);
    return { total: by.reduce((t, x) => t + x.n, 0), by };
  }, [db, version]);

  /* Thirty-six warnings is not thirty-six problems. Grouped by the rule that
     raised them, it is usually four or five things said several times. */
  const groups = useMemo(() => {
    const about = new Map(RULES.map(r => [r.code, r.about]));
    const counts = new Map<string, number>();
    for (const f of check.findings) {
      if (f.severity !== 'warning') continue;
      counts.set(f.code, (counts.get(f.code) ?? 0) + 1);
    }
    const all = [...counts].sort((a, b) => b[1] - a[1])
      .map(([code, n]) => `${n} ${WHY[code] ?? about.get(code) ?? code}`);
    return all.length > 3
      ? [...all.slice(0, 3), `and ${all.length - 3} other kinds`]
      : all;
  }, [check]);

  /* Loans bound to a version that is no longer the live one. Publishing never
     moves a loan, so this number only ever goes down deliberately. */
  const stranded = useMemo(() => {
    if (!live) return 0;
    return db.rows('loan_workflow_bindings')
      .filter(b => b.is_current === true && String(b.workflow_version_id) !== String(live.id)).length;
  }, [db, version, live]);

  const errors = check.findings.filter(f => f.severity === 'error');
  const warnings = check.findings.filter(f => f.severity === 'warning');
  const draft = current?.status === 'draft';

  return (
    <div className="home">
      <div className="home-head">
        <div>
          <h1>{String(definition?.name ?? 'The process')}</h1>
          <p className="purpose">
            {draft
              ? <>You are editing <strong>version {String(current?.version)}</strong>, a draft. Nothing you change here reaches a loan until you publish it.</>
              : <>You are looking at <strong>version {String(current?.version)}</strong>, which is {String(current?.status)}. It cannot be changed — clone it to a draft first.</>}
          </p>
        </div>
        <div className="home-actions">
          <button className="btn primary" onClick={() => go('loan')}>Try it on a loan</button>
          {draft && canPublish && (
            <button className="btn" onClick={() => go('publish')}>Check and publish</button>
          )}
        </div>
      </div>

      {/* ── The journey ───────────────────────────────────────────────────── */}
      <h2 className="home-h2">How a loan moves</h2>
      <p className="home-sub">
        Six stages. Click one to change what happens in it.
      </p>
      <div className="journey">
        {stages.map((stage, i) => {
          const mine = statuses.filter(s => String(s.stage_id) === String(stage.id))
            .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
          return (
            <button className="jstage" key={String(stage.id)} onClick={() => go('machine')}>
              <span className="jn">{i + 1}</span>
              <strong>{String(stage.name)}</strong>
              <span className="jstat">
                {mine.slice(0, 4).map(s => String(s.name)).join(' · ')}
                {mine.length > 4 && ` · +${mine.length - 4}`}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── What needs a decision ─────────────────────────────────────────── */}
      <h2 className="home-h2">What needs a decision</h2>
      <p className="home-sub">
        Nothing here is an error in the software. Each one is a question about the process
        that somebody has to answer.
      </p>

      <div className="attn">
        <Attention
          tone={errors.length ? 'bad' : 'good'}
          count={errors.length}
          title={errors.length ? 'Problems that would stop a publish' : 'Nothing is broken'}
          body={errors.length
            ? errors.slice(0, 3).map(f => f.message)
            : ['Every stage can be reached, every field resolves, and every rule points at something that exists.']}
          action={errors.length && canPublish ? { label: 'Open the checker', view: 'publish' } : null}
          go={go}
        />
        <Attention
          tone={warnings.length ? 'warn' : 'good'}
          count={warnings.length}
          title={warnings.length ? 'Questions about the process' : 'No open questions'}
          body={groups}
          action={warnings.length && canPublish ? { label: 'See all of them', view: 'publish' } : null}
          go={go}
        />
        <Attention
          tone={assumed.total ? 'warn' : 'good'}
          count={assumed.total}
          title="Things nobody has confirmed"
          body={[
            ...assumed.by.slice(0, 3).map(x => `${x.n} of the ${x.of} ${PLAIN[x.table] ?? x.table}`),
            `Each one is marked wherever it appears, so nobody mistakes it for a decision${
              seeded.findings.length ? `. ${seeded.findings.length} more came out of the record itself` : ''}.`,
          ]}
          action={{ label: 'What was assumed, and why', view: 'audit' }}
          go={go}
        />
        <Attention
          tone={stranded > 0 ? 'warn' : 'good'}
          count={stranded}
          title={stranded ? 'Loans on an older version' : 'Every loan is on the live version'}
          body={stranded
            ? [`${stranded} loan${stranded === 1 ? ' is' : 's are'} still running a version that is no longer live. Publishing never moves a loan — moving one is a decision somebody makes per loan.`]
            : ['Nothing is running a version that has been superseded.']}
          action={stranded ? { label: 'See what would happen to them', view: 'migrate' } : null}
          go={go}
        />
        <Attention
          tone={drift && drift.tables.length ? 'info' : 'good'}
          count={drift ? drift.added + drift.changed + drift.removed : 0}
          title={drift && drift.tables.length ? 'Changes waiting to go live' : 'Nothing waiting'}
          body={drift && drift.tables.length
            ? [`${drift.added} added, ${drift.changed} changed, ${drift.removed} removed since version ${String(live?.version)}.`]
            : ['This draft is identical to what is live.']}
          action={drift && drift.tables.length
            ? { label: canPublish ? 'Review and publish' : 'See what changed', view: canPublish ? 'publish' : 'versions' }
            : null}
          go={go}
        />
      </div>

      {/* ── Common tasks ──────────────────────────────────────────────────── */}
      <h2 className="home-h2">Things people usually want to do</h2>
      <div className="tasks">
        {TASKS.filter(t => canSee(t.surface)).map(t => (
          <button className="task" key={t.label} onClick={() => go(t.view)}>
            <strong>{t.label}</strong>
            <span>{t.hint}</span>
          </button>
        ))}
      </div>

      <p className="home-foot">
        Everything on these screens is stored as data rather than written into the software,
        which is why it can be changed here at all. If you want to see the tables underneath,
        turn the detail level up in the top right.
      </p>
    </div>
  );
}

/* A finding's code is exact and unreadable. These are the same things said the
   way somebody would say them, in the plural, so a count reads as a sentence.
   A code with no entry here falls back to the rule's own description. */
const WHY: Record<string, string> = {
  condition_unused: 'conditions nothing uses',
  option_set_open: 'dropdowns whose choices nobody has written down',
  tab_without_fields: 'tabs with nothing on them',
  definition_without_published_version: 'processes with nothing published to run',
  repeatable_status_not_in_a_cycle: 'steps marked repeatable with no route back',
  clause_without_client_wording: 'refusals the client is never told the reason for',
  selector_without_terms: 'selectors that match every loan',
};

/* The tables that carry assumptions, in the words somebody would use. */
const PLAIN: Record<string, string> = {
  permission_grants: 'rules about who sees what',
  option_sets: 'dropdown lists',
  trigger_definitions: 'things that set an email off',
  notification_rules: 'decisions about who gets told',
  condition_messages: 'refusal messages',
  roles: 'roles',
  review_layers: 'review layers',
  resubmission_routes: 'routes back after a rejection',
  field_validations: 'field checks',
};

const TASKS: { label: string; hint: string; view: string; surface: string }[] = [
  { label: 'Add a field to the loan screen', hint: 'Pick a tab, pick a group, and it appears — no release needed', view: 'forms', surface: 'form_builder' },
  { label: 'Change who can see something', hint: 'For each role, at each stage', view: 'access', surface: 'permission_matrix' },
  { label: 'Ask the borrower for something new', hint: 'And say which loans have to provide it', view: 'needs', surface: 'requirement_catalogue' },
  { label: 'Change what an email says', hint: 'Or who it goes to, or who it comes from', view: 'messages', surface: 'template_editor' },
  { label: 'Change what blocks a loan', hint: 'The four gates, and what each one says when it refuses', view: 'rules', surface: 'rule_builder' },
  { label: 'Add a step to the process', hint: 'A new status, and the moves in and out of it', view: 'machine', surface: 'stage_editor' },
  { label: 'Move loans already running', hint: 'Onto a newer version — one loan at a time, and only where somebody agreed', view: 'migrate', surface: 'publish_console' },
];

function Attention({ tone, count, title, body, action, go }: {
  tone: 'good' | 'warn' | 'bad' | 'info';
  count: number; title: string; body: string[];
  action: { label: string; view: string } | null;
  go(v: string): void;
}) {
  return (
    <div className={`attn-card ${tone}`}>
      <div className="attn-head">
        {count > 0 && <span className="attn-n">{count}</span>}
        <strong>{title}</strong>
      </div>
      <ul>
        {body.filter(Boolean).slice(0, 4).map((b, i) => <li key={i}>{b}</li>)}
      </ul>
      {action && (
        <button className="btn" onClick={() => go(action.view)}>{action.label}</button>
      )}
    </div>
  );
}

export type { Row };
