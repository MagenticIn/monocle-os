/* Rules & gates — admin_surfaces.key = rule_builder.

   Four separately-designed condition tables were merged into one, because
   "field visibility and Needs List rules point at the same condition language".
   This is that language with an editor on it: a tree of and / or / not / compare
   clauses, a variable from `condition_variables`, an operator from a **seeded**
   list, and a value typed to the variable.

   The operator list is deliberately not editable. It is in the design's own
   DROPPED list — "a new operator is a code change in the evaluator anyway" —
   and the moment an administrator can invent one, the validator stops being
   able to say what is wrong before a publish.

   The dials on the right are a dry run. A simulation never writes to a loan,
   never sends and never generates; it answers what a change would do before it
   is published, which is the only time the answer is useful. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { useCommit, useEditable, EditableText, Field, SealedBanner } from '../lib/edit.tsx';
import { evaluateGate, type ClauseResult, type Audience } from '../engine/gates.ts';
import { simulate, type Fixture } from '../engine/simulate.ts';
import { Stat } from './SchemaBrowser.tsx';
import type { Row } from '../db/types.ts';

const OPERATORS = ['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'in', 'not_in', 'is_true', 'is_false', 'is_null', 'is_not_null'];
const NODE_TYPES = ['all', 'any', 'not', 'compare'];
const AUDIENCES: Audience[] = ['staff', 'borrower', 'broker', 'vendor', 'investor', 'third_party'];

export function RulesAndGates() {
  const { db, version, versionId, user } = useApp();
  const commit = useCommit();
  const { editable, reason } = useEditable();
  const canEdit = editable && user !== 'dan';

  const gates = useMemo(
    () => db.rows('gate_definitions', { workflow_version_id: versionId }).filter(g => g.active !== false),
    [db, version, versionId],
  );
  const conditions = useMemo(
    () => db.rows('conditions', { workflow_version_id: versionId }).filter(c => c.active !== false),
    [db, version, versionId],
  );
  const variables = useMemo(() => db.rows('condition_variables'), [db, version]);
  const ruleSets = useMemo(
    () => db.rows('rule_sets', { workflow_version_id: versionId }),
    [db, version, versionId],
  );
  const policies = useMemo(() => db.rows('override_policies'), [db, version]);

  const [selected, setSelected] = useState<string>(() => String(gates[0]?.key ?? ''));
  const [audience, setAudience] = useState<Audience>('staff');
  const [values, setValues] = useState<Record<string, unknown>>({
    appraisal_status: 'Requested', transaction_type: 'Purchase',
    escrow_contact_provided: false, guarantor_authorizations_outstanding: 2,
    track_record: 'No Initial', open_findings: 1,
    no_fly_matches: 0, no_fly_overrides: 0,
    investor_approved: false, stage_key: 'processing',
  });

  const gate = gates.find(g => String(g.key) === selected) ?? gates[0];
  const result = gate ? evaluateGate(db, gate, { scenario: {}, values }, audience) : null;

  /* The gates a fixture would pass, all at once. */
  const all = gates.map(g => evaluateGate(db, g, { scenario: {}, values }, audience));

  const setNode = (node: Row, patch: Record<string, unknown>, label: string): void => {
    commit(label, t => { t.update('condition_nodes', db.keyOf('condition_nodes', node), patch); });
  };

  const addClause = (parent: Row, conditionId: string): void => {
    const siblings = db.rows('condition_nodes', { condition_id: conditionId })
      .filter(n => String(n.parent_id) === String(parent.id));
    commit('Add a clause', t => {
      t.insert('condition_nodes', {
        condition_id: conditionId, parent_id: parent.id, ordinal: siblings.length,
        node_type: 'compare', variable_id: variables[0]?.id ?? null,
        operator: 'eq', value_json: '', negate: false,
        fail_message: 'A new clause', note: null,
      });
    });
  };

  const removeClause = (node: Row): void => {
    commit('Remove a clause', t => {
      for (const m of db.rows('condition_messages').filter(x => String(x.condition_node_id) === String(node.id))) {
        t.delete('condition_messages', db.keyOf('condition_messages', m));
      }
      t.delete('condition_nodes', db.keyOf('condition_nodes', node));
    });
  };

  return (
    <div className="rules">
      <div className="rules-list">
        <div style={{ padding: '12px 14px 6px' }}>
          <h2>Gates</h2>
          <p className="small muted" style={{ marginTop: 2 }}>
            A gate is a list of things that must be true before a loan may move on. Green
            where the made-up loan on the right gets through.
          </p>
        </div>
        {all.map(g => (
          <button
            key={String(g.gate.id)}
            className={`nav ${String(g.gate.key) === selected ? 'on' : ''}`}
            onClick={() => setSelected(String(g.gate.key))}
          >
            {String(g.gate.label)}
            <span className={`nav-count ${g.passed ? '' : ''}`}>
              <span className={`chip ${g.passed ? 'good' : 'bad'}`} style={{ padding: '0 5px' }}>
                {g.passed ? 'pass' : String(g.gate.refusal_code)}
              </span>
            </span>
          </button>
        ))}

        <div className="rail-group">Rule sets</div>
        {ruleSets.map(r => (
          <button key={String(r.id)} className="nav" disabled title={String(r.source_note ?? '')}>
            {String(r.label)}
            <span className="nav-count">{String(r.resolution).replace(/_/g, ' ')}</span>
          </button>
        ))}

        <div className="rail-group">Override policies</div>
        {policies.map(p => (
          <button key={String(p.id)} className="nav" disabled title={`Reason at least ${String(p.reason_min_length)} characters · ${String(p.scope)}`}>
            {String(p.label)}
            <span className="nav-count">{(p.allowed_role_ids as unknown[])?.length ?? 0} roles</span>
          </button>
        ))}
        <p className="small muted" style={{ padding: '10px 14px 0', lineHeight: 1.45 }}>
          The same {conditions.length} conditions decide what appears on the loan screen, who
          may see it, what the Needs List asks for and what these gates refuse. Change one
          and all four change together.
        </p>
      </div>

      <div className="rules-main">
        <div className="topbar">
          <strong style={{ fontSize: 14 }}>{String(gate?.label ?? 'Rules & gates')}</strong>
          <span className="small muted">
            Every clause below has to be true before a loan may make this move.
          </span>
          <span className="small muted tech">
            guards {String(gate?.guarded_kind)} · {String(gate?.guarded_ref)} · refuses {String(gate?.refusal_code)}
          </span>
          <span className="grow" />
          <label className="small muted" htmlFor="aud">Explained to</label>
          <select id="aud" className="control" value={audience} onChange={e => setAudience(e.target.value as Audience)}>
            {AUDIENCES.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>

        <div className="pane" style={{ maxWidth: 'none' }}>
          {!editable && <SealedBanner reason={reason} />}

          {result && (
            <>
              <div className={`refusal ${result.passed ? 'ok' : ''}`}>
                {result.passed
                  ? `Passes. Nothing in ${String(result.gate.label)} is unmet.`
                  : result.refusal}
              </div>
              {!result.passed && audience !== 'staff' && result.unmet.some(u => !u.message) && (
                <p className="small muted" style={{ marginTop: 6 }}>
                  {result.unmet.filter(u => !u.message).length} of the unmet clauses say nothing to
                  a {audience} — no wording has been written for them. Saying the staff sentence
                  instead is how internal language leaks, so they stay silent and the validator
                  reports the gap.
                </p>
              )}

              <hr className="rule" />
              <h2>The clauses</h2>
              <p className="small muted" style={{ margin: '2px 0 10px' }}>
                Operators come from a seeded list. A new one is a code change in the evaluator
                anyway, and the moment an administrator can invent one the validator stops being
                able to say what is wrong before a publish.
              </p>
              {result.root && (
                <Tree
                  result={result.root} variables={variables} editable={canEdit}
                  conditionId={String(result.condition?.id ?? '')}
                  onChange={setNode} onAdd={addClause} onRemove={removeClause}
                />
              )}

              {result.condition && (
                <p className="source-note" style={{ marginTop: 14 }}>
                  <span className="source-tag">source</span>{String(result.condition.source_note ?? '')}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      <Simulator values={values} setValues={setValues} variables={variables} gates={all} audience={audience} />
    </div>
  );
}

/* ── The tree ──────────────────────────────────────────────────────────────── */

function Tree({ result, variables, editable, conditionId, onChange, onAdd, onRemove }: {
  result: ClauseResult; variables: Row[]; editable: boolean; conditionId: string;
  onChange(node: Row, patch: Record<string, unknown>, label: string): void;
  onAdd(parent: Row, conditionId: string): void;
  onRemove(node: Row): void;
}) {
  const node = result.node;
  const kind = String(node.node_type);
  const state = result.undecided ? 'unknown' : result.value ? 'pass' : 'fail';
  const variable = node.variable_id ? variables.find(v => String(v.id) === String(node.variable_id)) : undefined;
  const ladder = Array.isArray(variable?.allowed_values) ? variable.allowed_values.map(String) : null;

  return (
    <li>
      <div className={`clause ${kind === 'compare' ? '' : 'group'} ${state}`}>
        <select
          className="control" value={kind} disabled={!editable}
          onChange={e => onChange(node, { node_type: e.target.value }, 'Change a clause kind')}
          style={{ width: 84 }}
        >
          {NODE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>

        {kind === 'compare' ? (
          <>
            <select
              className="control" value={String(node.variable_id ?? '')} disabled={!editable}
              onChange={e => onChange(node, { variable_id: e.target.value }, 'Change what a clause reads')}
            >
              {variables.map(v => <option key={String(v.id)} value={String(v.id)}>{String(v.label)}</option>)}
            </select>
            <select
              className="control op" value={String(node.operator ?? 'eq')} disabled={!editable}
              onChange={e => onChange(node, { operator: e.target.value }, 'Change an operator')}
              style={{ width: 90 }}
            >
              {OPERATORS.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
            {!String(node.operator ?? '').startsWith('is_') && (
              ladder ? (
                <select
                  className="control" value={String(node.value_json ?? '')} disabled={!editable}
                  onChange={e => onChange(node, { value_json: e.target.value }, 'Change a clause value')}
                >
                  {ladder.map(x => <option key={x} value={x}>{x}</option>)}
                </select>
              ) : (
                <EditableText
                  mono value={fmtValue(node.value_json)} disabled={!editable}
                  onSave={text => onChange(node, { value_json: parseValue(text) }, 'Change a clause value')}
                />
              )
            )}
          </>
        ) : (
          <span className="muted small">
            {kind === 'all' ? 'every clause below must hold' : kind === 'any' ? 'one of the clauses below is enough' : 'the clause below must not hold'}
          </span>
        )}

        <span className="grow" />
        {editable && kind !== 'compare' && (
          <button className="btn" style={{ padding: '0 6px' }} onClick={() => onAdd(node, conditionId)}>+</button>
        )}
        {editable && node.parent_id !== null && node.parent_id !== undefined && (
          <button className="btn" style={{ padding: '0 6px' }} onClick={() => onRemove(node)} title="Remove this clause">×</button>
        )}

        {result.read && <span className="read">{result.read}</span>}
        {result.message && <span className="msg">{result.value ? '' : '✗ '}{result.message}</span>}
        {result.guidance && <span className="msg">→ {result.guidance}</span>}
      </div>
      {result.children.length > 0 && (
        <ul>
          {result.children.map(c => (
            <Tree
              key={String(c.node.id)} result={c} variables={variables} editable={editable}
              conditionId={conditionId} onChange={onChange} onAdd={onAdd} onRemove={onRemove}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

const fmtValue = (v: unknown): string =>
  v === null || v === undefined ? '' : Array.isArray(v) ? v.join(', ') : String(v);

function parseValue(text: string): unknown {
  const t = text.trim();
  if (t === '') return null;
  if (t.includes(',')) return t.split(',').map(x => x.trim()).filter(Boolean);
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  if (t === 'true' || t === 'false') return t === 'true';
  return t;
}

/* ── The dry run ───────────────────────────────────────────────────────────── */

function Simulator({ values, setValues, variables, gates, audience }: {
  values: Record<string, unknown>;
  setValues(v: Record<string, unknown>): void;
  variables: Row[];
  gates: ReturnType<typeof evaluateGate>[];
  audience: Audience;
}) {
  const { db, versionId } = useApp();
  const [saved, setSaved] = useState<string | null>(null);

  const used = variables.filter(v => Object.prototype.hasOwnProperty.call(values, String(v.key)));
  const passing = gates.filter(g => g.passed).length;

  const run = (): void => {
    const fixture: Fixture = {
      scenario: {}, values, stageOrdinal: 3, guarantors: 2,
      roles: db.rows('roles').filter(r => r.active !== false).map(r => String(r.key)),
      audience,
    };
    const out = simulate(db, versionId, fixture, { record: true, actor: 'u-priya', label: 'Dry run from Rules & gates' });
    setSaved(`${out.access.length} roles · ${out.groupsVisible}/${out.groupsTotal} groups · ${out.ms.toFixed(0)}ms`);
  };

  return (
    <aside className="inspector">
      <span className="kind">dry run</span>
      <h2>A made-up loan</h2>
      <p className="small dim" style={{ marginTop: 4 }}>
        Set these to whatever you want to test. Nothing here touches a real loan — no email
        is sent and no document is made.
      </p>

      <div className="cards" style={{ gridTemplateColumns: '1fr 1fr', margin: '12px 0' }}>
        <Stat n={`${passing}/${gates.length}`} k="gates passed" />
        <Stat n={used.length} k="inputs" />
      </div>

      {used.map(v => {
        const key = String(v.key);
        const ladder = Array.isArray(v.allowed_values) ? v.allowed_values.map(String) : null;
        const value = values[key];
        return (
          <Field key={String(v.id)} label={String(v.label)} hint={String(v.kind) === 'aggregate' ? `count over ${String(v.source_entity)}` : undefined}>
            {ladder ? (
              <select className="control" value={String(value ?? '')} onChange={e => setValues({ ...values, [key]: e.target.value })}>
                {ladder.map(x => <option key={x} value={x}>{x}</option>)}
              </select>
            ) : String(v.data_type) === 'boolean' ? (
              <label className="row small" style={{ gap: 6 }}>
                <input type="checkbox" checked={value === true} onChange={e => setValues({ ...values, [key]: e.target.checked })} />
                {value === true ? 'yes' : 'no'}
              </label>
            ) : String(v.data_type) === 'number' ? (
              <input
                type="number" min={0} className="control" value={Number(value ?? 0)}
                onChange={e => setValues({ ...values, [key]: Number(e.target.value) })}
              />
            ) : (
              <input
                className="control" value={String(value ?? '')}
                onChange={e => setValues({ ...values, [key]: e.target.value })}
              />
            )}
          </Field>
        );
      })}

      <hr className="rule" />
      <button className="btn primary" onClick={run}>Record this run</button>
      {saved && <p className="small muted" style={{ marginTop: 6 }}>Saved · {saved}</p>}
      <p className="small muted" style={{ marginTop: 8 }}>
        {db.count('rule_simulations')} run{db.count('rule_simulations') === 1 ? '' : 's'} kept.
        Keeping one means a later change that would have let this loan through is caught.
      </p>
      <p className="small muted tech" style={{ marginTop: 6 }}>
        <code>rule_simulations</code>. A run promoted to a regression fixture has to carry its
        expected result —{' '}
        <code>CHECK (NOT is_regression_fixture OR (key IS NOT NULL AND expected_result IS NOT NULL))</code>.
      </p>
    </aside>
  );
}
