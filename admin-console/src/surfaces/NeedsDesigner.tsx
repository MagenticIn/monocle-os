/* The Needs List designer — admin_surfaces.key = requirement_catalogue.

   Permutations on the left, the rules in the middle, the generated list on the
   right, all updating as you turn a dial. It is the one genuinely automatic
   thing in Phase 1, and the design generalises it: the same engine builds the
   closing checklist, and the same dials pick which workflow the loan runs —
   which is why the selector's answer sits at the top of the dials rather than
   on a screen of its own.

   Two requirements govern the whole screen.

   **Every item names the rule that put it there.** `provenance_text` is NOT
   NULL because "a rule that cannot explain itself does not go on a client's
   list", and the dial and value are links rather than a sentence somebody
   typed.

   **A rebuild never silently loses work.** An item the client has touched is
   retained, not retired, and the diff says which and why. `items_retained` is
   the count the design says must never be silently zero. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { useTourCommands } from '../lib/tour.tsx';
import { useCommit, useEditable, Field } from '../lib/edit.tsx';
import { generate, rebuild, recordRun, type Existing, type GeneratedItem, type Rebuild } from '../engine/needs.ts';
import { chooseWorkflow, publishedVersionOf } from '../engine/selector.ts';
import { conditionToText } from '../engine/conditions.ts';
import { Stat } from './SchemaBrowser.tsx';
import type { Row } from '../db/types.ts';

export function NeedsDesigner() {
  const { db, version, user, versionId } = useApp();
  const { editable } = useEditable();
  const commit = useCommit();
  const canEdit = editable && user !== 'dan';

  const dimensions = useMemo(
    () => db.rows('permutation_dimensions').filter(d => d.active !== false)
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal)),
    [db, version],
  );
  const list = db.rows('requirement_lists')[0];

  const [dials, setDials] = useState<Record<string, unknown>>(() => {
    const d: Record<string, unknown> = {};
    for (const dim of db.rows('permutation_dimensions')) {
      const values = db.rows('permutation_values', { dimension_id: dim.id })
        .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
      d[String(dim.key)] = dim.kind === 'flag' ? false : dim.kind === 'count' ? 1 : String(values[0]?.label ?? '');
    }
    return d;
  });

  /* What is "on the loan" — the last list that was built, plus anything a
     person has done to it. */
  const [onLoan, setOnLoan] = useState<Existing[] | null>(null);
  const [diff, setDiff] = useState<Rebuild | null>(null);

  const generated = useMemo(
    () => (list ? generate(db, String(list.id), dials) : null),
    [db, version, list, dials],
  );
  const choice = useMemo(
    () => chooseWorkflow(db, dials as Record<string, string | number | boolean | null>),
    [db, version, dials],
  );
  const boundVersion = choice.chosen ? publishedVersionOf(db, String(choice.chosen.id)) : null;

  const items = generated?.items ?? [];
  const removedByKey = new Map((onLoan ?? []).filter(i => i.removedReason).map(i => [i.key, i]));

  const build = (): void => {
    if (!generated) return;
    const before = onLoan ?? [];
    const result = rebuild(before, generated.items);
    setDiff(result);
    setOnLoan(generated.items.map(i => {
      const prior = before.find(p => p.key === i.key);
      return {
        key: i.key, label: i.label, ordinal: i.ordinal,
        touched: prior?.touched ?? false, submitted: prior?.submitted ?? false,
        manual: prior?.manual ?? false, removedReason: prior?.removedReason ?? null,
        reasonKeys: i.reasons.map(r => r.ruleKey),
      };
    }).concat(
      /* Retentions stay on the loan even though no rule asks for them. */
      result.lines.filter(l => l.outcome.startsWith('retained') && !generated.items.some(i => i.key === l.key))
        .map(l => before.find(p => p.key === l.key)!)
        .filter(Boolean),
    ));
    if (list) {
      recordRun(db, 'l-2411', String(list.id), dials, result, {
        trigger: 'permutations_saved', actor: 'u-priya',
      });
    }
  };

  /* ── What the tour drives ───────────────────────────────────────────────
     Four rows: the item, the condition it depends on, the node that holds the
     comparison, and the rule. The condition and its root node point at each
     other, which is why the condition is written first with no root and
     pointed at the node once the node exists. */
  const NEW_KEY = 'flood_elevation_certificate';

  const addRequirement = (): void => {
    if (!list) return;
    if (db.rows('requirement_types').some(t => String(t.key) === NEW_KEY)) return;
    commit('Add · Flood Elevation Certificate', t => {
      t.insert('requirement_types', {
        list_id: list.id, key: NEW_KEY,
        label: 'Flood Elevation Certificate',
        borrower_label: 'Flood elevation certificate',
        group_key: 'Property', subject_scope: 'loan',
        internal: false, borrower_facing: true, locked_to_borrower: false,
        ordinal: 90, active: true,
        default_routing: 'immediate', carry_over_mode: 'offer',
        expected_file_count: 1, review_path_key: 'third_party',
        signature_channel: null, validity_days: 365, per_guarantor: false,
        source_note: 'Added on screen — the guided tour',
      });
    });
  };

  const addRule = (): void => {
    if (!list) return;
    const type = db.rows('requirement_types').find(t => String(t.key) === NEW_KEY);
    if (!type) return;
    if (db.rows('needs_rules').some(r => String(r.name).includes('flood'))) return;
    const variable = db.rows('condition_variables').find(v => String(v.key) === 'property_type');

    commit('Add · the rule that asks for it', t => {
      const condition = t.insert('conditions', {
        workflow_version_id: versionId, key: 'needs_flood_mfr',
        label: 'Property type is MFR', purpose: 'needs_rule',
        root_node_id: null, default_message: 'Property type is MFR',
        severity: 'advisory', is_system: false, validation_state: 'valid',
        max_nodes: 16, is_assumption: false, active: true,
        source_note: 'Written on screen — the guided tour',
        created_by: 'u-priya',
      });
      if (!condition) return;
      const node = t.insert('condition_nodes', {
        condition_id: condition.id, parent_id: null, ordinal: 0,
        node_type: 'compare', variable_id: variable?.id ?? null,
        operator: 'eq', value_json: 'MFR', negate: false, note: 'property_type',
      });
      if (!node) return;
      t.update('conditions', db.keyOf('conditions', condition), { root_node_id: node.id });
      t.insert('needs_rules', {
        list_id: list.id, name: 'flood-mfr · Flood Elevation Certificate',
        effect: 'add', action: 'add',
        requirement_type_id: type.id,
        provenance_text: 'Because this is a multifamily property',
        condition: { condition_id: condition.id, dimension_key: 'property_type', rule_key: 'flood-mfr' },
        ordinal: 90, active: true, version: 1,
        effective_from: new Date().toISOString(),
        source_note: 'Written on screen — the guided tour',
      });
    });
  };

  useTourCommands({
    'needs.setDial': (args) => {
      const a = args as { key: string; value: unknown };
      setDials(d => ({ ...d, [a.key]: a.value }));
    },
    'needs.addRequirement': addRequirement,
    'needs.addRule': addRule,
    'needs.build': () => build(),
  });

  const markNotNeeded = (item: GeneratedItem): void => {
    const reason = prompt(
      'Credit may mark an item not needed, and the reason is mandatory.\n\n'
      + 'The item goes to the drawer rather than being deleted — requirement_list_actions.soft_only is CHECKed true, '
      + 'so the engine has no hard-delete path at all.',
      '',
    );
    if (!reason) return;
    const before = onLoan ?? items.map(i => ({
      key: i.key, label: i.label, ordinal: i.ordinal, touched: false,
      submitted: false, manual: false, removedReason: null, reasonKeys: i.reasons.map(r => r.ruleKey),
    }));
    setOnLoan(before.map(i => (i.key === item.key ? { ...i, removedReason: reason } : i)));
  };

  const touch = (item: GeneratedItem): void => {
    const before = onLoan ?? items.map(i => ({
      key: i.key, label: i.label, ordinal: i.ordinal, touched: false,
      submitted: false, manual: false, removedReason: null, reasonKeys: i.reasons.map(r => r.ruleKey),
    }));
    setOnLoan(before.map(i => (i.key === item.key ? { ...i, submitted: true, touched: true } : i)));
  };

  const byGroup = new Map<string, GeneratedItem[]>();
  for (const i of items) byGroup.set(i.group, [...(byGroup.get(i.group) ?? []), i]);

  const rules = generated?.rules ?? [];
  const rulesByGroup = new Map<string, typeof rules>();
  for (const r of rules) {
    const type = db.rows('requirement_types', { id: r.rule.requirement_type_id })[0];
    const group = String(type?.group_key ?? '—');
    rulesByGroup.set(group, [...(rulesByGroup.get(group) ?? []), r]);
  }

  return (
    <div className="needs">
      <div className="needs-dials" data-tour="needs-dials">
        <h2>The loan</h2>
        <p className="small muted" style={{ margin: '2px 0 10px' }}>
          Describe a loan, and watch what it would be asked for. The same dials also decide
          which process the loan runs.
        </p>

        <div className={`verdict ${choice.via ? 'pass' : 'pass_with_warnings'}`} style={{ padding: '9px 11px' }}>
          <div>
            <div className="small" style={{ fontWeight: 600 }}>{String(choice.chosen?.name ?? '—')}</div>
            <div className="small">
              {choice.via ? `via ${String(choice.via.selector.name)}` : 'the fallback'}
              {boundVersion ? ` · v${String(boundVersion.version)}` : ''}
            </div>
          </div>
        </div>

        {dimensions.filter(d => d.kind !== 'flag').map(d => (
          <Dial key={String(d.id)} dim={d} dials={dials} setDials={setDials} />
        ))}
        <Field label="Add-ons">
          <div className="flags">
            {dimensions.filter(d => d.kind === 'flag').map(d => (
              <label className="row small" key={String(d.id)} style={{ gap: 5 }}>
                <input
                  type="checkbox" checked={dials[String(d.key)] === true}
                  onChange={e => setDials({ ...dials, [String(d.key)]: e.target.checked })}
                />
                {String(d.label)}
              </label>
            ))}
          </div>
        </Field>

        <hr className="rule" />
        <button className="btn primary" onClick={build} disabled={!generated}>
          {onLoan ? 'Rebuild the list' : 'Build the list'}
        </button>
        <p className="small muted" style={{ marginTop: 8 }}>
          A rebuild adds what is now needed and retires what is not. It never removes
          something the client has already sent.
        </p>
        <p className="small muted tech" style={{ marginTop: 6 }}>
          {db.count('requirement_generation_runs')} run{db.count('requirement_generation_runs') === 1 ? '' : 's'} in{' '}
          <code>requirement_generation_runs</code> · {db.count('requirement_generation_diffs')} diff lines
        </p>
      </div>

      <div className="needs-rules" data-tour="needs-rules">
        <div className="topbar" style={{ position: 'sticky', top: 0, zIndex: 4 }}>
          <strong style={{ fontSize: 14 }}>Rules</strong>
          <span className="small muted">
            {rules.filter(r => r.fired).length} of {rules.length} fire for this loan
          </span>
        </div>
        {[...rulesByGroup.entries()].map(([group, mine]) => (
          <div key={group}>
            <div className="rulegroup">{group} · {mine.filter(r => r.fired).length}/{mine.length}</div>
            {mine.map(r => {
              const meta = (r.rule.condition as { condition_id?: string } | null) ?? {};
              return (
                <div className={`rulerow ${r.fired ? '' : 'off'}`} key={String(r.rule.id)}>
                  <span className={`dot ${r.fired ? 'on' : 'off'}`}>{r.fired ? '●' : '○'}</span>
                  <span>{String(r.rule.provenance_text)}</span>
                  <span className="muted small">{r.produced || ''}</span>
                  <span className="why">
                    {String(db.rows('requirement_types', { id: r.rule.requirement_type_id })[0]?.borrower_label ?? '')}
                    {meta.condition_id && <span className="tech"> · <code>{conditionToText(db, meta.condition_id)}</code></span>}
                    {!r.fired && <> — {r.why}</>}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="needs-list" data-tour="needs-list">
        <div className="topbar" style={{ position: 'sticky', top: 0, zIndex: 4 }}>
          <strong style={{ fontSize: 14 }}>The list</strong>
          <span className="small muted">
            {items.length} items · {items.filter(i => i.borrowerFacing).length} the client sees
          </span>
        </div>

        {diff && (
          <div style={{ padding: '12px 12px 0' }}>
            <div className="cards" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
              <Stat n={diff.added} k="added" />
              <Stat n={diff.kept} k="kept" />
              <Stat n={diff.retired} k="retired" />
              <Stat n={diff.retained} k="retained" sub={diff.retained ? 'work that survived' : 'none this time'} />
            </div>
            <details open={diff.retained > 0 || diff.retired > 0}>
              <summary className="small muted" style={{ cursor: 'pointer', padding: '4px 0 8px' }}>
                The diff, in full — {diff.lines.length} lines
              </summary>
              {diff.lines.map((l, i) => (
                <div className="diffline" key={`${l.key}-${i}`}>
                  <span className={`o ${l.outcome}`}>{l.outcome.replace(/_/g, ' ')}</span>
                  <div>
                    {l.label}{l.ordinal ? ` · Guarantor ${l.ordinal}` : ''}
                    <div className="small muted">{l.explanation}</div>
                  </div>
                </div>
              ))}
            </details>
            <hr className="rule" />
          </div>
        )}

        {[...byGroup.entries()].map(([group, mine]) => (
          <div key={group}>
            <div className="rulegroup">{group} · {mine.length}</div>
            {mine.map(i => {
              const removed = removedByKey.get(i.key);
              const state = (onLoan ?? []).find(x => x.key === i.key);
              return (
                <div className={`item ${removed ? 'removed' : ''} ${i.borrowerFacing ? '' : 'internal'}`} key={i.key}>
                  <span className="ord">{i.ordinal ? `G${i.ordinal}` : ''}</span>
                  <span>
                    {i.label}
                    {i.signature && <span className="tag" style={{ marginLeft: 6 }}>{i.signature}</span>}
                    {!i.borrowerFacing && <span className="tag" style={{ marginLeft: 6 }}>internal</span>}
                    {state?.submitted && <span className="tag primary" style={{ marginLeft: 6 }}>uploaded</span>}
                  </span>
                  <span className="row">
                    {canEdit && !removed && (
                      <>
                        <button className="btn" style={{ padding: '0 5px' }} title="Pretend the client uploaded it" onClick={() => touch(i)}>↑</button>
                        <button className="btn" style={{ padding: '0 5px' }} title="Mark not needed — Credit only, reason required" onClick={() => markNotNeeded(i)}>×</button>
                      </>
                    )}
                  </span>
                  <span className="why">
                    {removed
                      ? <>Not needed — <b>{removed.removedReason}</b></>
                      : i.reasons.map((r, n) => (
                        <span key={n}>
                          {n > 0 && ' · '}
                          {r.text}
                          {r.dimensionLabel && <> (<b>{r.dimensionLabel}</b> is {r.valueLabel})</>}
                        </span>
                      ))}
                  </span>
                </div>
              );
            })}
          </div>
        ))}

        {items.length === 0 && (
          <p className="small dim" style={{ padding: 14 }}>No rule fires for this loan.</p>
        )}
      </div>
    </div>
  );
}

function Dial({ dim, dials, setDials }: {
  dim: Row; dials: Record<string, unknown>; setDials(d: Record<string, unknown>): void;
}) {
  const { db } = useApp();
  const key = String(dim.key);
  const values = db.rows('permutation_values', { dimension_id: dim.id })
    .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));

  if (dim.kind === 'count') {
    return (
      <Field label={String(dim.label)} hint="a count, so it has no value list">
        <input
          type="number" min={1} max={6} className="control" value={Number(dials[key] ?? 1)}
          onChange={e => setDials({ ...dials, [key]: Math.max(1, Number(e.target.value)) })}
        />
      </Field>
    );
  }
  return (
    <Field label={String(dim.label)}>
      <select className="control" value={String(dials[key] ?? '')} onChange={e => setDials({ ...dials, [key]: e.target.value })}>
        {values.map(v => <option key={String(v.id)} value={String(v.label)}>{String(v.label)}</option>)}
      </select>
    </Field>
  );
}
