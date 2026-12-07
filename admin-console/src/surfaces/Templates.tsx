/* Documents & communications — admin_surfaces.key = template_editor.

   Every template, with the tokens it writes marked as they resolve — blue where
   the catalogue has them, red where it does not. `template_merge_refs` stores
   each token "exactly as written, including a typo — that is the point", so a
   template that names a field nobody has is a publish-time error rather than a
   blank in somebody's inbox.

   Three things on this screen are rows precisely because they would otherwise
   be exceptions in code: the **sender** of the two approval emails, the
   **single bcc** in the whole system, and the **Mon/Wed/Fri** cadence of the
   recurring list. None of them is an SLA. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { useCommit, useEditable, EditableText, Field, SealedBanner } from '../lib/edit.tsx';
import { Stat } from './SchemaBrowser.tsx';
import type { Row } from '../db/types.ts';

export function Templates() {
  const { db, version, versionId, user } = useApp();
  const commit = useCommit();
  const { editable, reason } = useEditable();
  const canEdit = editable && user !== 'dan';

  const templates = useMemo(
    () => db.rows('email_templates', { workflow_version_id: versionId })
      .sort((a, b) => String(a.key).localeCompare(String(b.key))),
    [db, version, versionId],
  );
  const documents = useMemo(
    () => db.rows('document_templates', { workflow_version_id: versionId }),
    [db, version, versionId],
  );
  const layers = useMemo(
    () => db.rows('review_layers', { workflow_version_id: versionId })
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal)),
    [db, version, versionId],
  );
  const selectors = useMemo(
    () => new Map(db.rows('recipient_selectors', { workflow_version_id: versionId })
      .map(s => [String(s.id), s])),
    [db, version, versionId],
  );
  const variables = useMemo(
    () => new Map(db.rows('merge_variables').map(m => [String(m.key), m])),
    [db, version],
  );

  const [selected, setSelected] = useState(() => String(templates[0]?.key ?? ''));
  const template = templates.find(t => String(t.key) === selected);
  const docTemplate = documents.find(d => String(d.key) === selected);

  const emailVersion = template
    ? db.rows('email_template_versions', { template_id: template.id })
      .sort((a, b) => Number(b.version) - Number(a.version))[0]
    : undefined;
  const rules = template ? db.rows('template_recipient_rules', { template_id: template.id }) : [];
  const senderRules = template ? db.rows('template_sender_rules', { template_id: template.id }) : [];
  const outcomes = template ? db.rows('template_outcomes', { template_id: template.id }) : [];
  const refs = emailVersion ? db.rows('template_merge_refs', { template_version_id: emailVersion.id }) : [];
  const schedule = template
    ? db.rows('schedule_definitions', { workflow_version_id: versionId })
      .find(s => String(s.template_id) === String(template.id))
    : undefined;

  const unresolved = refs.filter(r => r.resolved !== true).length;

  const line = (kind: string): Row[] =>
    rules.filter(r => String(r.kind) === kind)
      .map(r => selectors.get(String(r.selector_id)))
      .filter((x): x is Row => Boolean(x));

  return (
    <div className="tpl">
      <div className="tpl-list">
        <div style={{ padding: '12px 14px 4px' }}>
          <h2>Emails</h2>
          <p className="small muted" style={{ marginTop: 2 }}>
            {templates.length} of them. Red where the text refers to something that does
            not exist — those cannot be published.
          </p>
        </div>
        {templates.map(t => {
          const ver = db.rows('email_template_versions', { template_id: t.id })[0];
          const bad = ver
            ? db.rows('template_merge_refs', { template_version_id: ver.id }).filter(r => r.resolved !== true).length
            : 0;
          return (
            <button
              key={String(t.id)} className={`nav ${String(t.key) === selected ? 'on' : ''}`}
              onClick={() => setSelected(String(t.key))}
            >
              {String(t.name)}
              <span className="nav-count">
                {bad > 0 && <span className="chip bad" style={{ padding: '0 5px' }}>{bad}</span>}
                {String(t.send_mode) === 'manual' && <span className="chip" style={{ padding: '0 5px' }}>manual</span>}
                {String(t.send_mode) === 'auto_send' && <span className="chip warn" style={{ padding: '0 5px' }}>auto</span>}
              </span>
            </button>
          );
        })}

        <div className="rail-group">Documents</div>
        {documents.map(d => (
          <button
            key={String(d.id)} className={`nav ${String(d.key) === selected ? 'on' : ''}`}
            onClick={() => setSelected(String(d.key))}
          >
            {String(d.label)}
            <span className="nav-count">{String(d.output_format)}</span>
          </button>
        ))}
      </div>

      <div className="tpl-main">
        <div className="topbar">
          <strong style={{ fontSize: 14 }}>{String(template?.name ?? docTemplate?.label ?? '')}</strong>
          {template && (
            <span className="small muted">
              {String(template.send_mode)} · {String(template.idempotency_scope)}
              {template.client_facing === true ? ' · the client sees it' : ' · internal'}
            </span>
          )}
          <span className="grow" />
          {unresolved > 0 && <span className="chip bad">{unresolved} unresolved tokens</span>}
        </div>

        <div className="pane" style={{ maxWidth: 'none' }}>
          {!editable && <SealedBanner reason={reason} />}

          {template && emailVersion && (
            <>
              <div className="compose">
                <div className="compose-line">
                  <span className="k">From</span>
                  <span>
                    {senderRules.length
                      ? senderRules.map(r => (
                        <span key={String(r.id)}>
                          {String(r.sender_kind).replace(/_/g, ' ')}
                          {' · '}
                          <strong>{String(db.rows('roles', { id: r.role_id })[0]?.name ?? '—')}</strong>
                        </span>
                      ))
                      : <span className="muted">the client manager (the default)</span>}
                  </span>
                </div>
                <div className="compose-line">
                  <span className="k">To</span>
                  <span>{line('to').map(s => <span className="pill" key={String(s.id)}>{String(s.label)}</span>)}</span>
                </div>
                {line('cc').length > 0 && (
                  <div className="compose-line">
                    <span className="k">Cc</span>
                    <span>{line('cc').map(s => <span className="pill" key={String(s.id)}>{String(s.label)}</span>)}</span>
                  </div>
                )}
                {line('bcc').length > 0 && (
                  <div className="compose-line">
                    <span className="k">Bcc</span>
                    <span>{line('bcc').map(s => <span className="pill bcc" key={String(s.id)}>{String(s.label)}</span>)}</span>
                  </div>
                )}
                <div className="compose-line">
                  <span className="k">Subject</span>
                  <EditableText
                    wide value={String(emailVersion.subject_template)} disabled={!canEdit}
                    onSave={subject_template => commit('Change a subject line', t => {
                      t.update('email_template_versions', db.keyOf('email_template_versions', emailVersion), { subject_template });
                    })}
                  />
                </div>
                <div className="compose-body">
                  {emailVersion.body_template
                    ? <Tokenised text={String(emailVersion.body_template)} variables={variables} />
                    : <span className="muted">
                        No body — the form opens with a merged subject and an empty body the user types. D-003.
                      </span>}
                </div>
                <div className="compose-foot">
                  <Tokenised text={String(emailVersion.footer_template ?? '')} variables={variables} />
                  {' — every subject carries the address; the footer carries the loan number.'}
                </div>
              </div>

              <div className="cards">
                <Stat n={refs.length} k="tokens used" sub={unresolved ? `${unresolved} resolve to nothing` : 'all resolve'} />
                <Stat n={rules.length} k="recipient rules" sub={line('bcc').length ? 'includes a bcc' : undefined} />
                <Stat n={outcomes.length} k="replies that move the loan" />
                <Stat n={schedule ? 'Mon/Wed/Fri' : '—'} k="cadence" sub={schedule ? '08:00, and it stops at Funded' : 'sent by hand'} />
              </div>

              {outcomes.length > 0 && (
                <>
                  <h2>What a reply does</h2>
                  <table className="grid" style={{ marginTop: 6 }}>
                    <thead><tr><th>Outcome</th><th style={{ width: 200 }}>Moves the loan to</th><th style={{ width: 110 }}>Needs a note</th></tr></thead>
                    <tbody>
                      {outcomes.map(o => {
                        const effect = db.rows('template_effects', { outcome_id: o.id })[0];
                        const transition = effect?.transition_id
                          ? db.rows('status_transitions', { id: effect.transition_id })[0]
                          : undefined;
                        return (
                          <tr key={String(o.id)}>
                            <td>{String(o.label)}{o.is_negative === true && <span className="tag restricted" style={{ marginLeft: 6 }}>negative</span>}</td>
                            <td className="note">{transition ? String(transition.label) : '—'}</td>
                            <td className="note">{o.requires_note === true ? 'yes' : 'no'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </>
              )}

              {schedule && (
                <>
                  <hr className="rule" />
                  <h2>The cadence</h2>
                  <p className="small dim">
                    {String(schedule.default_cadence).replace(/_/g, ' ')} on{' '}
                    {(schedule.default_days_of_week as number[] | null)?.map(d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ')}
                    {' at '}{String(schedule.default_send_time)} {String(schedule.default_timezone)}.
                    It starts when the Kick-off goes out and stops at Funded.
                  </p>
                  <p className="small" style={{ marginTop: 6 }}>
                    <strong>suppress_when_empty</strong> is{' '}
                    {schedule.suppress_when_empty === true ? 'on' : 'off'} — nothing outstanding, no
                    email, and no record anywhere that anything was late. There is no late.
                  </p>
                </>
              )}

              <p className="source-note">
                <span className={`source-tag ${String(template.source_note).startsWith('ASSUMED') ? 'assumed' : ''}`}>source</span>
                {String(template.source_note)}
              </p>
            </>
          )}

          {docTemplate && <DocumentPanel doc={docTemplate} />}

          <hr className="rule" />
          <h2>The review layers</h2>
          <p className="small muted" style={{ margin: '2px 0 8px' }}>
            A state machine, so "the second internal review the reconciliation proposes" is a row
            rather than a rewrite.
          </p>
          {layers.map(l => {
            const outs = db.rows('review_layer_outcomes', { review_layer_id: l.id })
              .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
            return (
              <div className={`layer ${l.assumed === true ? 'assumed' : ''}`} key={String(l.id)}>
                <span className="n">{String(l.ordinal)}</span>
                <span>
                  <strong>{String(l.label)}</strong>
                  <span className="muted small"> · entered on {String(l.entry_trigger).replace(/_/g, ' ')}</span>
                  {l.settles_outstanding === true && <span className="tag primary" style={{ marginLeft: 6 }}>settles</span>}
                  {l.borrower_visible === true && <span className="tag" style={{ marginLeft: 6 }}>client sees it</span>}
                  {l.assumed === true && <span className="tag assumed" style={{ marginLeft: 6 }}>proposed</span>}
                </span>
                <span className="muted small">{outs.length} outcomes</span>
                <span className="outs">
                  {outs.map(o => `${String(o.label)} (${String(o.semantics).replace(/_/g, ' ')})`).join(' · ')}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <aside className="inspector">
        <span className="kind">merge catalogue</span>
        <h2>{variables.size} variables</h2>
        <p className="small dim" style={{ marginTop: 4 }}>
          The design names 28 for the LOI. The twenty-ninth is the loan number every email
          footer carries — <code>merge_variables</code> hangs off a <em>document</em> version,
          so an email token has no other catalogue to resolve against.
        </p>
        <hr className="rule" />
        {[...variables.values()]
          .sort((a, b) => Number(a.ordinal) - Number(b.ordinal))
          .map(m => (
            <Field key={String(m.id)} label={String(m.label)}>
              <span className="small">
                <code>{'{{'}{String(m.key)}{'}}'}</code>
                <span className="muted"> · {String(m.resolver_kind)}</span>
                {m.source_field !== null && m.source_field !== undefined && (
                  <span className="muted"> · {String(m.source_field)}</span>
                )}
                {String(m.source_note).startsWith('ASSUMED') && <span className="tag assumed" style={{ marginLeft: 5 }}>assumed</span>}
              </span>
            </Field>
          ))}
      </aside>
    </div>
  );
}

/* A token that resolves is blue; one that does not is red. The refusal is at
   publish time, and this is what it looks like before then. */
function Tokenised({ text, variables }: { text: string; variables: Map<string, Row> }) {
  const parts = String(text).split(/(\{\{[a-z0-9_]+\}\})/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = /^\{\{([a-z0-9_]+)\}\}$/.exec(part);
        if (!m) return <span key={i}>{part}</span>;
        const known = variables.has(m[1]);
        return (
          <span key={i} className={`token ${known ? '' : 'bad'}`} title={known ? String(variables.get(m[1])!.label) : 'Nothing by this name exists'}>
            {part}
          </span>
        );
      })}
    </>
  );
}

function DocumentPanel({ doc }: { doc: Row }) {
  const { db, version } = useApp();
  const docVersion = useMemo(
    () => db.rows('document_template_versions', { document_template_id: doc.id })
      .sort((a, b) => Number(b.version) - Number(a.version))[0],
    [db, version, doc],
  );
  if (!docVersion) return null;
  const sections = db.rows('template_sections', { template_version_id: docVersion.id })
    .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
  const variables = db.rows('merge_variables', { template_version_id: docVersion.id });
  const routes = db.rows('signature_routes', { template_version_id: docVersion.id });

  return (
    <>
      <div className="cards">
        <Stat n={sections.length} k="sections" />
        <Stat n={variables.length} k="merge variables" sub={`${variables.filter(v => v.resolver_kind === 'field').length} read a field`} />
        <Stat n={routes.length} k="signature routes" />
        <Stat n={String(docVersion.status)} k={`v${String(docVersion.version)}`} sub="legally approved" />
      </div>
      <p className="small muted">
        No legal text goes live without a named approval — the database refuses to publish
        a version that does not have one.
      </p>
      <p className="small muted tech">
        <code>CHECK (status &lt;&gt; 'published' OR legal_approved_by IS NOT NULL)</code>
      </p>
      <h2 style={{ marginTop: 14 }}>Sections</h2>
      <table className="grid" style={{ marginTop: 6 }}>
        <thead><tr><th>Section</th><th style={{ width: 150 }}>Comes from</th><th>Content</th></tr></thead>
        <tbody>
          {sections.map(s => (
            <tr key={String(s.id)}>
              <td>{String(s.label)}</td>
              <td className="mono muted">{String(s.body_source)}</td>
              <td className="note">{String(s.body_text ?? s.derived_source ?? '—')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
