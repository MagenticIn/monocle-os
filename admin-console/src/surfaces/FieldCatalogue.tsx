/* The field catalogue — admin_surfaces.key = field_catalogue.

   169 fields, filterable, grouped by tab. The inspector is where the hinge
   lives: `storage` is `column` (a typed column on a real table), `overlay` (a
   value in custom_field_values) or `computed` (a formula), and that one column
   is what lets this catalogue describe both the fields already in Jonathan's
   register and every field nobody has thought of yet.

   The three are indistinguishable on the loan screen and different here. That
   is not a nicety; it is the claim the milestone is testing. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { useCommit, useEditable, EditableText, Field, SealedBanner } from '../lib/edit.tsx';
import { DATA_TYPES, STORAGES, APPLIES_TO } from '../engine/forms-rules.ts';
import { conditionToText } from '../engine/conditions.ts';
import { Stat } from './SchemaBrowser.tsx';
import type { Row } from '../db/types.ts';

export function FieldCatalogue() {
  const { db, version, versionId, user } = useApp();
  const commit = useCommit();
  const { editable, reason } = useEditable();
  const canEdit = editable && user !== 'dan';

  const [q, setQ] = useState('');
  const [storageFilter, setStorageFilter] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  const fields = useMemo(
    () => db.rows('field_definitions', { workflow_version_id: versionId }),
    [db, version, versionId],
  );
  const tabs = useMemo(
    () => db.rows('tabs', { workflow_version_id: versionId }).sort((a, b) => Number(a.ordinal) - Number(b.ordinal)),
    [db, version, versionId],
  );
  const groups = useMemo(
    () => new Map(db.rows('field_groups', { workflow_version_id: versionId }).map(g => [String(g.id), g])),
    [db, version, versionId],
  );

  const needle = q.trim().toLowerCase();
  const shown = fields.filter(f => {
    if (storageFilter && String(f.storage) !== storageFilter) return false;
    if (!needle) return true;
    return String(f.key).includes(needle)
      || String(f.label).toLowerCase().includes(needle)
      || String(f.data_type).includes(needle);
  });

  /* Grouped by tab, in the order the tabs sit on screen. */
  const byTab = new Map<string, Row[]>();
  for (const f of shown) {
    const group = f.field_group_id ? groups.get(String(f.field_group_id)) : undefined;
    const tabId = group ? String(group.tab_id) : (tabs.find(t => String(t.key) === String(f.entity))?.id ?? '—');
    byTab.set(String(tabId), [...(byTab.get(String(tabId)) ?? []), f]);
  }

  const add = (): void => {
    const made = commit('Add a field', t => {
      const row = t.insert('field_definitions', {
        workflow_version_id: versionId, key: `field_${fields.length + 1}`,
        label: 'New field', field_group_id: null, data_type: 'text',
        storage: 'overlay', entity: String(tabs[1]?.key ?? 'sponsor'), field: `field_${fields.length + 1}`,
        stage_from_id: db.rows('stages', { workflow_version_id: versionId })
          .sort((a, b) => Number(a.ordinal) - Number(b.ordinal))[0]?.id ?? null,
        col_span: 1, sensitivity: 'none', ordinal: fields.length + 1,
        is_assumption: false, active: true,
        source_note: 'Added in the field catalogue',
      });
      if (row) setSelected(String(row.id));
    });
    void made;
  };

  const counts = {
    column: fields.filter(f => f.storage === 'column').length,
    overlay: fields.filter(f => f.storage === 'overlay').length,
    computed: fields.filter(f => f.storage === 'computed').length,
  };

  return (
    <div className="catalogue">
      <div className="catalogue-table">
        <div className="catalogue-bar">
          <input
            className="control" placeholder={`Filter ${fields.length} fields…`} style={{ width: 210 }}
            value={q} onChange={e => setQ(e.target.value)}
          />
          <select className="control" value={storageFilter} onChange={e => setStorageFilter(e.target.value)}>
            <option value="">every storage</option>
            {STORAGES.map(s => <option key={s} value={s}>{s} · {counts[s as keyof typeof counts]}</option>)}
          </select>
          <span className="small muted">{shown.length} shown</span>
          <span className="grow" />
          {canEdit && <button className="btn primary" onClick={add}>+ field</button>}
        </div>

        {!editable && <div style={{ padding: '12px 14px 0' }}><SealedBanner reason={reason} /></div>}

        <div style={{ padding: '0 0 40px' }}>
          <div className="cards" style={{ margin: '14px 14px 4px' }}>
            <Stat n={counts.column} k="column" sub="a typed column on a real table" />
            <Stat n={counts.overlay} k="overlay" sub="a row in custom_field_values" />
            <Stat n={counts.computed} k="computed" sub="a formula, with its provenance" />
            <Stat n={fields.filter(f => f.is_assumption === true).length} k="assumed" />
          </div>
          <p className="small muted" style={{ padding: '0 14px 10px' }}>
            The three are indistinguishable on the loan screen and different here. That is
            what <code>field_definitions.storage</code> is for — and nothing in the schema
            enforces it, so the validator does.
          </p>

          <table className="grid">
            <thead>
              <tr>
                <th>Field</th><th style={{ width: 150 }}>Key</th><th style={{ width: 100 }}>Type</th>
                <th style={{ width: 90 }}>Storage</th><th style={{ width: 150 }}>Group</th>
              </tr>
            </thead>
            <tbody>
              {tabs.map(tab => {
                const mine = byTab.get(String(tab.id)) ?? [];
                if (!mine.length) return null;
                return (
                  <>
                    <tr className="group-head" key={`h-${String(tab.id)}`}>
                      <td colSpan={5}>{String(tab.label)} · {mine.length}</td>
                    </tr>
                    {mine.map(f => {
                      const group = f.field_group_id ? groups.get(String(f.field_group_id)) : undefined;
                      return (
                        <tr
                          key={String(f.id)} className={selected === String(f.id) ? 'on' : ''}
                          onClick={() => setSelected(String(f.id))}
                        >
                          <td>
                            {String(f.label)}
                            {f.sensitivity === 'restricted' && <span className="tag restricted" style={{ marginLeft: 6 }}>restricted</span>}
                            {f.applies_to_ordinal === 'primary' && <span className="tag primary" style={{ marginLeft: 6 }}>primary only</span>}
                          </td>
                          <td className="mono muted">{String(f.key)}</td>
                          <td className="mono">{String(f.data_type)}</td>
                          <td><span className={`tag ${String(f.storage)}`}>{String(f.storage)}</span></td>
                          <td className="note">{group ? String(group.label) : <span className="muted">on the tab</span>}</td>
                        </tr>
                      );
                    })}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <FieldInspector fieldId={selected} editable={canEdit} onSave={commit} />
    </div>
  );
}

function FieldInspector({ fieldId, editable }: {
  fieldId: string | null; editable: boolean;
  onSave: ReturnType<typeof useCommit>;
}) {
  const { db, version, versionId } = useApp();
  const commit = useCommit();

  const field = fieldId ? db.rows('field_definitions', { id: fieldId })[0] : undefined;
  const optionSets = useMemo(
    () => db.rows('option_sets', { workflow_version_id: versionId }),
    [db, version, versionId],
  );
  const computedFields = useMemo(
    () => db.rows('computed_fields', { workflow_version_id: versionId }),
    [db, version, versionId],
  );
  const conditions = useMemo(
    () => db.rows('conditions', { workflow_version_id: versionId }),
    [db, version, versionId],
  );
  const groups = useMemo(
    () => db.rows('field_groups', { workflow_version_id: versionId }),
    [db, version, versionId],
  );
  const stages = useMemo(
    () => db.rows('stages', { workflow_version_id: versionId }).sort((a, b) => Number(a.ordinal) - Number(b.ordinal)),
    [db, version, versionId],
  );

  if (!field) {
    return (
      <aside className="inspector">
        <h2>Nothing selected</h2>
        <p className="small dim" style={{ marginTop: 6 }}>Pick a field.</p>
        <hr className="rule" />
        <h3>The hinge</h3>
        <p className="small dim">
          <code>storage</code> decides where a value actually lives. Create a field here with
          storage <strong>overlay</strong>, put it in a group, and it renders on the loan
          screen beside fields that are real typed columns — with no migration, and with
          nothing on screen to tell them apart.
        </p>
      </aside>
    );
  }

  const save = (patch: Record<string, unknown>, label: string): void => {
    commit(label, t => { t.update('field_definitions', db.keyOf('field_definitions', field), patch); });
  };

  const options = field.option_set_id
    ? db.rows('option_values', { option_set_id: field.option_set_id }).sort((a, b) => Number(a.ordinal) - Number(b.ordinal))
    : [];
  const computed = field.computed_field_id
    ? db.rows('computed_fields', { id: field.computed_field_id })[0]
    : undefined;
  const validations = db.rows('field_validations', { field_definition_id: field.id });
  const set = field.option_set_id ? db.rows('option_sets', { id: field.option_set_id })[0] : undefined;

  return (
    <aside className="inspector">
      <span className="kind">field</span>
      <h2>{String(field.label)}</h2>
      <hr className="rule" />
      <Field label="Label">
        <EditableText wide value={String(field.label)} disabled={!editable}
          onSave={label => save({ label }, `Rename ${String(field.label)}`)} />
      </Field>
      <Field label="Key">
        <EditableText wide mono value={String(field.key)} disabled={!editable}
          onSave={key => save({ key }, 'Rekey a field')} />
      </Field>
      <Field label="Type">
        <select className="control" value={String(field.data_type)} disabled={!editable}
          onChange={e => save({ data_type: e.target.value }, 'Change a field’s type')}>
          {DATA_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </Field>
      <Field
        label="Storage"
        hint="column — a typed column on a real table · overlay — a row in custom_field_values · computed — a formula"
      >
        <select className="control" value={String(field.storage)} disabled={!editable}
          onChange={e => save({ storage: e.target.value }, 'Change where a field is stored')}>
          {STORAGES.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </Field>
      <Field label="Group">
        <select className="control" value={String(field.field_group_id ?? '')} disabled={!editable}
          onChange={e => save({ field_group_id: e.target.value || null }, 'Move a field to another group')}>
          <option value="">on the tab itself</option>
          {groups.sort((a, b) => String(a.label).localeCompare(String(b.label)))
            .map(g => <option key={String(g.id)} value={String(g.id)}>{String(g.label)}</option>)}
        </select>
      </Field>
      <Field label="Appears from" hint="Only used when the field is in no group — otherwise the group's stage decides.">
        <select className="control" value={String(field.stage_from_id ?? '')} disabled={!editable}
          onChange={e => save({ stage_from_id: e.target.value || null }, 'Change when a field appears')}>
          {stages.map(s => <option key={String(s.id)} value={String(s.id)}>{String(s.name)}</option>)}
        </select>
      </Field>

      {(field.data_type === 'enum' || field.data_type === 'multi_enum') && (
        <>
          <Field label="Option set">
            <select className="control" value={String(field.option_set_id ?? '')} disabled={!editable}
              onChange={e => save({ option_set_id: e.target.value || null }, 'Change a field’s option set')}>
              <option value="">none</option>
              {optionSets.map(o => <option key={String(o.id)} value={String(o.id)}>{String(o.name)}</option>)}
            </select>
          </Field>
          <p className="small dim">
            {options.length
              ? options.map(o => String(o.label)).join(' · ')
              : set?.extensible
                ? 'Open — what the choices are is not written down anywhere, so the first value entered becomes one.'
                : 'No values. This field offers an empty list.'}
          </p>
        </>
      )}

      {String(field.storage) === 'computed' && (
        <>
          <Field label="Calculation">
            <select className="control" value={String(field.computed_field_id ?? '')} disabled={!editable}
              onChange={e => save({ computed_field_id: e.target.value || null }, 'Change which calculation a field shows')}>
              <option value="">none</option>
              {computedFields.map(c => <option key={String(c.id)} value={String(c.id)}>{String(c.name)}</option>)}
            </select>
          </Field>
          {computed && (
            <>
              <p className="small"><strong>{String(computed.formula_kind)}</strong> → {String(computed.result_type)}</p>
              <p className="small dim">{String(computed.provenance_template)}</p>
              <p className="small muted">
                It reads:{' '}
                {db.rows('computed_field_inputs', { computed_field_id: computed.id })
                  .map(i => String(i.input_key)).join(', ') || 'nothing'}
              </p>
            </>
          )}
        </>
      )}

      <Field label="Condition">
        <select className="control" value={String(field.condition_id ?? '')} disabled={!editable}
          onChange={e => save({ condition_id: e.target.value || null }, 'Change a field’s condition')}>
          <option value="">none</option>
          {conditions.map(c => <option key={String(c.id)} value={String(c.id)}>{String(c.label)}</option>)}
        </select>
      </Field>
      {field.condition_id !== null && field.condition_id !== undefined && (
        <p className="small muted mono">{conditionToText(db, String(field.condition_id))}</p>
      )}

      <Field
        label="Inside a repeating group"
        hint="Disclosures Status is the one the record singles out — Guarantor 1 only."
      >
        <select className="control" value={String(field.applies_to_ordinal ?? '')} disabled={!editable}
          onChange={e => save({ applies_to_ordinal: e.target.value || null }, 'Change who a field applies to')}>
          <option value="">not in a repeating group</option>
          {APPLIES_TO.map(a => <option key={a} value={a}>{a}</option>)}
        </select>
      </Field>

      <Field label="Sensitivity">
        <select className="control" value={String(field.sensitivity ?? 'none')} disabled={!editable}
          onChange={e => save({ sensitivity: e.target.value }, 'Change a field’s sensitivity')}>
          {['none', 'internal', 'restricted'].map(a => <option key={a} value={a}>{a}</option>)}
        </select>
      </Field>

      {validations.length > 0 && (
        <>
          <hr className="rule" />
          <h3>Validations · {validations.length}</h3>
          <ul className="effect-list">
            {validations.map(v => (
              <li key={String(v.id)}>
                <span className="effect-kind">{String(v.kind)}</span>
                <span className="muted">blocks {String(v.blocks_action)}</span>
                <span className="effect-when">{String(v.message)}</span>
              </li>
            ))}
          </ul>
          <p className="small muted" style={{ marginTop: 6 }}>
            <code>CHECK (message IS NOT NULL)</code> — a rule that cannot explain itself is
            not allowed.
          </p>
        </>
      )}

      {field.help_text !== null && field.help_text !== undefined && (
        <p className="small" style={{ marginTop: 10 }}>{String(field.help_text)}</p>
      )}
      {field.source_note !== null && field.source_note !== undefined && (
        <p className="source-note">
          <span className={`source-tag ${String(field.source_note).startsWith('ASSUMED') ? 'assumed' : ''}`}>
            {String(field.source_note).startsWith('ASSUMED') ? 'assumed' : 'source'}
          </span>
          {String(field.source_note)}
        </p>
      )}
    </aside>
  );
}
