/* The selector.

   Which workflow does this loan run? Read from the loan's own permutations:
   every term of a selector must hold, the most specific match wins, and the
   fallback catches what nothing claims.

   The dials on the right are the same permutations the Needs List will read in
   P6 — the design is explicit that the selector and the Needs List are two
   faces of one mechanism, so they share their input here rather than each
   growing their own. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { useCommit, EditableText, Field } from '../lib/edit.tsx';
import { chooseWorkflow, publishedVersionOf, type Scenario } from '../engine/selector.ts';
import type { Row } from '../db/types.ts';

const OPERATORS = ['eq', 'in', 'not_in', 'is_true', 'is_false', 'gt', 'gte', 'lt', 'lte'];

export function Selector() {
  const { db, version, user } = useApp();
  const commit = useCommit();
  const canEdit = user !== 'dan';

  const dims = useMemo(
    () => db.rows('permutation_dimensions').filter(d => d.active !== false)
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal)),
    [db, version],
  );

  const [scenario, setScenario] = useState<Scenario>(() => {
    const s: Scenario = {};
    for (const d of db.rows('permutation_dimensions')) {
      const values = db.rows('permutation_values', { dimension_id: d.id });
      s[String(d.key)] = d.kind === 'flag' ? false : d.kind === 'count' ? 1 : String(values[0]?.label ?? '');
    }
    return s;
  });

  const choice = useMemo(() => chooseWorkflow(db, scenario), [db, version, scenario]);
  const boundVersion = choice.chosen ? publishedVersionOf(db, String(choice.chosen.id)) : null;

  const axes = dims.filter(d => d.kind !== 'flag');
  const flags = dims.filter(d => d.kind === 'flag');

  return (
    <div className="pane" style={{ maxWidth: 1240 }}>

      <div className="two" style={{ gridTemplateColumns: '1fr 380px' }}>
        <div>
          <div className={`verdict ${choice.via ? 'pass' : 'pass_with_warnings'}`}>
            <div>
              <div className="big">{String(choice.chosen?.name ?? 'Nothing')}</div>
              <div className="small">
                {choice.via
                  ? <>matched <strong>{String(choice.via.selector.name)}</strong> — the most specific rule that fits</>
                  : <>nothing matched, so the loan falls back to the default process</>}
              </div>
            </div>
            <span style={{ marginLeft: 'auto' }} className={`chip ${boundVersion ? 'good' : 'warn'}`}>
              {boundVersion ? `binds to v${String(boundVersion.version)}` : 'nothing published'}
            </span>
          </div>

          {choice.ambiguous && (
            <div className="sealed">
              {choice.ambiguous.map(a => String(a.selector.name)).join(' and ')} both match and neither
              is more specific. Which one wins would depend on row order.
            </div>
          )}

          <h2>Selectors</h2>
          <p className="small muted" style={{ margin: '2px 0 10px' }}>
            Green where the term holds for the scenario on the right. A selector matches only
            when every one of its terms does.
          </p>

          {choice.all.map(r => (
            <div
              key={String(r.selector.id)}
              className="constraint"
              style={{ borderLeftColor: r.matched ? 'var(--good)' : 'var(--border)' }}
            >
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                <strong>{String(r.selector.name)}</strong>
                <span className="row small">
                  <span className="muted">specificity {r.specificity} · priority {String(r.selector.priority)}</span>
                  <span className={`chip ${r.matched ? 'good' : ''}`}>{r.matched ? 'matches' : 'no'}</span>
                </span>
              </div>
              {r.terms.length === 0 && <div className="why">No terms — it matches every loan.</div>}
              {r.terms.map(term => (
                <div className="term" key={String(term.term.id)}>
                  <EditableText
                    mono value={term.axis} disabled={!canEdit}
                    onSave={axis_key => commit(`Retarget a selector term`, t => {
                      t.update('workflow_selector_terms', db.keyOf('workflow_selector_terms', term.term), {
                        axis_key,
                        permutation_axis_id: db.rows('permutation_dimensions').find(d => String(d.key) === axis_key)?.id ?? null,
                      });
                    })}
                  />
                  <select
                    className="control" value={term.operator} disabled={!canEdit}
                    onChange={e => commit('Change a selector operator', t => {
                      t.update('workflow_selector_terms', db.keyOf('workflow_selector_terms', term.term), { operator: e.target.value });
                    })}
                  >
                    {OPERATORS.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                  <EditableText
                    wide value={term.values.join(', ')} placeholder="—" disabled={!canEdit || term.operator.startsWith('is_')}
                    onSave={text => commit('Change a selector’s values', t => {
                      t.update('workflow_selector_terms', db.keyOf('workflow_selector_terms', term.term), {
                        values: text.split(',').map(v => v.trim()).filter(Boolean),
                      });
                    })}
                  />
                  <span className={`chip ${term.ok ? 'good' : ''}`} title={term.why}>{term.ok ? '✓' : '·'}</span>
                </div>
              ))}
              <div className="why">{String(r.selector.source_note ?? '')}</div>
            </div>
          ))}

          <p className="small muted" style={{ marginTop: 10 }}>
            Set an operator to something the design does not list and it is refused by{' '}
            <code>workflow_selector_terms_operator_check</code> — which is why the list above
            is a seeded constant and not something an administrator invents.
          </p>
        </div>

        <div>
          <h2>The loan</h2>
          <p className="small muted" style={{ margin: '2px 0 10px' }}>
            Six dimensions and eleven add-ons. The same dials drive the Needs List in P6.
          </p>
          <div className="dials">
            {axes.map(d => (
              <Dial key={String(d.id)} db={db} dim={d} scenario={scenario} onChange={setScenario} />
            ))}
          </div>
          <Field label="Add-ons">
            <div className="flags">
              {flags.map(d => (
                <label className="row small" key={String(d.id)} style={{ gap: 5 }}>
                  <input
                    type="checkbox"
                    checked={scenario[String(d.key)] === true}
                    onChange={e => setScenario(s => ({ ...s, [String(d.key)]: e.target.checked }))}
                  />
                  {String(d.label)}
                </label>
              ))}
            </div>
          </Field>
        </div>
      </div>
    </div>
  );
}

function Dial({
  db, dim, scenario, onChange,
}: {
  db: ReturnType<typeof useApp>['db']; dim: Row; scenario: Scenario;
  onChange(f: (s: Scenario) => Scenario): void;
}) {
  const key = String(dim.key);
  const values = db.rows('permutation_values', { dimension_id: dim.id })
    .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));

  if (dim.kind === 'count') {
    return (
      <Field label={String(dim.label)} hint="a count, so it has no value list">
        <input
          type="number" min={1} max={9} className="control"
          value={Number(scenario[key] ?? 1)}
          onChange={e => onChange(s => ({ ...s, [key]: Number(e.target.value) }))}
        />
      </Field>
    );
  }
  return (
    <Field label={String(dim.label)}>
      <select
        className="control" value={String(scenario[key] ?? '')}
        onChange={e => onChange(s => ({ ...s, [key]: e.target.value }))}
      >
        {values.map(v => <option key={String(v.id)} value={String(v.label)}>{String(v.label)}</option>)}
      </select>
    </Field>
  );
}
