/* The form builder's validator rules.

   Two of them exist because the design does not have a CHECK for them, and it
   is worth being plain about which: `field_definitions` carries exactly one
   enforced constraint — UNIQUE (workflow_version_id, key) — so neither
   `data_type` nor `storage` is constrained on the row at all. The plan calls
   `storage` "the hinge of the whole design"; nothing in the schema stops it
   being the word "banana". So the hinge is checked here, and the Coverage
   screen says why it has to be. */


import type { Finding, Rule } from './validator.ts';

/* The design's own vocabulary, from the column notes on field_definitions. */
export const DATA_TYPES = [
  'text', 'long_text', 'number', 'money', 'percent', 'date', 'datetime',
  'boolean', 'enum', 'multi_enum', 'entity_ref', 'file', 'computed',
];
export const STORAGES = ['column', 'overlay', 'computed'];
export const APPLIES_TO = ['all', 'primary', 'non_primary'];

const find = (
  code: string, severity: 'error' | 'warning', entityType: string,
  entityId: string | null, key: string, path: string, message: string,
): Finding => ({ code, severity, entityType, entityId, entityKey: key, path, message });

const fieldVocabulary: Rule = {
  code: 'field_vocabulary', severity: 'error', step: 'P3',
  about: 'Every field says what it is, in words the platform knows',
  run(db, versionId) {
    const out: Finding[] = [];
    for (const f of db.rows('field_definitions', { workflow_version_id: versionId })) {
      const key = String(f.key);
      const id = String(f.id);
      if (!DATA_TYPES.includes(String(f.data_type))) {
        out.push(find('field_data_type_unknown', 'error', 'field_definitions', id, key,
          `field_definitions.${key}.data_type`,
          `${String(f.label)} has data_type "${String(f.data_type)}", which is not one the platform renders. Nothing in the schema refuses it — field_definitions carries one constraint, and it is the unique key.`));
      }
      if (!STORAGES.includes(String(f.storage))) {
        out.push(find('field_storage_unknown', 'error', 'field_definitions', id, key,
          `field_definitions.${key}.storage`,
          `${String(f.label)} has storage "${String(f.storage)}". It has to be column, overlay or computed — that one column is what lets the catalogue describe both the fields already in the register and the ones nobody has thought of yet.`));
      }
      if (f.applies_to_ordinal !== null && f.applies_to_ordinal !== undefined
        && !APPLIES_TO.includes(String(f.applies_to_ordinal))) {
        out.push(find('field_applies_to_unknown', 'error', 'field_definitions', id, key,
          `field_definitions.${key}.applies_to_ordinal`,
          `${String(f.label)} applies to "${String(f.applies_to_ordinal)}" inside a repeating group. It has to be all, primary or non_primary.`));
      }
    }
    return out;
  },
};

const enumNeedsOptions: Rule = {
  code: 'enum_needs_options', severity: 'error', step: 'P3',
  about: 'A field offering a choice has something to choose from',
  run(db, versionId) {
    const out: Finding[] = [];
    for (const f of db.rows('field_definitions', { workflow_version_id: versionId })) {
      const type = String(f.data_type);
      if (type !== 'enum' && type !== 'multi_enum') continue;
      if (f.active === false) continue;
      if (!f.option_set_id) {
        out.push(find('enum_without_option_set', 'error', 'field_definitions', String(f.id), String(f.key),
          `field_definitions.${String(f.key)}.option_set_id`,
          `${String(f.label)} is a choice with nothing to choose from. It needs an option set.`));
        continue;
      }
      const values = db.rows('option_values', { option_set_id: f.option_set_id })
        .filter(v => v.active !== false);
      if (values.length) continue;
      const set = db.rows('option_sets', { id: f.option_set_id })[0];
      /* An extensible set with no values is not broken — it is a list nobody
         has written down yet, and the first value entered becomes one. It is
         still worth seeing, so it is a warning rather than silence. */
      if (set?.extensible === true) {
        out.push(find('option_set_open', 'warning', 'option_sets', String(f.option_set_id),
          String(set.key), 'option_values',
          `${String(f.label)} is a choice, and what the choices are is not written down anywhere. Until somebody says, anything typed becomes one.`));
        continue;
      }
      out.push(find('option_set_without_values', 'error', 'option_sets', String(f.option_set_id),
        String(set?.key ?? ''), 'option_values',
        `${String(set?.name ?? 'An option set')} has no values, so ${String(f.label)} offers an empty list.`));
    }
    return out;
  },
};

const computedInputs: Rule = {
  code: 'computed_inputs', severity: 'error', step: 'P3',
  about: 'A calculated value can still find what it reads',
  run(db, versionId) {
    const out: Finding[] = [];
    const computed = db.rows('computed_fields', { workflow_version_id: versionId });
    for (const c of computed) {
      if (c.active === false) continue;
      const inputs = db.rows('computed_field_inputs', { computed_field_id: c.id });
      if (!inputs.length) {
        out.push(find('computed_field_without_inputs', 'warning', 'computed_fields', String(c.id),
          String(c.key), `computed_fields.${String(c.key)}`,
          `${String(c.name)} reads nothing, so it will always be empty.`));
        continue;
      }
      for (const i of inputs) {
        if (String(i.input_kind) === 'field' && !i.field_definition_id) {
          out.push(find('computed_field_input_missing', 'error', 'computed_field_inputs', String(i.id),
            String(i.input_key), `computed_fields.${String(c.key)}.${String(i.input_key)}`,
            `${String(c.name)} reads a field called "${String(i.input_key)}" that is not in this version. Something it depended on was deleted.`));
        }
        if (String(i.input_kind) === 'computed_field' && !i.input_computed_field_id) {
          out.push(find('computed_field_input_missing', 'error', 'computed_field_inputs', String(i.id),
            String(i.input_key), `computed_fields.${String(c.key)}.${String(i.input_key)}`,
            `${String(c.name)} reads another calculation that is not in this version.`));
        }
      }
    }
    /* A field whose storage says computed but which names no calculation. */
    for (const f of db.rows('field_definitions', { workflow_version_id: versionId })) {
      if (String(f.storage) !== 'computed' || f.computed_field_id) continue;
      out.push(find('computed_field_not_named', 'error', 'field_definitions', String(f.id), String(f.key),
        `field_definitions.${String(f.key)}.computed_field_id`,
        `${String(f.label)} is stored as a calculation but does not say which one.`));
    }
    return out;
  },
};

const groupPlacement: Rule = {
  code: 'group_placement', severity: 'warning', step: 'P3',
  about: 'Every group is on a tab, and has something on it',
  run(db, versionId) {
    const out: Finding[] = [];
    const tabs = new Map(db.rows('tabs', { workflow_version_id: versionId }).map(t => [String(t.id), t]));
    const fields = db.rows('field_definitions', { workflow_version_id: versionId });
    const used = new Set(fields.map(f => String(f.field_group_id)));

    for (const g of db.rows('field_groups', { workflow_version_id: versionId })) {
      if (g.active === false) continue;
      const tab = tabs.get(String(g.tab_id));
      if (!tab) {
        out.push(find('group_without_tab', 'error', 'field_groups', String(g.id), String(g.key), 'field_groups.tab_id',
          `${String(g.label)} is not on any tab in this version. A group can never point at a tab from another version — the composite foreign key sees to that — so this one points at nothing.`));
        continue;
      }
      if (!used.has(String(g.id))) {
        out.push(find('group_without_fields', 'warning', 'field_groups', String(g.id), String(g.key), 'field_groups',
          `${String(g.label)} on ${String(tab.label)} has no fields.`));
      }
      /* A repeating group has to say what it repeats over. */
      if (String(g.repeat_kind) === 'party' && !g.repeat_party_role) {
        out.push(find('repeater_without_role', 'warning', 'field_groups', String(g.id), String(g.key),
          'field_groups.repeat_party_role',
          `${String(g.label)} repeats once per party but does not say which kind of party.`));
      }
    }
    return out;
  },
};

const orphanFields: Rule = {
  code: 'orphan_fields', severity: 'warning', step: 'P3',
  about: 'A field outside every group still belongs somewhere',
  run(db, versionId) {
    const out: Finding[] = [];
    const tabKeys = new Set(db.rows('tabs', { workflow_version_id: versionId }).map(t => String(t.key)));
    const grouped = new Set(
      db.rows('field_groups', { workflow_version_id: versionId }).map(g => String(g.id)),
    );
    for (const f of db.rows('field_definitions', { workflow_version_id: versionId })) {
      if (f.active === false) continue;
      if (f.field_group_id) {
        if (!grouped.has(String(f.field_group_id))) {
          out.push(find('field_in_missing_group', 'error', 'field_definitions', String(f.id), String(f.key),
            `field_definitions.${String(f.key)}.field_group_id`,
            `${String(f.label)} is in a group that is not in this version.`));
        }
        continue;
      }
      /* Ungrouped fields are placed by `entity`, which is the tab key here. */
      if (!tabKeys.has(String(f.entity))) {
        out.push(find('field_without_a_home', 'warning', 'field_definitions', String(f.id), String(f.key),
          `field_definitions.${String(f.key)}.entity`,
          `${String(f.label)} is in no group and names no tab, so it renders nowhere.`));
      }
    }
    return out;
  },
};

export const FORM_RULES: Rule[] = [
  fieldVocabulary, enumNeedsOptions, computedInputs, groupPlacement, orphanFields,
];
