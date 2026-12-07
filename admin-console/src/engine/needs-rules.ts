/* The Needs List's own validator rules.

   Two of them are about the thing the design says outright: a rule that cannot
   explain itself does not go on a client's list, and an item nobody asked for
   is an item nobody can remove. */

import type { Finding, Rule } from './validator.ts';

const find = (
  code: string, severity: 'error' | 'warning', entityType: string,
  entityId: string | null, key: string, path: string, message: string,
): Finding => ({ code, severity, entityType, entityId, entityKey: key, path, message });

const rulesExplainThemselves: Rule = {
  code: 'needs_rules_explain', severity: 'error', step: 'P6',
  about: 'Every rule can say why it fired, and names something to ask for',
  run(db) {
    const out: Finding[] = [];
    const types = new Map(db.rows('requirement_types').map(t => [String(t.id), t]));
    const conditions = new Map(db.rows('conditions').map(c => [String(c.id), c]));

    for (const r of db.rows('needs_rules')) {
      if (r.active === false) continue;
      const id = String(r.id);
      const key = String(r.name ?? id);
      const path = 'needs_rules';

      if (!r.provenance_text) {
        out.push(find('needs_rule_without_provenance', 'error', 'needs_rules', id, key, path,
          `A rule adds an item without saying why. A rule that cannot explain itself does not go on a client's list.`));
      }
      const type = types.get(String(r.requirement_type_id));
      if (!type) {
        out.push(find('needs_rule_without_item', 'error', 'needs_rules', id, key, path,
          `${String(r.provenance_text ?? 'A rule')} asks for an item that is not in the catalogue.`));
        continue;
      }
      if (type.active === false) {
        out.push(find('needs_rule_names_retired_item', 'warning', 'needs_rules', id, key, path,
          `${String(r.provenance_text ?? 'A rule')} asks for ${String(type.borrower_label)}, which is retired.`));
      }
      /* The condition lives in the `condition` jsonb because nothing else on
         this table can hold it — see the Audit screen. A rule pointing at a
         condition that has gone is a rule that fires for every loan. */
      const meta = (r.condition as { condition_id?: string } | null) ?? {};
      if (meta.condition_id && !conditions.has(meta.condition_id)) {
        out.push(find('needs_rule_condition_missing', 'error', 'needs_rules', id, key, path,
          `${String(r.provenance_text ?? 'A rule')} names a condition that is gone, so it would fire on every loan.`));
      }
    }
    return out;
  },
};

const catalogueIsReachable: Rule = {
  code: 'requirement_catalogue', severity: 'warning', step: 'P6',
  about: 'Everything in the catalogue can be asked for, and is asked for sensibly',
  run(db) {
    const out: Finding[] = [];
    const asked = new Set(db.rows('needs_rules').filter(r => r.active !== false)
      .map(r => String(r.requirement_type_id)));

    for (const t of db.rows('requirement_types')) {
      if (t.active === false) continue;
      const id = String(t.id);
      const key = String(t.key ?? t.borrower_label);
      if (!asked.has(id)) {
        out.push(find('requirement_never_asked_for', 'warning', 'requirement_types', id, key,
          'requirement_types',
          `Nothing asks for ${String(t.borrower_label)}. It can only ever reach a list by hand.`));
      }
      if (!t.borrower_label) {
        out.push(find('requirement_without_client_wording', 'warning', 'requirement_types', id, key,
          'requirement_types.borrower_label',
          `An item has no plain-words name, so the client would be shown the internal one.`));
      }
      /* The CHECK covers the shape; this covers the meaning. */
      if (String(t.subject_scope) === 'guarantor' && t.per_guarantor === false) {
        out.push(find('requirement_scope_mirror_stale', 'warning', 'requirement_types', id, key,
          'requirement_types.per_guarantor',
          `${String(t.borrower_label)} fans out per guarantor, and the deprecated per_guarantor mirror says it does not. The design keeps the old column "maintained as a mirror" until nothing reads it.`));
      }
    }
    return out;
  },
};

/* "Always true" is the design's own wording for what a list action must be, and
   it is CHECKed — this catches the other half: an action nobody can reach. */
const listActions: Rule = {
  code: 'list_actions', severity: 'warning', step: 'P6',
  about: 'A list can be acted on, and a refusal points somewhere',
  run(db) {
    const out: Finding[] = [];
    for (const list of db.rows('requirement_lists')) {
      if (list.active === false) continue;
      const actions = db.rows('requirement_list_actions', { list_id: list.id });
      if (!actions.length) {
        out.push(find('list_without_actions', 'warning', 'requirement_lists', String(list.id),
          String(list.key), 'requirement_list_actions',
          `${String(list.label)} has no actions, so nothing can be added, removed or released.`));
        continue;
      }
      for (const a of actions) {
        if (a.render_control_when_denied === false && !a.denied_hint) {
          out.push(find('denied_action_without_a_hint', 'warning', 'requirement_list_actions',
            String(a.id), String(a.action), 'requirement_list_actions.denied_hint',
            `${String(a.label)} shows no button to a role without the grant and offers no alternative. D-013 asked for the button to go; it did not ask for the person to be stuck.`));
        }
      }
    }
    return out;
  },
};

export const NEEDS_VALIDATOR_RULES: Rule[] = [
  rulesExplainThemselves, catalogueIsReachable, listActions,
];
