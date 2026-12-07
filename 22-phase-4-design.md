# Phase 4 — Dynamic data and layout: design

Status: **Phase 4 built (4a–4e)** — 4a: backend `feat/phase-4-data-foundations` d04203a, frontend
48315c5 (engine 0.7.0); 4b: backend `feat/phase-4b-engine` fe0f226, frontend 08b1e1d + client
(engine 0.8.0); 4d: `feat/phase-4d-record`; 4c: `feat/phase-4c-data-sheet` (engine 0.9.0); 4e:
backend `feat/phase-4e-hardening` fb38c54. Each branch is stacked on the one before. Builds on doc 19 (design), doc 20 (status
and phase plan) and built-in version 5 (Spreo's Workflow sheet).

Goal (doc 19): an admin adds a field, places it on a tab and publishes, and it shows and saves on
new loans with no deploy; the record renders from the server's view model; `/loans` runs on the
real backend.

## 1. The AWS footprint Phase 4 is designed for

Phase 4 adds **no AWS service**. It is designed to fit what runs today (surveyed from
`infra/lib/config.ts` and the stacks):

| Fact | Development | Staging | Production |
|---|---|---|---|
| Database | RDS PostgreSQL 16, t4g.micro, single-AZ | t4g.medium, single-AZ, Performance Insights | r7g.large, Multi-AZ, 35-day PITR, Vault-Lock copies |
| Connections | pool 10 per task, limit 40 | limit 80 | limit 150; no RDS Proxy |
| API compute | Fargate 1 task, 0.25 vCPU / 1 GiB (ARM64) | 1–3 tasks, 1 vCPU / 2 GiB | 2–6 tasks, 1 vCPU / 2 GiB |
| Cache | none (no Redis, by decision) | none | none |
| PII | envelope encryption (AES-256-GCM, KMS data key reused 5 min / 1000 uses, unwrapped keys cached 5 min) | same | same |
| Monitoring | log sink only | CloudWatch metrics, alarms, dashboard | same |

## 2. Design decisions and why

| Decision | Instead of | Why (AWS / operations) |
|---|---|---|
| **Cache compiled workflow versions per API task** (`VersionCache`, LRU, 32 versions) | Redis / ElastiCache, or reading the compiled JSON on every request | A pinned version is sealed (0010): an entry can't go stale, so no cross-task invalidation is needed. A cold task warms itself on its first read. No new service, no network hop. Bounded for the 1 GiB development task. |
| **Collections in their own tables** (`loan_collection_items`, `loan_collection_values`) | Adding `item_id` to `loan_field_values` | The release still serving traffic uses `ON CONFLICT (loan_id, field_key)`: changing that key would break it mid-rollout. New tables are expand-only. |
| **Items and their values in one query** | One query per collection | The loan read already runs ~8 queries in parallel on a 10-connection pool. Every extra parallel query cuts how many views a task can serve at once. |
| **`loans.dimensions` jsonb + GIN `jsonb_path_ops`** | A typed column per dimension | Dimensions are admin-defined: a column each would mean a migration per admin edit. One GIN index serves any `@>` filter. Rebuilt in the same transaction as the value. |
| **Dimensions must be visible to everyone who works loans** (publish error `field.dimension_hidden`) | Per-row access on list endpoints | Lists and filters expose dimensions for every loan. Checking per loan × per field on a list would cost a projection per row. The rule makes the list safe by construction. |
| **History stores PII masked, never ciphertext** | Copying the ciphertext | Each ciphertext is bound (AAD) to its table, column and row: a copy wouldn't decrypt, and re-encrypting would mean KMS calls inside the transaction. |
| **PII encrypted before the transaction, decrypted after it, in parallel** | Inside the lock, one by one | ARCHITECTURE.md: no network I/O while holding row locks (KMS counts). On a cold task each distinct data key is one KMS Decrypt, so parallel decrypts keep the view under budget. |
| **Optimistic concurrency (`rowVersion`) on value edits** | Last write wins | Two people editing the same loan get 409 `STALE_LOAN` instead of a silent overwrite. No extra lock time. |
| **`loan.view.latency` metric + `LoanViewLatency` alarm (p95 > 250 ms, 3 periods)** | A Route dimension on `http.latency` | A Route dimension multiplies metric cardinality (cost). The view is the one endpoint with a budget (p95 50 ms for 200 fields). The alarm fires on degradation, not noise; `workflow.version_cache.miss` sits beside it on the dashboard. |
| **Large backfills as worker jobs** (when needed) | `UPDATE` in a migration | `.claude/rules/database.md`. 4a needs no backfill: no loan has dimension values before version 5. |

## 3. Slices

| Slice | What | Status |
|---|---|---|
| **4a · Foundations** | Engine 0.7.0: collection items on a loan, per-role collection projection, dimensions, the dimension rule. Backend: 0025/0026, collections API, field history, `rowVersion`, `?dimension=` filter, version cache, PII in parallel, metric + alarm + dashboard. | **Built** · backend 275 tests, Cerbos 724, infra synth of all three environments; engine 104; app 1056 |
| **4b · Engine additions** | Field types `datetime`, `email`, `phone`, `contact`, `user` (checked on write; contact / user must exist, shown by name); access rules on a field's places — `collection:` / `section:` / `tab:` keys, `wf_access_rules.target_type` (0027); a step's `stampsFieldId`; formulas `sum_of()` / `count_of()`; `resolveLayout` and the view's `layout`. Found and fixed on the way: values the workflow sets (`set_field`, stamps) were computed and dropped — now saved, with history as `automation`. | **Built** · backend 279 tests, Cerbos 724; engine 113; app 1067 |
| **4c · The Data sheet as built-in version 6** | ~170 fields with their tabs, sections, who reads and writes, and "locked once the loan enters Pre-Processing"; collections guarantors, appraisers, title, escrow, insurance, legal; estimate–final pairs; the pre-approval and final loan-structure comparison tables. | **Done** (2026-10-09), on the §4 defaults. Engine 0.9.0 `seedDefinitionV6`: 136 fields (rows 13–157; Dan's notes dropped) on six tabs, comparison sections, five contact groups, 13 time stamps set by their v5 tasks; `resolveAccess` honours `opensAtStageId` / `locksAtStageId`. Backend 0028 installs it; **4c-2**: the vendor directory — `contacts.category` (0029), `GET/POST /contacts`, Cerbos `contact`, contact fields point only at vendors; the record picks and adds contacts. Open with Spreo: choices for experience tiers, guaranty type and the order statuses (free text until then); Liquidity / Profitability / Refinance formulas. |
| **4d · The record from the view model** | The loan record renders tabs / sections / collections from `/view`; `src/config/loan-form` and `RECORD_TABS` deleted; pipeline lists and filters on `stageKey` / `statusKey` / dimensions; `asRole` and the role switcher removed; `/loans` leaves `VITE_MOCKED_PATHS`. | **4d-1 done** (2026-10-08): the record reads `/view` only (`useLoanRecordStore`), the old record screens are deleted, the mock answers the real contract, `/view` gained `choices` and group `fields`. **4d-2 done** (2026-10-08): pipeline and intake on `/loans` — rows carry their version's labels, `daysInStatus`, first borrower; `?overlay=`, borrower search, `GET /loans/pipeline` counts and dimension filters; hold / resume / reassign are per-loan workflow writes; admin previews use made-up samples. **4d-3 done** (2026-10-08): `/loans` is no longer mocked in development (or the Amplify dev build, from its next deploy); loan-form, sponsor and timeline-rule modules and `asRole` removed; dashboard and notifications stay mocked and their sample ids open "Loan not found". **4d complete.** |
| **4e · Hardening** | Load test of `/view` with a 200-field loan on staging (target p95 50 ms); revisit pool size vs parallel queries; `lock_timeout` for value writes; doc 20 updated. | **Done locally** (2026-10-09); the staging run waits for staging. See §6. |

## 4. Decisions needed before 4c

1. **Data sheet ambiguities**: "Dan's notes for later" rows (keep or drop?); empty read-access cells
   in Processing (default "All"?); buy-rate access (Credit only vs Client Management edits it in
   Processing).
2. **Formulas**: the Notes sheet names Liquidity, Profitability and Refinance calculations with no
   formula. Spreo to supply them, or 4c ships the fields without them.
3. **Contacts**: AMC, Budget Vendor and the title / escrow / insurance / legal contacts link to the
   contacts module (field type `contact`) rather than free text — confirm.

## 5. Risks

- **Pool pressure**: a view runs ~9 queries in parallel; under load two concurrent views per task can
  saturate a 10-connection pool. Measure in 4e; the fix is fewer, wider queries, not a bigger pool
  (`appConnectionLimit` is checked at synth).
- **Development task size**: 0.25 vCPU / 1 GiB. Fine for the cache; formula-heavy views may need
  the 4e numbers before staging sizing is final.
- **Merge order**: contract 0023 → version 5 (0024) → 4a (0025, 0026), each branch stacked on the
  one before.

## 6. 4e results: the view under load

`bun run bench:view` (backend, `tests/perf/loan-view.bench.ts`) runs the whole API in process
against the local stack (Postgres 16, Cerbos, LocalStack; one laptop). The loan is built-in v6
widened to 200 fields, every field set, PII on the loan and on three guarantors, six groups. Credit
reads it in Pre-Approval, the stage with the most actions to check. Pool: 10 connections.

| | Before 4e | After 4e |
|---|---|---|
| SQL queries per view | 17 | 14 |
| Cerbos calls per view | 31 | 2 |
| p50 / p95, one view at a time | 16.7 / 26.2 ms | 12.0 / 16.8 ms |
| p95 at 4 / 8 / 16 concurrent | 43.6 / 68.6 / 134.2 ms | 32.7 / 50.3 / 108.4 ms |
| Throughput (16 concurrent) | 132 views/s | 191–213 views/s |

What changed:

- **One PDP request for the view's hints.** `#can` asked Cerbos once per candidate action (each
  overlay, step, status and review: 30 calls for a v6 Pre-Approval loan). They now go in one
  `CheckResources` request (`Authorizer.checkMany`, chunks of 50, a distinct id per candidate;
  the loan-workflow policy never reads the id).
- **The session is checked once per request.** `/loans` has two routers (loans, loan-workflow)
  and each ran `requireAuth`: three queries twice.
- **Writes don't wait out each other's locks.** `lock_timeout` (`DATABASE_LOCK_TIMEOUT_MS`, 3 s)
  on every API connection; a write behind another's row lock answers 409 `RECORD_BUSY` with
  `Retry-After: 1`. Migrations wait as long as they may run (10 min).

What the numbers say:

- **The budget holds.** p95 for one view is about 17 ms against the 50 ms budget, before network.
  On RDS add roughly one round trip per sequential step (auth, loan row, the parallel load, the
  PDP) — a few milliseconds in-region.
- **CPU, not the pool, is the local limit.** Pool 10 and pool 20 give the same throughput; pool 3
  is 30–40 % slower. The engine is not the cost: projecting, laying out and planning 200 fields
  takes under 0.25 ms together. The rest is HTTP, the driver and JSON — and Postgres and Cerbos
  share the laptop's CPU in this run.
- **Pool pressure stays the one to watch on AWS.** The read still fans out to 10 queries at its
  peak (8 for the loan's parts, 2 for the person's roles). With RDS latency each holds a connection
  longer than locally. If staging shows pool waits, fold the eight reads into one query (`json_agg`
  per part) before raising the pool. Don't materialise `wf_effective_access` (doc 20, decision 2).

Still to do in AWS (needs the go-ahead to run against a deployed environment): run the benchmark's
scenario against development (0.25 vCPU) and staging, read `loan.view.latency` and
`LoanViewLatency` on the dashboard, and confirm the pool numbers there.

