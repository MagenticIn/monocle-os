# Phase 6 — Automations, communications and timers: design

Status: **6.0, 6a–6e, 6g (DocuSign sandbox on dev) and 6h done; the audit's P0, P1 and P2 fixed** (engine 0.22.0, migrations 0035–0043; 2026-10-12). Next: **6i built-in v8** (waits on Q-019) and **6f documents** (waits on the LOI / term-sheet templates and the Gotenberg decision, §11). The parked `loan_needs` contract migration (branch `feat/phase-5f-contract`) is renumbered after Phase 6 when it merges.
doc 06 (communications), doc 23 (Phase 5) and Spreo's workbook.

Goal (doc 20): process changes need no deploy. Side effects run from workflow configuration through
one idempotent, logged runner; emails are stored prompts that can be sent through SES (mailto stays
the fallback); time-based triggers, SLAs and milestones are data. Done when "LOI signed" stamps the
status, adds requirements, starts the milestone and prompts the email from configuration alone;
replaying the event changes nothing; and no integration or notification is triggered from a code
branch any more.

## 1. What exists today

- **Engine (0.12.1).** `flow.ts` runs automations breadth-first (cascade limit 10) on five
  triggers — `stage_entered`, `stage_exited`, `status_changed`, `step_completed`, `field_changed` —
  applies `set_field`, `set_status`, `move_stage` itself and returns `FlowResult { patch, prompts:
  string[], notices, integrations: IntegrationKey[], loopDetected }`. Results carry no automation
  id, so the caller cannot tell which rule did what.
- **Templates.** `EmailTemplate { to, cc, subject, body, sendMode? }`, tokens `{{field}}` and six
  loan tokens, role-aware `mergeTemplate`, `buildMailto`. "Never sent by Monacle OS." `sendMode` is
  stored (`wf_templates.send_mode`) but read by nothing. Built-ins hold two templates.
- **Milestones.** Type, table (`wf_milestones`) and validator exist; nothing computes a date. No SLA
  type. `WorkflowStep.dueDays` exists, unused at runtime.
- **Backend.** `#applyMoves` writes transitions with `automation_key = 'automation'` (a
  placeholder), then `#enqueueIntegrations` (a hard-coded switch: term sheet, Lightning Docs,
  DocuSign envelope, servicing export) and one hard-coded `notification.loan_stage_changed`.
  Prompts and notices go back in the HTTP response only; the record shows them as toasts and
  forgets them. Loan creation runs no automations.
- **Integrations.** SES provider (LocalStack in fake mode), DocuSign fake + live (JWT) adapters and
  a signed Connect webhook (`/webhooks/docusign`, HMAC), document generation fake / unconfigured,
  `storeGeneratedDocument` → S3 + `documents` + content check. `email.send` sends only fixed code
  templates to *users*; no external recipients.
- **Timers.** EventBridge Scheduler → timers queue, five cron timers. No per-loan timers;
  `loan.expire_stale` is a no-op waiting for this phase.
- **Frontend.** Builder: automation editor (all six action types), Emails page with token check and
  mailto preview. Record: prompts/notices → toasts; milestones/messages widgets render nothing.
- **AWS (dev).** SES domain `dev.monocle.gomagentic.com` verified, account **in the sandbox**
  (200/day, verified recipients only); `INTEGRATIONS_MODE=fake`.

## 2. The engine (→ 0.13.0)

**Effects with provenance.** `FlowResult` gains `effects: Effect[]`, in order, each with
`{ automationId, trigger, n }` (n = the action's index in that automation's run). The existing
`prompts` / `notices` / `integrations` stay, derived from `effects`, so callers move over one at a
time. `loopDetected` becomes an effect (`loop_stopped`, with the automation that hit the limit).

**Triggers** (added): `loan_created`; `requirement_settled { typeId? }` (an item cleared/waived, or
all blocking items settled); `timer_elapsed { timerId }`; `schedule { cron, tz }` for recurring
sends (needs-list status Mon/Wed/Fri 08:00 — doc 06). `prompt_sent { templateId }` and
`reply_recorded { templateId, outcome }` let "LOI signed" replies move the loan (doc 06 §replies).

**Actions** (registry, each validated): existing six, plus
- `add_requirement { typeId, itemCollectionId? }` — through the Phase 5 requirement path (never
  brings back an item a person removed);
- `start_timer { timerId }` / `cancel_timer { timerId }` — a timer is workflow data
  `{ id, label, after: { days|hours }, from: anchor, businessDays? }`;
- `notify { to: role|assignee|deal_team, message }` (in-app; replaces `notify_role`, which stays as
  an alias);
- `send_email { templateId }` — a prompt that sends itself when the template is `auto` and every
  recipient resolves; otherwise it stays a prompt with the reason;
- `raise_finding { severity, text }` — onto the current review.

**Templates.** `to` / `cc` / `bcc` become recipient lists of tokens (`role:credit`, `assignee:lo`,
`party:guarantor`, `party:guarantor:1`, `contact:title`, `configured:<key>`) — doc 06's tokens map
onto these. `bodyMode: composed | manual` (manual: merged subject, typed body — the approval
emails). `{{#if field}}…{{/if}}` and `{{#unless}}` blocks; the validator rejects unknown tokens and
unbalanced blocks (today an unknown token is only a warning at render). `renderEmail` returns
`unresolved: string[]` instead of silently dropping recipients.

**Time.** `milestoneDates(def, loan, now)` → per milestone `{ target, actual, state: upcoming |
warn | overdue | done }` from anchor + offset (calendar or business days) and `warnDays`.
`slaState(def, loan, now)` from `sla: { warnDays, breachDays }` on stages and statuses (the
existing days-in-status chip becomes per-workflow data). Step `dueDays` → due date from stage entry.
Pure functions, shared by the API (stored for queries) and the UI.

## 3. Data model (backend)

| Table | Holds | Guarantees |
|---|---|---|
| `loan_events` | one row per trigger that happened (type, ref, payload ids, actor, request id) | append-only (trigger + no UPDATE/DELETE grant) |
| `loan_automation_runs` | which automation ran for which event, its actions and outcome (`applied`, `skipped_if`, `loop_stopped`, `failed`) | `UNIQUE (event_id, automation_key)`: replaying an event does nothing; append-only |
| `loan_prompts` | an email waiting to be sent (template, event, state `open → sent | dismissed`, reason when it could not auto-send) | one open prompt per (loan, template, event); legal moves only; dismiss needs a reason |
| `loan_messages` | every email sent: template, recipients, subject, body (rendered), SES message id, state `queued → sent | failed`, who sent it | append-only except the delivery state (monotonic) |
| `loan_timers` | per-loan timers (`timer_key`, `due_at`, `fired_at`, `cancelled_at`, event that started it) | one live timer per (loan, timer_key); fire once (`fired_at` set in the same transaction as the `timer_elapsed` event) |
| `loan_milestones` | computed targets/actuals per loan (for pipeline queries and badges) | rewritten by the runner; derived data, no history needed |

Recipient addresses are contact details, not regulated PII (doc 13 §PII: SSN, TIN, DOB, accounts);
they are stored on the message for the record and never logged or put in outbox payloads (payloads
carry the message id).

## 4. The runner (backend)

Inside the loan transaction, after the engine returns: insert the `loan_events` row(s) → for every
effect insert `loan_automation_runs` (`ON CONFLICT DO NOTHING`; a conflict means a replay → skip
its effects) → apply internal effects (values, transitions with the **real automation key**,
requirements, timers, prompts, findings) → audit → outbox for external ones with dedupe
`{loanId}:{eventId}:{automationKey}:{n}`. `#enqueueIntegrations` and the hard-coded stage
notification are deleted; the built-ins express both as automations (`notify` on `stage_entered`,
integrations as today's seeds). Loan creation fires `loan_created` + `stage_entered`.
Metrics: `automation.run` (outcome), `automation.loop_stopped` (alarm).

## 5. API

- `GET /loans/:id/prompts` · `POST /loans/:id/prompts/:pid/send` (Idempotency-Key; body: edited
  subject/body for `manual`, optional attachments = loan document ids) · `…/dismiss` (reason).
- `GET /loans/:id/messages` · `POST /loans/:id/messages/:mid/reply` (record a reply outcome by hand —
  doc 06: the mailbox is not read).
- `GET /loans/:id/milestones` · `GET /loans/:id/automation-runs` (admins).
- `/view` gains `prompts` (open), `milestones`, `sla`; the pipeline gains `sla` and next milestone.
- Cerbos: `send_template` (exists as a grant), `dismiss_prompt`, `record_reply`,
  `view_automation_runs`; policy tests allow + near-miss deny.
- `email.send` gains a `workflow_message` kind: the worker loads `loan_messages` by id, sends to the
  stored recipients through SES (configuration set → bounces/complaints to the message state).

## 6. Timers, SLAs, milestones

A `workflow.timers_due` EventBridge timer every 5 minutes claims due rows (`FOR UPDATE SKIP
LOCKED`, batches), and for each fires `timer_elapsed` through the runner in its own transaction.
`schedule` triggers are expanded to `loan_timers` per loan at publish / loan creation / after each
fire (next occurrence), so one mechanism handles both. SLA warn/breach and milestone warn/overdue
are computed (no timer) and become notices once per crossing via the same timer sweep.
`loan.expire_stale` is removed (it was a placeholder).

## 7. Documents and e-signature

- **Generation (LOI, term sheet):** DOCX templates with the same tokens, rendered to PDF by a
  worker and stored through `storeGeneratedDocument`. Renderer choice (doc 20 decision 5):
  **Gotenberg** as a sidecar container in the worker task (pinned image, no network egress, called
  on localhost) — recommended over LibreOffice in our own image (a 500 MB image and a process to
  supervise). Lightning Docs stays the closing-package integration.
- **DocuSign:** the adapter, webhook and envelope state already exist; this phase connects them to
  automations (`integration: docusign.create_envelope` per template: disclosures, application, LOI)
  and, with credentials, switches dev to `live` for DocuSign only (`INTEGRATIONS_MODE` becomes
  per-vendor: `INTEGRATIONS_LIVE=docusign,…`).

## 8. Built-in version 8

Doc 06's templates as data (pre-approval, pre-processing, review templates with their recipients
and body modes), the reply automations (LOI signed → status, requirements, milestone, prompt), the
needs-list status schedule (Mon/Wed/Fri 08:00 America/New_York), the stage-change notifications and
integrations moved from code, and milestones/SLAs where the workbook gives them. Guessed values are
flagged as assumptions (doc 20 risks); the trigger list waits on Q-019.

## 9. Frontend

Builder: action registry (all actions above, ordered, drag + menu), trigger editor for the new
triggers, template sheet with recipients, send mode, body mode and `#if` blocks, a Timers & SLAs
area, a Milestones area. Record: Emails card (open prompts → compose/send dialog, mailto as the
secondary action, sent log with delivery state, record reply), milestones panel, SLA badge,
automation run log (admins). Pipeline: SLA badge and next milestone column.

## 10. Slices

| Slice | What | Needs from outside |
|---|---|---|
| **6.0 Hardening** | single-run lock for `audit.export` (concurrent runs could double-export); `dlq fail --all --job-type` (one task instead of one per message) | — |
| **6a Engine** | effects with provenance, new triggers/actions, recipients, `#if`, milestone/SLA math; 0.13.0 | — |
| **6b Database** | the six tables, guards, grants | — |
| **6c Runner** | replace the switch and the hard-coded notice; the real automation key on transitions; replay-safe; metrics + alarm | — |
| **6d Communications API** | prompts, send, messages, replies, workflow emails through SES | SES production access (or verified test recipients) to send outside the sandbox |
| **6e Timers** | `workflow.timers_due`, schedules, SLA/milestone crossings | — |
| **6f Documents** | DOCX → PDF via Gotenberg, LOI and term sheet | Spreo's LOI and term-sheet templates; renderer decision |
| **6g DocuSign live** | per-vendor live mode, envelopes from automations, Connect | DocuSign developer account (below) |
| **6h Frontend** | builder + record + pipeline | — |
| **6i Built-in v8** | doc 06 as data | Q-019 (definitive time-trigger list) |

Production-ready, for every slice: SQL guards for every invariant, Cerbos policy + tests for every
action, audit and events for every write, idempotency on creating POSTs, metrics and alarms where a
budget applies, migrations backward compatible (`db:check`), unit + integration + UI tests, docs
updated, full gates green in both repos.

## 11. External services — to request

- **DocuSign (developer/demo account first):** integration key, API user id (GUID), account id,
  RSA key pair (private key stored in Secrets Manager, never in chat or the repo) with
  impersonation consent granted for the API user, and a Connect HMAC key. Base URLs:
  `https://demo.docusign.net/restapi`, `https://account-d.docusign.com`.
- **SES:** production access for the dev account (AWS console → SES → Request production access),
  or a list of test recipients to verify while in the sandbox; the sender address/name Spreo wants
  (today `no-reply@dev.monocle.gomagentic.com`).
- **Documents:** the LOI and term-sheet templates (DOCX) and approval of Gotenberg as the renderer.
- **Lightning Docs:** API access, when the closing package moves from fake to live (not blocking).
