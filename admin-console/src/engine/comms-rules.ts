/* Documents and communications — the validator rules.

   The one the milestone names is `merge_token_unresolved`: "a template version
   referencing a merge variable that does not exist fails validation before
   publish". `template_merge_refs` exists for exactly that, and its own note
   says why the token is stored verbatim — "exactly as written, including a
   typo — that is the point". */

import type { Finding, Rule } from './validator.ts';

const find = (
  code: string, severity: 'error' | 'warning', entityType: string,
  entityId: string | null, key: string, path: string, message: string,
): Finding => ({ code, severity, entityType, entityId, entityKey: key, path, message });

const mergeTokens: Rule = {
  code: 'merge_tokens', severity: 'error', step: 'P7',
  about: 'Every token a template mentions resolves to something that exists',
  run(db, versionId) {
    const out: Finding[] = [];
    const templates = db.rows('email_templates', { workflow_version_id: versionId });
    const versionIds = new Map<string, { template: typeof templates[number]; version: string }>();
    for (const tpl of templates) {
      for (const ver of db.rows('email_template_versions', { template_id: tpl.id })) {
        versionIds.set(String(ver.id), { template: tpl, version: String(ver.version) });
      }
    }
    const variables = new Map(db.rows('merge_variables').map(m => [String(m.id), m]));

    for (const ref of db.rows('template_merge_refs')) {
      const owner = versionIds.get(String(ref.template_version_id));
      if (!owner) continue;
      if (ref.resolved === true && variables.has(String(ref.merge_variable_id))) continue;
      out.push(find('merge_token_unresolved', 'error', 'template_merge_refs', String(ref.id),
        String(ref.token_text), `email_templates.${String(owner.template.key)}`,
        `${String(owner.template.name)} writes ${String(ref.token_text)} in its ${String(ref.location)}, and nothing by that name exists. It would render as a blank in somebody's inbox.`));
    }
    return out;
  },
};

const senderRules: Rule = {
  code: 'sender_rules', severity: 'warning', step: 'P7',
  about: 'Every email knows who it comes from',
  run(db, versionId) {
    const out: Finding[] = [];
    const roles = new Map(db.rows('roles').map(r => [String(r.id), r]));
    for (const tpl of db.rows('email_templates', { workflow_version_id: versionId })) {
      if (tpl.active === false) continue;
      const rules = db.rows('template_sender_rules', { template_id: tpl.id });
      if (!rules.length && !tpl.sender_role_id) {
        out.push(find('template_without_sender', 'warning', 'email_templates', String(tpl.id),
          String(tpl.key), `email_templates.${String(tpl.key)}`,
          `${String(tpl.name)} has no sender rule and no default sender, so who it comes from would be decided in code.`));
      }
      for (const rule of rules) {
        if (String(rule.sender_kind) !== 'role' && String(rule.sender_kind) !== 'on_behalf_of_role') continue;
        const role = roles.get(String(rule.role_id));
        if (role && role.active !== false) continue;
        out.push(find('sender_rule_names_missing_role', 'error', 'template_sender_rules', String(rule.id),
          String(tpl.key), `email_templates.${String(tpl.key)}`,
          `${String(tpl.name)} is sent on behalf of a role that is ${role ? 'retired' : 'gone'}.`));
      }
    }
    return out;
  },
};

const recipients: Rule = {
  code: 'recipients', severity: 'error', step: 'P7',
  about: 'Every email has somewhere to go, and a bcc only where one is allowed',
  run(db, versionId) {
    const out: Finding[] = [];
    const selectors = new Map(db.rows('recipient_selectors', { workflow_version_id: versionId })
      .map(s => [String(s.id), s]));

    for (const tpl of db.rows('email_templates', { workflow_version_id: versionId })) {
      if (tpl.active === false) continue;
      const rules = db.rows('template_recipient_rules', { template_id: tpl.id });
      const to = rules.filter(r => String(r.kind) === 'to');
      if (!to.length) {
        out.push(find('template_without_recipients', 'error', 'email_templates', String(tpl.id),
          String(tpl.key), `email_templates.${String(tpl.key)}`,
          `${String(tpl.name)} has nobody in the To line.`));
      }
      for (const rule of rules) {
        if (!selectors.has(String(rule.selector_id))) {
          out.push(find('recipient_selector_missing', 'error', 'template_recipient_rules', String(rule.id),
            String(tpl.key), `email_templates.${String(tpl.key)}`,
            `${String(tpl.name)} addresses a ${String(rule.kind)} to a selector that is gone. What cannot be resolved is reported in the compose form, not silently dropped — and this one would not even reach the form.`));
        }
        if (String(rule.kind) === 'bcc' && tpl.allow_bcc !== true) {
          out.push(find('bcc_where_not_allowed', 'error', 'template_recipient_rules', String(rule.id),
            String(tpl.key), `email_templates.${String(tpl.key)}`,
            `${String(tpl.name)} has a bcc and is not marked as allowing one.`));
        }
      }
    }
    return out;
  },
};

/* The one thing this whole area must never grow. */
const nothingIsLate: Rule = {
  code: 'nothing_is_late', severity: 'warning', step: 'P7',
  about: 'No schedule or trigger implies a deadline',
  run(db, versionId) {
    const out: Finding[] = [];
    for (const s of db.rows('schedule_definitions', { workflow_version_id: versionId })) {
      if (s.active === false) continue;
      const template = db.rows('email_templates', { id: s.template_id })[0];
      if (s.suppress_when_empty !== true) {
        out.push(find('schedule_sends_when_empty', 'warning', 'schedule_definitions', String(s.id),
          String(template?.key ?? s.id), 'schedule_definitions.suppress_when_empty',
          `${String(template?.name ?? 'A schedule')} sends even when nothing is outstanding. Nothing outstanding, no email — and no record anywhere that anything was late, because there is no late.`));
      }
      if (!s.stop_event_kind || String(s.stop_event_kind) === 'never') {
        out.push(find('schedule_never_stops', 'warning', 'schedule_definitions', String(s.id),
          String(template?.key ?? s.id), 'schedule_definitions.stop_event_kind',
          `${String(template?.name ?? 'A schedule')} never stops, so it would keep going past Funded.`));
      }
    }
    for (const t of db.rows('trigger_definitions', { workflow_version_id: versionId })) {
      if (t.active === false) continue;
      if (t.offset_hours === null || t.offset_hours === undefined) {
        out.push(find('trigger_without_an_anchor', 'warning', 'trigger_definitions', String(t.id),
          String(t.key), `trigger_definitions.${String(t.key)}`,
          `${String(t.name)} fires without saying how long after what. "They're just triggers. They're not an SLA" only holds while each one names its own anchor.`));
      }
    }
    return out;
  },
};

/* One state, two words — and a state an audience is not shown must say what
   they see instead, which the CHECK enforces. This catches the other half: a
   state with no wording for an audience at all. */
const stateVocabulary: Rule = {
  code: 'state_vocabulary', severity: 'warning', step: 'P7',
  about: 'Every state the client can reach has words the client can read',
  run(db, versionId) {
    const out: Finding[] = [];
    const labels = db.rows('document_state_labels', { workflow_version_id: versionId });
    const internal = labels.filter(l => String(l.audience) === 'internal' && String(l.state_scope) === 'submission');
    const borrower = new Set(labels.filter(l => String(l.audience) === 'borrower').map(l => String(l.state_key)));

    for (const l of internal) {
      if (borrower.has(String(l.state_key))) continue;
      out.push(find('state_without_client_wording', 'warning', 'document_state_labels', String(l.id),
        String(l.state_key), 'document_state_labels',
        `Staff see "${String(l.label)}" for ${String(l.state_key)}, and the client is shown nothing. One state needs two words, or the internal one leaks.`));
    }

    for (const layer of db.rows('review_layers', { workflow_version_id: versionId })) {
      if (layer.active === false) continue;
      const outcomes = db.rows('review_layer_outcomes', { review_layer_id: layer.id });
      if (!outcomes.length) {
        out.push(find('layer_without_outcomes', 'error', 'review_layers', String(layer.id),
          String(layer.key), `review_layers.${String(layer.key)}`,
          `${String(layer.label)} is a review layer a document can enter and never leave — nothing says what a reviewer may decide.`));
        continue;
      }
      if (!outcomes.some(o => ['advance', 'settle', 'enter'].includes(String(o.semantics)))) {
        out.push(find('layer_with_no_way_forward', 'error', 'review_layers', String(layer.id),
          String(layer.key), `review_layers.${String(layer.key)}`,
          `${String(layer.label)} has ${outcomes.length} outcomes and none of them moves the document on.`));
      }
    }
    return out;
  },
};

export const COMMS_RULES: Rule[] = [
  mergeTokens, senderRules, recipients, nothingIsLate, stateVocabulary,
];
