/* The loan runner.

   Everything else in this console configures. This is the loan, and it is the
   only screen that answers the question the whole design is for: *does the
   configuration actually produce the behaviour the record describes?*

   Nothing on this screen is written in code. The tabs come from `tabs` and
   `field_groups`, the moves from `status_transitions`, the refusals from
   `gate_definitions` and `condition_messages`, the list from `needs_rules`, and
   what each role may see and do from `permission_grants`. Change any of them on
   another screen and this one changes with no reload.

   Two things are deliberately visible rather than hidden. **Open findings and
   No Fly matches are toggles**, because they read Phase 1 tables the design
   does not own — pretending otherwise would be inventing data. And **a Client
   Management user pressing Remove is refused in D-013's own words**, with no
   button at all rather than a disabled one, because Dan asked for the button to
   go. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { LOANS_IN_FLIGHT } from '../seed/loans.ts';
import { USERS } from '../seed/build.ts';
import { Field } from '../lib/edit.tsx';
import * as Loan from '../engine/loan.ts';
import { buildIndex } from '../engine/resolver.ts';
import { renderForm, placeholderFor } from '../engine/form.ts';
import { Stat } from './SchemaBrowser.tsx';
import type { Row } from '../db/types.ts';

const ROLE_FOR: Record<string, string> = { priya: 'admin', sam: 'admin', dan: 'credit' };
/* P9 seeds six loans standing in five different stages, so the runner picks one
   of those rather than creating a seventh with the same number as one of them.
   Which loan you are looking at is a control, because "what does this look like
   two stages further on" is the question people ask second. */

export function LoanRunner() {
  const { db, version, user, show } = useApp();
  const actor = user === 'dan' ? 'u-dan' : user === 'sam' ? 'u-sam' : 'u-priya';

  const [loanId, setLoanId] = useState(LOANS_IN_FLIGHT[0].id);
  const [roleKey, setRoleKey] = useState('credit');
  const [tabKey, setTabKey] = useState('sponsor');
  const [facts, setFacts] = useState<Loan.Phase1Facts>({ openFindings: 0, noFlyMatches: 0, noFlyOverrides: 0 });

  const published = useMemo(
    () => db.rows('workflow_versions').filter(v => v.status === 'published')
      .sort((a, b) => Number(b.version) - Number(a.version))[0],
    [db, version],
  );

  const loan = useMemo(() => Loan.readLoan(db, loanId), [db, version, loanId]);
  const index = useMemo(
    () => (loan ? buildIndex(db, loan.versionId) : null),
    [db, version, loan?.versionId],
  );
  const moves = useMemo(
    () => (loan ? Loan.offeredMoves(db, loan, roleKey, facts) : []),
    [db, version, loan, roleKey, facts],
  );
  const stages = useMemo(
    () => (loan ? db.rows('stages', { workflow_version_id: loan.versionId })
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal)) : []),
    [db, version, loan?.versionId],
  );
  const roles = useMemo(() => db.rows('roles').filter(r => r.active !== false), [db, version]);

  /* P3 says whether the field is on the screen; P4 says what this role may do
     with it. The loan is where they meet. */
  const effects = useMemo(
    () => (loan && index ? Loan.fieldEffects(db, index, loan, roleKey) : new Map<string, { effect: string; note: string }>()),
    [db, version, loan, index, roleKey],
  );

  const form = useMemo(
    () => (loan
      ? renderForm(db, loan.versionId, {
        scenario: loan.dials, values: loan.values, role: roleKey,
        stageOrdinal: loan.stage ? Number(loan.stage.ordinal) : 1,
        guarantors: Number(loan.dials.guarantors ?? 1),
      })
      : []),
    [db, version, loan, roleKey],
  );

  if (!loan || !index) {
    return <div className="pane"><p className="small dim">Building the loan…</p></div>;
  }

  const go = (offered: Loan.Offered): void => {
    const out = Loan.move(db, loan, offered.transition, { actor, roleKey, facts });
    if (!out.ok && out.gate) {
      show([{
        table: 'status_transitions', constraint: `${String(out.gate.gate.key)} · ${out.code}`,
        kind: 'trigger', sentence: out.gate.refusal,
        ddl: `-- ${out.code} names what is unmet, which is the whole requirement`,
      }]);
    } else if (!out.ok) {
      show(out.refusals.map(r => ({
        table: 'loan_status_history', constraint: r.constraint, kind: 'trigger' as const,
        sentence: r.sentence, ddl: '',
      })));
    }
  };

  const setHold = (on: boolean): void => {
    const overlay = db.rows('workflow_overlay_states', { workflow_version_id: loan.versionId })[0];
    if (!overlay) return;
    db.as(actor).tx(on ? 'Put the loan on hold' : 'Release the hold', t => {
      if (on) {
        t.insert('loan_overlay_states', {
          loan_id: loanId, overlay_state_id: overlay.id,
          started_at: new Date().toISOString(), started_by: actor,
          start_reason: 'Set from the loan runner',
          stage_id_at_start: loan.stage?.id ?? null,
          status_id_at_start: loan.status?.id ?? null, correlation_id: null,
        });
        return;
      }
      if (!loan.onHold) return;
      t.update('loan_overlay_states', db.keyOf('loan_overlay_states', loan.onHold), {
        ended_at: new Date().toISOString(), ended_by: actor, end_reason: 'Released',
      });
    });
  };

  const tab = form.find(t => String(t.tab.key) === tabKey) ?? form[0];
  const attrs = Loan.policyAttributes(db, loan, facts);
  const reachedOrdinal = loan.stage ? Number(loan.stage.ordinal) : 0;

  return (
    <div className="loan">
      <div className="loan-left">
        <div style={{ padding: '12px 14px 4px' }}>
          <select
            className="control" value={loanId} data-tour="loan-pick"
            style={{ width: '100%', fontWeight: 600 }}
            onChange={e => setLoanId(e.target.value)}
          >
            {LOANS_IN_FLIGHT.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <p className="small muted" style={{ marginTop: 4 }}>
            Running v{String(db.rows('workflow_versions', { id: loan.versionId })[0]?.version ?? '?')} —
            the version it was bound to, whatever is published now.
            {published && String(published.id) !== loan.versionId && ' A newer one is live; publishing did not move it.'}
          </p>
        </div>
        <div className="track">
          {stages.map(s => (
            <span
              key={String(s.id)}
              className={Number(s.ordinal) < reachedOrdinal ? 'done' : Number(s.ordinal) === reachedOrdinal ? 'here' : ''}
              title={String(s.name)}
            />
          ))}
        </div>
        <div style={{ padding: '8px 14px 0' }}>
          <div className={`verdict ${loan.onHold ? 'fail' : 'pass'}`} style={{ padding: '9px 11px' }}>
            <div>
              <div className="small" style={{ fontWeight: 600 }}>{String(loan.status?.name ?? '—')}</div>
              <div className="small">{String(loan.stage?.name ?? '')}</div>
            </div>
            {loan.onHold && <span className="chip bad" style={{ marginLeft: 'auto' }}>On-Hold</span>}
          </div>
        </div>

        <div style={{ padding: '4px 14px 0' }}>
          <Field label="Acting as" hint="Changes the screen, the moves and the list at once.">
            <select
              className="control" value={roleKey} data-tour="loan-role"
              onChange={e => setRoleKey(e.target.value)}
            >
              {roles.map(r => <option key={String(r.id)} value={String(r.key)}>{String(r.name)}</option>)}
            </select>
          </Field>
        </div>

        <div className="rail-group">Moves</div>
        {moves.length === 0 && <p className="small dim" style={{ padding: '4px 14px' }}>Nothing leads out of here.</p>}
        {moves.map(m => (
          <button
            key={String(m.transition.id)}
            className={`movebtn ${m.state === 'gated' ? 'gated' : m.state === 'denied' ? 'denied' : ''}`}
            disabled={m.state !== 'allowed'}
            onClick={() => go(m)}
          >
            {m.state === 'gated' && <span className="code">{String(m.gateResult?.code)}</span>}
            <strong>{String(m.to?.name ?? '')}</strong>
            <span className="muted small"> · {String(m.transition.trigger_kind).replace(/_/g, ' ')}</span>
            {m.why && <span className="why">{m.why}</span>}
          </button>
        ))}

        <div className="rail-group">Facts from elsewhere</div>
        <p className="small muted" style={{ padding: '0 14px 6px', lineHeight: 1.45 }}>
          Two things the gates read that are not configured here. Switch them on and watch
          which moves disappear.
        </p>
        <p className="small muted tech" style={{ padding: '0 14px 6px', lineHeight: 1.45 }}>
          <code>findings</code> and <code>no_fly_matches</code> are among the 59 tables Phase 1
          already had, not the 101 this console configures. They are toggles rather than
          invented data.
        </p>
        <div style={{ padding: '0 14px' }}>
          <label className="check">
            <input
              type="checkbox" checked={facts.openFindings > 0}
              onChange={e => setFacts({ ...facts, openFindings: e.target.checked ? 1 : 0 })}
            />
            <span>A finding is open</span>
          </label>
          <label className="check" style={{ marginTop: 6 }}>
            <input
              type="checkbox" checked={facts.noFlyMatches > 0}
              onChange={e => setFacts({ ...facts, noFlyMatches: e.target.checked ? 1 : 0 })}
            />
            <span>A No Fly name matched</span>
          </label>
          <label className="check" style={{ marginTop: 6 }}>
            <input
              type="checkbox" checked={Boolean(loan.onHold)}
              onChange={e => setHold(e.target.checked)}
            />
            <span>On-Hold — it blocks every move, across every stage</span>
          </label>
        </div>
      </div>

      <div className="loan-mid">
        <div className="tabstrip">
          {form.map(t => (
            <button
              key={String(t.tab.id)}
              className={`${String(t.tab.key) === tabKey ? 'on' : ''} ${t.visible ? '' : 'empty'}`}
              onClick={() => setTabKey(String(t.tab.key))}
            >
              {String(t.tab.label)}
            </button>
          ))}
        </div>

        {tab && (
          <>
            <p className="small muted" style={{ padding: '10px 14px 0' }}>
              {tab.groups.filter(g => g.visible).length} of {tab.groups.length} groups, and{' '}
              {tab.groups.flatMap(g => g.fields).filter(f =>
                f.visible && (effects.get(String(f.field.id))?.effect ?? 'hidden') !== 'hidden').length}{' '}
              of {tab.groups.flatMap(g => g.fields).length} fields, visible to{' '}
              {String(roles.find(r => String(r.key) === roleKey)?.name ?? roleKey)} at{' '}
              {String(loan.stage?.name ?? '')}. The group decides whether it is on the screen;
              the matrix decides what you may do with it.
            </p>
            {tab.groups.map(g => (
              <div className={`grp ${g.visible ? '' : 'hidden'}`} key={String(g.group.id)}>
                <div className="grp-head">
                  <strong>{String(g.group.label)}</strong>
                  {g.repeats > 1 && <span className="tag">×{g.repeats}</span>}
                  <span className="grow" />
                  <span className="muted small">{g.fields.filter(f => f.visible).length}/{g.fields.length}</span>
                </div>
                {!g.visible && <div className="grp-why">{g.note}</div>}
                {g.visible && (
                  <div className="grp-body">
                    {g.fields.map(f => {
                      const access = effects.get(String(f.field.id)) ?? { effect: 'hidden', note: 'No grant reaches this field.' };
                      const shown = f.visible && access.effect !== 'hidden';
                      return (
                        <div className={`fld ${shown ? '' : 'off'}`} key={String(f.field.id)}>
                          <span className="lab">
                            {String(f.field.label)}
                            {String(f.field.storage) !== 'column' && (
                              <span className={`tag ${String(f.field.storage)}`}>{String(f.field.storage)}</span>
                            )}
                            {shown && access.effect !== 'edit' && (
                              <span className="tag">{access.effect}</span>
                            )}
                          </span>
                          <span className="box">
                            {shown
                              ? String(loan.values[String(f.field.key)] ?? placeholderFor(f.field, f.options))
                              : '—'}
                          </span>
                          {!f.visible && <span className="prov">{f.note}</span>}
                          {f.visible && access.effect === 'hidden' && <span className="prov">{access.note}</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
            {tab.loose.filter(f => f.visible).length > 0 && (
              <div className="grp">
                <div className="grp-head"><strong>On the tab itself</strong></div>
                <div className="grp-body">
                  {tab.loose.filter(f => f.visible
                    && (effects.get(String(f.field.id))?.effect ?? 'hidden') !== 'hidden').map(f => (
                    <div className="fld" key={String(f.field.id)}>
                      <span className="lab">
                        {String(f.field.label)}
                        {effects.get(String(f.field.id))?.effect !== 'edit' && (
                          <span className="tag">{effects.get(String(f.field.id))?.effect}</span>
                        )}
                      </span>
                      <span className="box">
                        {String(loan.values[String(f.field.key)] ?? placeholderFor(f.field, f.options))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <div style={{ padding: '14px 14px 30px' }}>
          <hr className="rule" />
          <h2>What has happened</h2>
          <p className="small muted" style={{ margin: '2px 0 8px' }}>
            {loan.history.length} status changes, {db.rows('loan_gate_evaluations', { loan_id: loanId }).length}{' '}
            gate evaluations. Each leg of a back-and-forth is its own row and nothing is ever
            collapsed.
          </p>
          {[...loan.history].reverse().slice(0, 14).map(h => {
            const to = db.rows('statuses', { id: h.to_status_id })[0];
            const from = h.from_status_id ? db.rows('statuses', { id: h.from_status_id })[0] : null;
            return (
              <div className="evrow" key={String(h.id)}>
                <span className="w">{String(h.cause).replace(/_/g, ' ')}</span>
                <span>
                  {from ? `${String(from.name)} → ` : 'Created at '}
                  <strong>{String(to?.name ?? '')}</strong>
                  {Number(h.leg_ordinal) > 1 && <span className="muted"> · leg {String(h.leg_ordinal)}</span>}
                  {h.override_reason !== null && h.override_reason !== undefined && (
                    <span className="muted"> · overridden: {String(h.override_reason)}</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="loan-right">
        <div className="topbar" style={{ position: 'sticky', top: 0, zIndex: 3 }}>
          <strong style={{ fontSize: 14 }}>Needs List</strong>
          <span className="small muted">
            {loan.requirements.filter(r => r.borrower_facing !== false).length} the client sees
          </span>
        </div>
        <div style={{ padding: '10px 12px 0' }}>
          <div className="cards" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <Stat n={loan.requirements.length} k="items" />
            <Stat
              n={loan.requirements.filter(r => String(r.submission_state) === 'received').length}
              k="received"
            />
          </div>
        </div>
        <NeedsPane loan={loan} roleKey={roleKey} actor={actor} index={index} />

        <div style={{ padding: '10px 12px 30px' }}>
          <hr className="rule" />
          <h3>loan_policy_attributes</h3>
          <p className="small muted" style={{ margin: '2px 0 6px' }}>
            A view. Computed here and stored nowhere, which is what a view is.
          </p>
          {['stage_key', 'status_key', 'findings_open', 'no_fly_match', 'on_hold', 'transaction_type', 'guarantor_authorizations_outstanding']
            .map(k => (
              <div className="evrow" key={k}>
                <span className="w mono">{k}</span>
                <span>{String(attrs[k] ?? '—')}</span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}

function NeedsPane({ loan, roleKey, actor, index }: {
  loan: Loan.LoanState; roleKey: string; actor: string;
  index: ReturnType<typeof buildIndex>;
}) {
  const { db, show } = useApp();

  /* D-013, resolved rather than assumed: a role without the grant is shown no
     button at all, and a role that presses it anyway is refused in the record's
     own words. */
  const remove = Loan.mayDo(db, index, 'remove_needs_item', loan, roleKey);
  const add = Loan.mayDo(db, index, 'add_needs_item', loan, roleKey);

  const groups = new Map<string, Row[]>();
  for (const r of loan.requirements) {
    const type = db.rows('requirement_types', { id: r.requirement_type_id })[0];
    const key = String(type?.group_key ?? '—');
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  const markNotNeeded = (r: Row): void => {
    if (!remove.allowed) {
      show([{
        table: 'loan_requirements', constraint: 'permission_grants · 403',
        kind: 'trigger',
        sentence: `${remove.why} ${remove.hint ? `Instead: ${remove.hint}.` : ''}`,
        ddl: "-- D-013: \"I don't want a button… it's distracting.\" A CM gets 403 by design.",
      }]);
      return;
    }
    const reason = prompt('Credit may mark an item not needed. The reason is mandatory.', '');
    if (!reason) return;
    db.as(actor).tx('Mark not needed', t => {
      t.update('loan_requirements', db.keyOf('loan_requirements', r), {
        not_needed_reason: reason, not_needed_by: actor,
        not_needed_at: new Date().toISOString(),
      });
    });
  };

  const receive = (r: Row): void => {
    db.as(actor).tx('Record a document', t => {
      t.update('loan_requirements', db.keyOf('loan_requirements', r), {
        submission_state: 'received',
        touched_at: new Date().toISOString(),
        satisfied_at: new Date().toISOString(),
      });
    });
  };

  return (
    <>
      <p className="small muted" style={{ padding: '4px 12px 8px' }}>
        {remove.allowed
          ? 'You may mark an item not needed, with a reason.'
          : remove.renderControl
            ? `Mark not needed is offered and would be refused — ${remove.why}`
            : `No Remove button is shown: ${remove.why}${remove.hint ? ` Instead: ${remove.hint}.` : ''}`}
        {!add.allowed && ' Adding an item is not yours either.'}
      </p>
      {[...groups.entries()].map(([group, items]) => (
        <div key={group}>
          <div className="rulegroup">{group} · {items.length}</div>
          {items.map(r => {
            const reasons = db.rows('loan_requirement_reasons', { loan_requirement_id: r.id });
            const received = String(r.submission_state) === 'received';
            const removed = Boolean(r.not_needed_reason);
            return (
              <div className={`needrow ${received || removed ? 'done' : ''}`} key={String(r.id)}>
                <span className="ord">{r.party_ordinal ? `G${String(r.party_ordinal)}` : ''}</span>
                <span>
                  {String(r.label_override)}
                  {r.borrower_facing === false && <span className="tag" style={{ marginLeft: 5 }}>internal</span>}
                </span>
                <span className="row">
                  {removed
                    ? <span className="state">not needed</span>
                    : received
                      ? <span className="state received">received</span>
                      : (
                        <>
                          <button className="btn" style={{ padding: '0 5px' }} title="Record it as received" onClick={() => receive(r)}>↑</button>
                          {/* No button at all where the grant is absent and the
                              list action says not to render it. */}
                          {(remove.allowed || remove.renderControl) && (
                            <button className="btn" style={{ padding: '0 5px' }} title="Mark not needed" onClick={() => markNotNeeded(r)}>×</button>
                          )}
                        </>
                      )}
                </span>
                <span className="why">
                  {removed
                    ? `Not needed — ${String(r.not_needed_reason)}`
                    : reasons.map(x => String(x.reason_text)).join(' · ')}
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}

export { USERS, ROLE_FOR };
