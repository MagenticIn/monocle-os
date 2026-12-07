/* Generating a Needs List, and explaining it.

   Two things make this the one genuinely automatic thing in Phase 1, and both
   are requirements rather than niceties:

     **Every item names the rule that put it there.** `provenance_text` is NOT
     NULL for a stated reason — "a rule that cannot explain itself does not go
     on a client's list" — and `loan_requirement_reasons` holds the dial and the
     value as links rather than as a sentence, so "Because this is a Purchase"
     is answerable rather than merely printable.

     **A regeneration never silently loses work.** An item the client has
     already touched is retained rather than retired, and the diff says which
     and why. `items_retained` is the count the design says "must never be
     silently zero".

   The selector runs off the same dials, which is why this module exposes both:
   the design is explicit that picking the workflow and building the list are
   two faces of one mechanism. */

import type { Db } from '../db/kernel.ts';
import type { Row } from '../db/types.ts';
import { evaluateCondition, type Context } from './conditions.ts';

export interface Dials {
  /** dimension key → value label, boolean for a flag, number for a count. */
  [key: string]: unknown;
}

export interface Reason {
  ruleId: string | null;
  ruleKey: string;
  text: string;
  dimensionKey: string | null;
  dimensionLabel: string | null;
  valueLabel: string | null;
  origin: string;
}

export interface GeneratedItem {
  /** Stable within a run: the requirement type plus the party ordinal. */
  key: string;
  type: Row;
  label: string;
  borrowerLabel: string;
  group: string;
  /** null for a loan-level item, 1..n for one that fans out per guarantor. */
  ordinal: number | null;
  borrowerFacing: boolean;
  signature: string | null;
  routing: string;
  expectedFiles: number;
  reasons: Reason[];
}

export interface Generation {
  items: GeneratedItem[];
  /** Rules that fired, and rules that did not, with the reason either way. */
  rules: { rule: Row; key: string; fired: boolean; why: string; produced: number }[];
  ms: number;
}

/* ── Generating ────────────────────────────────────────────────────────────── */

export function generate(db: Db, listId: string, dials: Dials): Generation {
  const t0 = performance.now();
  const dimensions = db.rows('permutation_dimensions').filter(d => d.active !== false);
  const dimensionByKey = new Map(dimensions.map(d => [String(d.key), d]));

  const rules = db.rows('needs_rules', { list_id: listId })
    .filter(r => r.active !== false)
    .sort((a, b) => Number(a.ordinal) - Number(b.ordinal));
  const typeById = new Map(
    db.rows('requirement_types', { list_id: listId }).map(t => [String(t.id), t]),
  );

  const ctx: Context = { scenario: dials };
  const guarantors = Math.max(1, Number(dials.guarantors ?? 1));

  const items = new Map<string, GeneratedItem>();
  const trace: Generation['rules'] = [];

  for (const rule of rules) {
    const meta = (rule.condition as { condition_id?: string; dimension_key?: string; rule_key?: string } | null) ?? {};
    const key = String(meta.rule_key ?? rule.id ?? '');
    const conditionId = meta.condition_id ?? null;
    const verdict = conditionId
      ? evaluateCondition(db, conditionId, ctx)
      : { value: true, undecided: false, why: 'Every loan.' };

    const dimension = meta.dimension_key ? dimensionByKey.get(meta.dimension_key) ?? null : null;
    const valueLabel = dimension ? fmt(dials[String(dimension.key)]) : null;

    if (!verdict.value) {
      trace.push({ rule, key, fired: false, why: verdict.why, produced: 0 });
      continue;
    }

    /* One rule, one item — `needs_rules.requirement_type_id` is NOT NULL in
       Phase 1 and the design's extension keeps it. */
    const type = typeById.get(String(rule.requirement_type_id));
    let produced = 0;

    if (type) {
      const fans = String(type.subject_scope) === 'guarantor';
      const min = Number(type.party_ordinal_min ?? 1);
      const max = type.party_ordinal_max === null || type.party_ordinal_max === undefined
        ? guarantors : Math.min(guarantors, Number(type.party_ordinal_max));
      const ordinals = fans ? range(min, max) : [null];

      for (const ordinal of ordinals) {
        const k = `${String(type.id)}·${ordinal ?? 'loan'}`;
        const reason: Reason = {
          ruleId: String(rule.id ?? ''),
          ruleKey: key,
          text: String(rule.provenance_text),
          dimensionKey: dimension ? String(dimension.key) : null,
          dimensionLabel: dimension ? String(dimension.label) : null,
          valueLabel,
          origin: 'rule',
        };
        const existing = items.get(k);
        if (existing) {
          /* Two rules can ask for the same thing. The socket is one; the
             reasons are both, which is what loan_requirement_reasons is for. */
          if (!existing.reasons.some(r => r.ruleKey === key)) existing.reasons.push(reason);
          continue;
        }
        items.set(k, {
          key: k, type,
          label: String(type.borrower_label),
          borrowerLabel: String(type.borrower_label),
          group: String(type.group_key ?? ''),
          ordinal,
          borrowerFacing: type.borrower_facing !== false,
          signature: type.signature_channel ? String(type.signature_channel) : null,
          routing: String(rule.routing_override ?? type.default_routing ?? 'immediate'),
          expectedFiles: Number(type.expected_file_count ?? 1),
          reasons: [reason],
        });
        produced++;
      }
    }
    trace.push({ rule, key, fired: true, why: verdict.why, produced });
  }

  return { items: [...items.values()], rules: trace, ms: performance.now() - t0 };
}

const range = (a: number, b: number): number[] =>
  b < a ? [] : Array.from({ length: b - a + 1 }, (_, i) => a + i);

const fmt = (v: unknown): string =>
  v === null || v === undefined ? '—' : typeof v === 'boolean' ? (v ? 'yes' : 'no') : String(v);

/* ── Regenerating ──────────────────────────────────────────────────────────── */

export type Outcome =
  | 'added' | 'kept' | 'reason_added' | 'reason_removed' | 'retired'
  | 'retained_submitted' | 'retained_touched' | 'retained_manual' | 'amended' | 'blocked';

export interface DiffLine {
  key: string;
  label: string;
  ordinal: number | null;
  outcome: Outcome;
  explanation: string;
  ruleKey: string | null;
}

export interface Rebuild {
  lines: DiffLine[];
  added: number; kept: number; retired: number; retained: number;
  items: GeneratedItem[];
}

/** What a socket already on the loan knows about itself. */
export interface Existing {
  key: string;
  label: string;
  ordinal: number | null;
  /** Set when somebody has done anything to it — a file, a decision, a chase. */
  touched: boolean;
  /** Set when the client has submitted it. */
  submitted: boolean;
  /** Added by a person rather than by a rule. */
  manual: boolean;
  /** Removed by Credit, with the reason they typed. */
  removedReason: string | null;
  reasonKeys: string[];
}

export function rebuild(before: Existing[], now: GeneratedItem[]): Rebuild {
  const lines: DiffLine[] = [];
  const nowByKey = new Map(now.map(i => [i.key, i]));
  const beforeByKey = new Map(before.map(i => [i.key, i]));

  for (const item of now) {
    const prior = beforeByKey.get(item.key);
    if (!prior) {
      lines.push({
        key: item.key, label: item.label, ordinal: item.ordinal, outcome: 'added',
        ruleKey: item.reasons[0]?.ruleKey ?? null,
        explanation: `Added — ${item.reasons.map(r => r.text).join('; ')}`,
      });
      continue;
    }
    /* An item Credit marked not needed stays marked. The design is explicit
       that the reason survives the item returning: the socket is restored to
       the drawer it was in, not to the list. */
    if (prior.removedReason) {
      lines.push({
        key: item.key, label: item.label, ordinal: item.ordinal, outcome: 'retained_manual',
        ruleKey: item.reasons[0]?.ruleKey ?? null,
        explanation: `Still not needed — ${prior.removedReason}. The rule asks for it again; the decision stands until somebody puts it back.`,
      });
      continue;
    }
    const fresh = item.reasons.map(r => r.ruleKey).filter(k => !prior.reasonKeys.includes(k));
    if (fresh.length) {
      lines.push({
        key: item.key, label: item.label, ordinal: item.ordinal, outcome: 'reason_added',
        ruleKey: fresh[0],
        explanation: `Kept, and now asked for by ${fresh.length} more rule${fresh.length === 1 ? '' : 's'} — ${item.reasons.filter(r => fresh.includes(r.ruleKey)).map(r => r.text).join('; ')}`,
      });
      continue;
    }
    lines.push({
      key: item.key, label: item.label, ordinal: item.ordinal, outcome: 'kept',
      ruleKey: item.reasons[0]?.ruleKey ?? null,
      explanation: 'Kept — the rules still ask for it.',
    });
  }

  for (const prior of before) {
    if (nowByKey.has(prior.key)) continue;
    /* The retentions. `items_retained` is the count that must never be
       silently zero, and each of these is a reason it is not. */
    if (prior.submitted) {
      lines.push({
        key: prior.key, label: prior.label, ordinal: prior.ordinal, outcome: 'retained_submitted',
        ruleKey: null,
        explanation: 'Kept — the client already uploaded it. No rule asks for it any more, and taking it away would lose their work.',
      });
      continue;
    }
    if (prior.touched) {
      lines.push({
        key: prior.key, label: prior.label, ordinal: prior.ordinal, outcome: 'retained_touched',
        ruleKey: null,
        explanation: 'Kept — somebody has already worked on it.',
      });
      continue;
    }
    if (prior.manual) {
      lines.push({
        key: prior.key, label: prior.label, ordinal: prior.ordinal, outcome: 'retained_manual',
        ruleKey: null,
        explanation: 'Kept — a person added this by hand, and no rule is allowed to take it away.',
      });
      continue;
    }
    lines.push({
      key: prior.key, label: prior.label, ordinal: prior.ordinal, outcome: 'retired',
      ruleKey: null,
      explanation: 'Retired — no rule asks for it any more, and nobody had touched it.',
    });
  }

  const count = (o: Outcome[]): number => lines.filter(l => o.includes(l.outcome)).length;
  return {
    lines, items: now,
    added: count(['added']),
    kept: count(['kept', 'reason_added', 'reason_removed', 'amended']),
    retired: count(['retired']),
    retained: count(['retained_submitted', 'retained_touched', 'retained_manual']),
  };
}

/** Record a run and its diff. A dry run writes the diff rows and nothing else. */
export function recordRun(
  db: Db, loanId: string, listId: string, dials: Dials, result: Rebuild,
  opts: { trigger?: string; dryRun?: boolean; actor?: string } = {},
): Row | null {
  let run: Row | null = null;
  db.as(opts.actor ?? 'u-priya').tx(
    opts.dryRun ? 'Preview the Needs List' : 'Rebuild the Needs List',
    t => {
      run = t.insert('requirement_generation_runs', {
        loan_id: loanId, list_id: listId,
        trigger: opts.trigger ?? 'permutations_saved',
        triggered_by: opts.actor ?? 'u-priya',
        permutation_snapshot: dials, ruleset_version: 1,
        dry_run: opts.dryRun === true, applied_run_id: null,
        items_added: result.added, items_kept: result.kept,
        items_retired: result.retired, items_retained: result.retained,
        started_at: new Date().toISOString(), finished_at: new Date().toISOString(),
        correlation_id: null,
      });
      if (!run) return;
      for (const line of result.lines) {
        t.insert('requirement_generation_diffs', {
          run_id: run.id, loan_requirement_id: null,
          requirement_type_id: null, party_id: null,
          outcome: line.outcome, rule_id: null,
          explanation: line.explanation,
          created_at: new Date().toISOString(),
        });
      }
    },
  );
  return run;
}
