/* What the loan screen shows, and why.

   The order of the checks is the design's, and D-027 is the part that is easy
   to get wrong: **phase gating is applied per group, not per field.** A whole
   group appears when its phase is reached, because "a half-populated group
   reads as broken". A field outside any group is gated on its own stage.

   `gate = 'or'` is the shortcut D-027 needs for one case: Loan Documents are
   hidden until Investor Review, OR immediately for the Closing role. Without it
   the phase gate would lock Closing out of the one tab it exists to use.

   Every decision carries its sentence. "Why is this field not on my screen?" is
   the question this whole layer exists to answer, and an answer that says
   "hidden" without saying why is not an answer. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';
import { evaluateCondition, type Context } from './conditions.ts';

export type Why = 'shown' | 'phase' | 'condition' | 'inactive';

export interface RenderedField {
  field: Row;
  visible: boolean;
  why: Why;
  note: string;
  /** True when a condition could not be decided and the field is shown anyway. */
  reported: boolean;
  /** The option set's values, for an enum. */
  options: Row[];
  computed: Row | null;
  validations: Row[];
}

export interface RenderedGroup {
  group: Row;
  visible: boolean;
  why: Why;
  note: string;
  reported: boolean;
  fields: RenderedField[];
  /** How many instances a repeating group would draw. */
  repeats: number;
}

export interface RenderedTab {
  tab: Row;
  visible: boolean;
  note: string;
  groups: RenderedGroup[];
  /** Fields on the tab that sit outside every group. */
  loose: RenderedField[];
}

export interface FormContext extends Context {
  /** The stage the loan is at, by ordinal. */
  stageOrdinal: number;
  /** How many guarantors, for a repeating group. */
  guarantors?: number;
}

export function renderForm(db: Db, versionId: string, ctx: FormContext): RenderedTab[] {
  const stages = db.rows('stages', { workflow_version_id: versionId });
  const ordinalOf = new Map(stages.map(s => [String(s.id), Number(s.ordinal)]));
  const nameOf = new Map(stages.map(s => [String(s.id), String(s.name)]));

  const tabs = db.rows('tabs', { workflow_version_id: versionId })
    .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
  const groups = db.rows('field_groups', { workflow_version_id: versionId })
    .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
  const fields = db.rows('field_definitions', { workflow_version_id: versionId })
    .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));

  const fieldsByGroup = new Map<string, Row[]>();
  const fieldsByTab = new Map<string, Row[]>();
  for (const f of fields) {
    if (f.field_group_id) {
      const k = String(f.field_group_id);
      fieldsByGroup.set(k, [...(fieldsByGroup.get(k) ?? []), f]);
    } else {
      const k = String(f.entity ?? '');
      fieldsByTab.set(k, [...(fieldsByTab.get(k) ?? []), f]);
    }
  }

  const renderField = (f: Row, inGroup: boolean): RenderedField => {
    const options = f.option_set_id
      ? db.rows('option_values', { option_set_id: f.option_set_id })
        .sort((a, b) => Number(a.ordinal) - Number(b.ordinal))
      : [];
    const computed = f.computed_field_id
      ? db.rows('computed_fields', { id: f.computed_field_id })[0] ?? null
      : null;
    const validations = db.rows('field_validations', { field_definition_id: f.id });
    const base = { field: f, options, computed, validations };

    if (f.active === false) {
      return { ...base, visible: false, why: 'inactive', reported: false, note: 'Retired.' };
    }

    /* A field inside a group is gated by the group, not by itself — D-027. */
    if (!inGroup) {
      const from = f.stage_from_id ? ordinalOf.get(String(f.stage_from_id)) ?? 1 : 1;
      if (from > ctx.stageOrdinal) {
        return {
          ...base, visible: false, why: 'phase', reported: false,
          note: `Appears from ${nameOf.get(String(f.stage_from_id)) ?? 'a later stage'}.`,
        };
      }
    }

    const v = evaluateCondition(db, f.condition_id ? String(f.condition_id) : null, ctx);
    if (!v.value) {
      return { ...base, visible: false, why: 'condition', reported: false, note: v.why };
    }
    return {
      ...base, visible: true, why: 'shown', reported: v.undecided,
      note: v.undecided ? v.why : '',
    };
  };

  return tabs.map((tab): RenderedTab => {
    const mine = groups.filter(g => String(g.tab_id) === String(tab.id));

    const rendered = mine.map((g): RenderedGroup => {
      const own = (fieldsByGroup.get(String(g.id)) ?? []).map(f => renderField(f, true));
      const repeats = g.repeat_kind === 'party' ? Math.max(1, ctx.guarantors ?? 1) : 1;
      const base = { group: g, fields: own, repeats };

      if (g.active === false) {
        return { ...base, visible: false, why: 'inactive', reported: false, note: 'Retired.' };
      }

      const from = g.stage_from_id ? ordinalOf.get(String(g.stage_from_id)) ?? 1 : 1;
      const reached = from <= ctx.stageOrdinal;
      const cond = evaluateCondition(db, g.condition_id ? String(g.condition_id) : null, ctx);
      /* D-027's shortcut: with gate 'or' the condition can stand in for the
         stage. The seed records it on the group's hidden_reason. */
      const orGate = String(g.hidden_reason ?? '').includes('or immediately');

      if (!reached && !(orGate && cond.value)) {
        return {
          ...base, visible: false, why: 'phase', reported: false,
          note: `The ${String(g.label)} group appears from ${nameOf.get(String(g.stage_from_id)) ?? 'a later stage'}. `
            + `Phase gating is applied per group, not per field — D-027.`
            + (orGate ? ` Its condition would have let it through early, and did not: ${cond.why}.` : ''),
        };
      }
      if (reached && !cond.value && !orGate) {
        return { ...base, visible: false, why: 'condition', reported: false, note: cond.why };
      }
      return {
        ...base, visible: true, why: 'shown', reported: cond.undecided,
        note: cond.undecided ? cond.why : '',
      };
    });

    const loose = (fieldsByTab.get(String(tab.key)) ?? []).map(f => renderField(f, false));
    const anything = rendered.some(g => g.visible) || loose.some(f => f.visible);

    return {
      tab, groups: rendered, loose, visible: anything,
      note: anything ? '' : 'Nothing on this tab is visible yet at this stage.',
    };
  });
}

/** How a value of this type is drawn. The three storages are deliberately
    indistinguishable here — that is the point of `field_definitions.storage`. */
export function placeholderFor(f: Row, options: Row[]): string {
  switch (String(f.data_type)) {
    case 'boolean': return 'no';
    case 'enum': return options[0] ? String(options[0].label) : '—';
    case 'multi_enum': return '—';
    case 'money': return '$0';
    case 'percent': return '0%';
    case 'number': return '0';
    case 'date': return 'dd/mm/yyyy';
    case 'datetime': return 'dd/mm/yyyy hh:mm';
    case 'entity_ref': return `pick a ${String(f.entity_ref_kind ?? 'record')}`;
    case 'long_text': return 'notes…';
    default: return '—';
  }
}
