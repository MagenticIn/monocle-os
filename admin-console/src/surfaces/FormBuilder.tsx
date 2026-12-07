/* Tabs & groups — admin_surfaces.key = form_builder.

   The addition the build plan marks rather than slips in: `tabs` and
   `field_groups` need an editor and `field_catalogue` is about fields, not
   about where they sit.

   The loan screen is rendered live beside the editor, at whatever stage and for
   whatever role the header says — because the only way to know whether a phase
   gate is right is to look at the screen it produces. Everything hidden is
   still drawn, greyed, with the sentence that hid it. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { useCommit, useEditable, EditableText, Field, SealedBanner } from '../lib/edit.tsx';
import { renderForm, placeholderFor, type RenderedGroup, type RenderedField } from '../engine/form.ts';
import { conditionToText } from '../engine/conditions.ts';
import type { Row } from '../db/types.ts';

const RENDER_MODES = ['inline', 'popup', 'accordion', 'table', 'read_only_card'];

export function FormBuilder() {
  const { db, version, versionId, user } = useApp();
  const commit = useCommit();
  const { editable, reason } = useEditable();
  const canEdit = editable && user !== 'dan';

  const stages = useMemo(
    () => db.rows('stages', { workflow_version_id: versionId }).sort((a, b) => Number(a.ordinal) - Number(b.ordinal)),
    [db, version, versionId],
  );
  const [stageOrdinal, setStageOrdinal] = useState(1);
  const [role, setRole] = useState('credit');
  const [guarantors, setGuarantors] = useState(2);
  const [tabKey, setTabKey] = useState('sponsor');
  const [selected, setSelected] = useState<string | null>(null);

  const scenario = useMemo(() => {
    const s: Record<string, unknown> = {};
    for (const d of db.rows('permutation_dimensions')) {
      const values = db.rows('permutation_values', { dimension_id: d.id })
        .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
      s[String(d.key)] = d.kind === 'flag' ? false : d.kind === 'count' ? guarantors : String(values[0]?.label ?? '');
    }
    s.property_state = 'CA';
    s.loi_delivery = 'docusign';
    return s;
  }, [db, version, guarantors]);

  const form = useMemo(
    () => renderForm(db, versionId, { scenario, role, stageOrdinal, guarantors }),
    [db, version, versionId, scenario, role, stageOrdinal, guarantors],
  );
  const tab = form.find(t => String(t.tab.key) === tabKey) ?? form[0];
  const roles = useMemo(() => db.rows('roles').sort((a, b) => Number(a.rank) - Number(b.rank)), [db, version]);

  const addGroup = (): void => {
    if (!tab) return;
    const existing = db.rows('field_groups', { tab_id: tab.tab.id });
    commit('Add a group', t => {
      t.insert('field_groups', {
        workflow_version_id: versionId, tab_id: tab.tab.id,
        key: `group_${existing.length + 1}`, label: 'New group',
        ordinal: existing.length + 1, render_mode: 'inline', column_count: 2,
        repeat_kind: 'none', stage_from_id: stages[0]?.id ?? null,
        is_assumption: false, active: true, source_note: 'Added in the form builder',
      });
    });
  };

  const move = (g: Row, by: number): void => {
    const siblings = db.rows('field_groups', { tab_id: g.tab_id })
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
    const i = siblings.findIndex(x => String(x.id) === String(g.id));
    const j = i + by;
    if (i < 0 || j < 0 || j >= siblings.length) return;
    /* Both in one transaction: UNIQUE (tab_id, ordinal) is DEFERRABLE, so the
       moment in the middle where two groups share an ordinal is allowed and the
       end of the transaction is not. */
    commit(`Reorder ${String(g.label)}`, t => {
      t.update('field_groups', db.keyOf('field_groups', siblings[i]), { ordinal: Number(siblings[j].ordinal) });
      t.update('field_groups', db.keyOf('field_groups', siblings[j]), { ordinal: Number(siblings[i].ordinal) });
    });
  };

  const moveToTab = (g: Row, newTabId: string): void => {
    const target = db.rows('field_groups', { tab_id: newTabId });
    commit(`Move ${String(g.label)} to another tab`, t => {
      t.update('field_groups', db.keyOf('field_groups', g), {
        tab_id: newTabId, ordinal: target.length + 1,
      });
    });
  };

  return (
    <div className="builder">
      <div className="builder-list">
        <div style={{ padding: '12px 14px 8px' }}>
          <h2>Tabs</h2>
          <p className="small muted" style={{ marginTop: 2 }}>
            The count is how many groups on that tab are showing right now.
          </p>
        </div>
        {form.map(t => {
          const shown = t.groups.filter(g => g.visible).length;
          return (
            <button
              key={String(t.tab.id)}
              className={`nav ${String(t.tab.key) === tabKey ? 'on' : ''}`}
              onClick={() => { setTabKey(String(t.tab.key)); setSelected(null); }}
            >
              {String(t.tab.label)}
              <span className="nav-count tnum">{shown}/{t.groups.length}</span>
            </button>
          );
        })}
        <div style={{ padding: '14px 14px 0' }}>
          <Field label="Stage" hint="A whole group appears or hides at once — never a single field.">
            <select className="control" value={stageOrdinal} onChange={e => setStageOrdinal(Number(e.target.value))}>
              {stages.map(s => <option key={String(s.id)} value={Number(s.ordinal)}>{String(s.name)}</option>)}
            </select>
          </Field>
          <Field label="Acting as">
            <select className="control" value={role} onChange={e => setRole(e.target.value)}>
              {roles.map(r => <option key={String(r.id)} value={String(r.key)}>{String(r.name)}</option>)}
            </select>
          </Field>
          <Field label="Guarantors" hint="A repeating group draws once per party.">
            <input
              type="number" min={1} max={6} className="control" value={guarantors}
              onChange={e => setGuarantors(Math.max(1, Number(e.target.value)))}
            />
          </Field>
          <p className="small muted" style={{ marginTop: 10 }}>
            Try it: set the stage to Pre-Approval and act as <strong>Closing</strong>. Loan
            Documents appears anyway — the one group with an exception.
          </p>
          <p className="small muted tech" style={{ marginTop: 6 }}>
            D-027. The exception is a <code>gate</code> of <code>'or'</code> on the group —
            a row, not a branch in the software.
          </p>
        </div>
      </div>

      <div className="builder-live">
        <div className="tabstrip">
          {form.map(t => (
            <button
              key={String(t.tab.id)}
              className={`${String(t.tab.key) === tabKey ? 'on' : ''} ${t.visible ? '' : 'empty'}`}
              onClick={() => setTabKey(String(t.tab.key))}
              title={t.visible ? undefined : t.note}
            >
              {String(t.tab.label)}
            </button>
          ))}
        </div>

        {!editable && <div style={{ padding: '12px 14px 0' }}><SealedBanner reason={reason} /></div>}

        {tab && (
          <>
            <div className="row" style={{ padding: '12px 14px 0', justifyContent: 'space-between' }}>
              <span className="small muted">
                {tab.groups.filter(g => g.visible).length} of {tab.groups.length} groups visible at{' '}
                {String(stages.find(s => Number(s.ordinal) === stageOrdinal)?.name ?? '')}
                {tab.loose.length > 0 && ` · ${tab.loose.filter(f => f.visible).length}/${tab.loose.length} loose fields`}
              </span>
              {canEdit && <button className="btn" onClick={addGroup}>+ group</button>}
            </div>

            {tab.groups.map(g => (
              <GroupCard
                key={String(g.group.id)} g={g} editable={canEdit}
                selected={selected === String(g.group.id)}
                onSelect={() => setSelected(String(g.group.id))}
                onMove={by => move(g.group, by)}
              />
            ))}

            {tab.loose.length > 0 && (
              <div className="grp">
                <div className="grp-head">
                  <strong>On the tab itself</strong>
                  <span className="muted small">
                    {tab.loose.length} fields in no group — gated on their own stage rather than by a group
                  </span>
                </div>
                <div className="grp-body">
                  {tab.loose.map(f => <FieldBox key={String(f.field.id)} f={f} />)}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <GroupInspector
        groupId={selected} editable={canEdit} form={form}
        onMoveToTab={moveToTab}
      />
    </div>
  );
}

function GroupCard({ g, editable, selected, onSelect, onMove }: {
  g: RenderedGroup; editable: boolean; selected: boolean;
  onSelect(): void; onMove(by: number): void;
}) {
  const shown = g.fields.filter(f => f.visible);
  return (
    <div className={`grp ${g.visible ? '' : 'hidden'}`} style={selected ? { borderColor: 'var(--accent)' } : undefined}>
      <div className="grp-head">
        <button className="cell" onClick={onSelect}><strong>{String(g.group.label)}</strong></button>
        <span className="tag">{String(g.group.render_mode)}</span>
        {g.group.repeat_kind === 'party' && <span className="tag">×{g.repeats}</span>}
        {g.group.is_assumption === true && <span className="tag assumed">assumed</span>}
        <span className="grow" />
        <span className="muted small">{shown.length}/{g.fields.length}</span>
        {editable && (
          <>
            <button className="btn" style={{ padding: '0 6px' }} onClick={() => onMove(-1)} title="Move up">↑</button>
            <button className="btn" style={{ padding: '0 6px' }} onClick={() => onMove(1)} title="Move down">↓</button>
          </>
        )}
      </div>
      {!g.visible && <div className="grp-why">{g.note}</div>}
      {g.visible && (
        <>
          {g.repeats > 1 && (
            <div className="grp-rep">Drawn once per party — {g.repeats} of them at this setting.</div>
          )}
          <div className="grp-body">
            {g.fields.map(f => <FieldBox key={String(f.field.id)} f={f} />)}
          </div>
          {g.reported && <div className="grp-why">{g.note}</div>}
        </>
      )}
    </div>
  );
}

/* A field, drawn the way the loan screen would draw it.

   The three storages are deliberately indistinguishable here — a `column`
   field and an `overlay` field look identical, which is the whole point of
   field_definitions.storage. The tag is for the administrator, and it is the
   only thing that tells them apart. */
function FieldBox({ f }: { f: RenderedField }) {
  const field = f.field;
  const storage = String(field.storage);
  return (
    <div className={`fld ${f.visible ? '' : 'off'}`} title={f.visible ? undefined : f.note}>
      <span className="lab">
        {String(field.label)}
        {storage !== 'column' && <span className={`tag ${storage}`}>{storage}</span>}
        {field.sensitivity === 'restricted' && <span className="tag restricted">restricted</span>}
        {field.applies_to_ordinal === 'primary' && <span className="tag primary">primary only</span>}
        {field.is_assumption === true && <span className="tag assumed">assumed</span>}
      </span>
      <span className="box">{f.visible ? placeholderFor(field, f.options) : '—'}</span>
      {f.computed && <span className="prov">{String(f.computed.provenance_template)}</span>}
      {!f.visible && <span className="prov">{f.note}</span>}
      {f.reported && <span className="prov">{f.note}</span>}
    </div>
  );
}

function GroupInspector({ groupId, editable, form, onMoveToTab }: {
  groupId: string | null; editable: boolean;
  form: ReturnType<typeof renderForm>;
  onMoveToTab(g: Row, tabId: string): void;
}) {
  const { db, version, versionId } = useApp();
  const commit = useCommit();
  const stages = useMemo(
    () => db.rows('stages', { workflow_version_id: versionId }).sort((a, b) => Number(a.ordinal) - Number(b.ordinal)),
    [db, version, versionId],
  );
  const tabs = useMemo(() => db.rows('tabs', { workflow_version_id: versionId }), [db, version, versionId]);
  const conditions = useMemo(() => db.rows('conditions', { workflow_version_id: versionId }), [db, version, versionId]);

  const found = form.flatMap(t => t.groups).find(g => String(g.group.id) === groupId);
  if (!found) {
    return (
      <aside className="inspector">
        <h2>Nothing selected</h2>
        <p className="small dim" style={{ marginTop: 6 }}>
          Click a group's name. The screen beside this is the loan screen as it would render
          at the stage and role on the left — everything hidden is still drawn, greyed, with
          the sentence that hid it.
        </p>
        <hr className="rule" />
        <h3>Try this</h3>
        <p className="small dim">
          Raise a group's <strong>Appears from</strong> to Internal Review and watch the whole
          group leave the Pre-Approval screen — the group, not the field. A half-populated
          group reads as broken, which is what D-027 settles.
        </p>
      </aside>
    );
  }

  const g = found.group;
  const save = (patch: Record<string, unknown>, label: string): void => {
    commit(label, t => { t.update('field_groups', db.keyOf('field_groups', g), patch); });
  };

  return (
    <aside className="inspector">
      <span className="kind">group</span>
      <h2>{String(g.label)}</h2>
      <hr className="rule" />
      <Field label="Label">
        <EditableText wide value={String(g.label)} disabled={!editable}
          onSave={label => save({ label }, `Rename ${String(g.label)}`)} />
      </Field>
      <Field label="Key">
        <EditableText wide mono value={String(g.key)} disabled={!editable}
          onSave={key => save({ key }, 'Rekey a group')} />
      </Field>
      <Field label="Tab">
        <select className="control" value={String(g.tab_id)} disabled={!editable}
          onChange={e => onMoveToTab(g, e.target.value)}>
          {tabs.sort((a, b) => Number(a.ordinal) - Number(b.ordinal))
            .map(t => <option key={String(t.id)} value={String(t.id)}>{String(t.label)}</option>)}
        </select>
      </Field>
      <Field label="How it opens">
        <select className="control" value={String(g.render_mode)} disabled={!editable}
          onChange={e => save({ render_mode: e.target.value }, 'Change how a group opens')}>
          {RENDER_MODES.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
      </Field>
      <Field label="Appears from" hint="The whole group appears once the loan reaches this stage, and then stays.">
        <select
          className="control" value={String(g.stage_from_id ?? '')} disabled={!editable}
          onChange={e => save({ stage_from_id: e.target.value || null }, `Change when ${String(g.label)} appears`)}
        >
          {stages.map(s => <option key={String(s.id)} value={String(s.id)}>{String(s.name)}</option>)}
        </select>
      </Field>
      <Field label="Condition" hint="A permutation rule on top of the stage.">
        <select
          className="control" value={String(g.condition_id ?? '')} disabled={!editable}
          onChange={e => save({ condition_id: e.target.value || null }, 'Change a group’s condition')}
        >
          <option value="">none</option>
          {conditions.map(c => <option key={String(c.id)} value={String(c.id)}>{String(c.label)}</option>)}
        </select>
      </Field>
      {g.condition_id !== null && g.condition_id !== undefined && (
        <p className="small muted mono">{conditionToText(db, String(g.condition_id))}</p>
      )}
      {g.hidden_reason !== null && g.hidden_reason !== undefined && (
        <p className="small" style={{ marginTop: 8 }}>
          <strong>When hidden, the tab says:</strong> {String(g.hidden_reason)}
        </p>
      )}
      <Field label="Fields">
        <span className="small dim">
          {found.fields.length === 0 ? 'None yet.' : found.fields.map(f => String(f.field.label)).join(', ')}
        </span>
      </Field>
      {g.source_note !== null && g.source_note !== undefined && (
        <p className="source-note"><span className="source-tag">source</span>{String(g.source_note)}</p>
      )}
    </aside>
  );
}
