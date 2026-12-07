# Workflow engine — manual tests, phases 0–4

83 test cases for what is built so far (doc 20 has the status, doc 19 the design). The same cases
are in `Monocle-OS-Workflow-Engine-test-cases.csv` (Jira import, IDs `TC-WF-*`, labels `workflow-engine`,
`wf-phase-N`).

## What to know before you start

- **Dev:** https://dev.monocle.gomagentic.com (web app) · https://api.dev.monocle.gomagentic.com (API).
  `/health` must show a commit hash, not `local-20261006…`.
- **Phase 3 cases are tested through the API** with the console helper below. **Phase 4 cases are
  tested in the web app**: since Phase 4 the pipeline, the loan record and the intake use the real
  API (only the Home dashboard and notifications are still mock data). On dev this needs the 4c–4e
  backend and frontend deployed (backend first); until then test Phase 4 locally (see below).
- **Accounts:** the seeded `@monacle-os.dev` users with the dev `SEED_PASSWORD`. `admin.ada` needs her
  two-step code. Tests marked *two-step* need the person enrolled in two-step verification
  (Settings › Sign-in & security) and signed in with the code.
- **Publishing on dev changes the live workflow for everyone.** Prefer Discard; publish only harmless edits.

## Setup (once)

1. As admin.ada: Administration › Workflow roles & stages › People — add
   Credit: `underwriter.uma` · Client Management: `processor.paul` · Underwriting: `approver.avery` ·
   Investor Review: `approver.ann` ($1,000,000 approval limit) · Closing: `closer.cole` ·
   CM Team Lead: `processor.paul` · Construction Management: `lo.carol` · Final Reviewers: `lo.bob`.
   (Version 5 renamed Internal Underwrite → Underwriting and 3rd Party Review → Investor Review.)
2. Enroll two-step for `underwriter.uma`, `approver.ann` and `closer.cole`.

## The console helper

Signed in on https://dev.monocle.gomagentic.com, open DevTools › Console and paste (again after every
sign-in):

```js
const API = 'https://api.dev.monocle.gomagentic.com/api/v1'
const call = async (method, path, body, idem = method === 'POST') => {
  const res = await fetch(API + path, {
    method, credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(idem ? { 'Idempotency-Key': crypto.randomUUID() } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => null)
  console.log(res.status, res.headers.get('Idempotent-Replayed') ?? '', json); return json?.data ?? json
}
const callWithKey = (key, path, body = {}) => fetch(API + path, {
  method: 'POST', credentials: 'include',
  headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key }, body: JSON.stringify(body),
}).then(async (r) => console.log(r.status, r.headers.get('Idempotent-Replayed'), await r.json()))
```

**Open a loan** (as `lo.alice`):

```js
const loan = await call('POST', '/loans', { productType: 'bridge', amount: '1000000', interestRate: 0.105, termMonths: 12 })
const id = loan.id   // copy it; after signing in as someone else: const id = '<paste>'
```

**Walk a loan to Investor Review · approved** (each line as the person named):

```js
// uma (Credit)
for (const s of ['pre_approval_requested', 'pre_approved', 'loi_out', 'loi_signed']) await call('PATCH', `/loans/${id}/status`, { statusKey: s })
await call('POST', `/loans/${id}/advance`, {})
// paul (Client Management)
const w = await call('POST', `/loans/${id}/needs`, { items: [{ label: 'Bank statements', category: 'sponsor' }, { label: 'Appraisal', category: 'property' }] })
await call('POST', `/loans/${id}/advance`, {})
for (const n of w.view.needs) await call('PATCH', `/loans/${id}/needs/${n.id}`, { state: 'received' })
await call('POST', `/loans/${id}/advance`, {})
for (const n of w.view.needs) await call('PATCH', `/loans/${id}/needs/${n.id}`, { state: 'cleared' })
// avery (Underwriting) — "Approved" moves the loan to Investor Review by itself (version 5)
await call('PATCH', `/loans/${id}/values`, { values: { ltv: 0.7, creditMemoRating: '2 · Low' } })
await call('PATCH', `/loans/${id}/status`, { statusKey: 'approved' })
// ann (Investor Review)
await call('PATCH', `/loans/${id}/status`, { statusKey: 'approved' })
```

`view.can` in any response says what the signed-in person may do next — use it when a step is refused.

## Testing Phase 4 locally

1. Backend (`monacle-os-backend`, branch `feat/phase-4e-hardening`): `bun run dev` and
   `bun run db:migrate` (0028 installs version 6, 0029 the vendor directory).
2. Frontend (`monacle-os-frontend`, branch `feat/phase-4c-data-sheet`): `bun run dev`, with no
   `API_PROXY_TARGET` in `.env.development.local` (so `/api` goes to `localhost:3000`). Open
   http://localhost:5180 — the local backend accepts sign-ins from that address only.
3. Accounts: the seeded `@monacle-os.dev` users; the password is in the backend README (Local
   accounts). The local seed's workflow team: **Credit** `approver.avery` · **Client Management**
   `processor.paul` · **Underwriting** `underwriter.uma` · **Investor Review** `approver.ann` ·
   **Closing** `closer.cole`. Nobody is seeded in Loan Officer, CM Team Lead, Construction
   Management or Final Reviewers — tasks for those roles need an admin to add people first.
4. Loans opened before 0028 stay on their version; open a new loan (4.03) to see version 6.
5. There is no screen for adding a borrower yet: the pipeline shows "No borrower yet" until one is
   added through the API (4.27).

## Test cases


### Phase 0 · Shared engine and contract


#### TC-WF-0.01 · Engine test suite passes

*High · Developer machine*

**Steps**

1. In monacle-os-frontend/packages/workflow-engine run `npx vitest run` (Node 22)

**Expected**

- All test files pass (87 tests at v0.5.0)
- No test is skipped


#### TC-WF-0.02 · Backend runs the same engine as the web app

*High · Developer machine*

**Steps**

1. In monacle-os-backend run `bun run engine:check`
2. Edit any file under vendor/workflow-engine, run it again, then revert the edit

**Expected**

- First run: "Vendored engine 0.5.0 matches ../monacle-os-frontend/packages/workflow-engine"
- After the edit: fails with "edited by hand"


#### TC-WF-0.03 · Builder checks rules instantly, before saving

*Medium · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Sign in as admin.ada, open Administration › Workflow
2. Break a rule: remove the only status of a stage, or give a select field no options

**Expected**

- The Publish button changes to "Publish · N to fix" without a page reload
- Undoing the change clears the issue


### Phase 1 · Version spine and read API


#### TC-WF-1.01 · Workflow admin menu needs workflow.manage

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Sign in as admin.ada (two-step code)
2. Open the Administration group in the sidebar
3. Sign out; sign in as lo.alice

**Expected**

- admin.ada sees Workflow, Workflow roles & stages, Fields & forms, Field access, Email templates, Preview
- lo.alice sees none of them
- lo.alice opening /admin/workflow directly gets a no-access page, not the builder


#### TC-WF-1.02 · The builder loads the live version from the server

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As admin.ada open Administration › Workflow
2. Reload the page

**Expected**

- Header shows Bridge lending with "v5 live" (v6 after anyone publishes)
- Stages Pre-Approval → Pre-Processing → Processing → Internal Review → Investor Review → Closing
- Nothing is read from mock data (DevTools › Network shows /api/v1/workflows calls answered 200)


#### TC-WF-1.03 · Everyone signed in reads a published version; only admins read the draft

*High · Browser console helper*

**Steps**

1. As lo.alice: call('GET', '/workflows/wf_bridge_lending/versions/1')
2. As lo.alice: call('GET', '/workflows/wf_bridge_lending')
3. As lo.alice: call('GET', '/workflows/wf_bridge_lending/versions/99')
4. Signed out (new private window): fetch the same URL

**Expected**

- versions/1 → 200 with the version-1 document
- /workflows/wf_bridge_lending → 403
- versions/99 → 404
- Signed out → 401


#### TC-WF-1.04 · All built-in versions are installed and sealed

*Medium · Browser console helper*

**Steps**

1. As admin.ada: call('GET', '/workflows/wf_bridge_lending')

**Expected**

- published lists versions 1–5
- Version 5 is the Workflow sheet: 77 tasks, roles Construction Management, CM Team Lead and Final Reviewers, overlays On-Hold, Withdrawn, Declined
- There is no way in the UI to edit a published version — edits always go to the draft


### Phase 2 · Builder persistence and publish


#### TC-WF-2.01 · An edit is saved to the draft, not to the live version

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As admin.ada rename a step (e.g. "Credit review" → "Credit review (test)")
2. Watch the header save state, then reload the page

**Expected**

- Header shows Saving… then Saved; the draft version (v6) is shown beside "v5 live"
- After reload the renamed step is still there
- Live version is still v5


#### TC-WF-2.02 · A draft never reaches loans

*High · Browser console helper*

**Steps**

1. With an unpublished draft open (2.01), as lo.alice open a new loan (guide, step "Open a loan")
2. call('GET', `/loans/${id}/view`)

**Expected**

- view.workflow.version is the live version (5), not the draft
- The plan shows the step with its live name


#### TC-WF-2.03 · Two people editing the same draft: no lost work

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Open Administration › Workflow in two browsers (both admin.ada)
2. Browser A: rename stage Processing; wait for Saved
3. Browser B (not reloaded): rename a different step

**Expected**

- Browser B shows the dialog "Someone else changed the draft"
- "Keep my changes" → both renames are in the draft after a reload
- Repeat and choose "Drop my changes" → only A's change remains


#### TC-WF-2.04 · Publishing is refused while the draft has errors, with links to fix them

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Break a rule in the draft (as in 0.03)
2. Click Publish
3. Click an issue in the publish sheet

**Expected**

- The publish button in the sheet is disabled; the sheet lists each issue
- Clicking an issue goes to the page/item where it is fixed
- After fixing, the sheet shows no issues


#### TC-WF-2.05 · Publish shows what changes

*Medium · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Make two harmless edits (rename a step, change an email template subject)
2. Click Publish

**Expected**

- The sheet's changes section lists both edits, grouped by area


#### TC-WF-2.06 · Publishing needs two-step verification and makes a new live version

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. NOTE: this changes the live workflow on dev for everyone — publish only harmless edits
2. As admin.ada (signed in with the two-step code) publish the draft
3. As lo.alice open a new loan; view an older loan opened before the publish

**Expected**

- Header shows "v6 live"; no draft remains
- New loan: view.workflow.version = 6
- Older loan: still on version 5 (loans never re-pin)


#### TC-WF-2.07 · Discarding the draft

*Medium · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Make an edit, then Discard and confirm
2. Reload

**Expected**

- The edit is gone; the builder shows the live version again


#### TC-WF-2.08 · Where a field is used

*Medium · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Administration › Fields & forms → open Sponsor SSN / EIN, then Buy rate

**Expected**

- Sponsor SSN shows the forms and access rules that use it
- Buy rate shows its access rules (hidden for Loan Officer, Client Management, 3rd Party Review)


#### TC-WF-2.09 · Every saved change is logged

*Low · Browser console helper*

**Steps**

1. After 2.01–2.05, as admin.ada: call('GET', '/workflows/wf_bridge_lending/changes')

**Expected**

- One entry per saved change, newest first, with who made it


### Phase 3 · Runtime core (3a–3c)


#### TC-WF-3.01 · Workflow teams: people are added to roles; administrators never are

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Administration › Workflow roles & stages › each role's People: add the team from the guide (setup step 1)
2. Try to add admin.ada to Credit
3. Reload the page

**Expected**

- Each person appears under their role and stays after reload
- Adding admin.ada is refused (administrators don't work loans)


#### TC-WF-3.02 · A new loan is pinned to the live version, first stage, opened by its Loan Officer

*High · Browser console helper*

**Steps**

1. As lo.alice open a loan (guide)
2. call('GET', `/loans/${id}/view`)

**Expected**

- workflow = { key: wf_bridge_lending, version: 5 } (or the latest published)
- stage pre_approval, status credit_review
- actingRoles = [loan_officer]
- history has one entry: (none) → pre_approval / credit_review


#### TC-WF-3.03 · Only the deal team and compliance see a loan

*High · Browser console helper*

**Steps**

1. GET the loan's view as people.hana, as admin.ada, as compliance.cara, as closer.cole

**Expected**

- people.hana → 404
- admin.ada → 404 (administrators never see loans)
- compliance.cara → 200
- closer.cole (on the Closing team) → 200


#### TC-WF-3.04 · Status moves belong to the stage's role

*High · Browser console helper*

**Steps**

1. As lo.alice: PATCH status pre_approval_requested
2. As underwriter.uma (Credit): PATCH pre_approval_requested, pre_approved, loi_out, loi_signed in turn
3. As uma: PATCH status in_review

**Expected**

- lo.alice → 403 (Pre-Approval statuses are Credit's); her view.can.setStatuses is empty
- uma → 200 each; view.status follows
- in_review → 422 STATUS_NOT_IN_STAGE (not a Pre-Approval status)


#### TC-WF-3.05 · An unmet gate refuses the move with every reason

*High · Browser console helper*

**Steps**

1. Open a new loan; as uma: call('POST', `/loans/${id}/advance`, {}, true) before LOI Signed

**Expected**

- 409 GATE_NOT_MET
- error.details lists each unmet condition with its reason
- The loan has not moved (view.stage still pre_approval)


#### TC-WF-3.06 · Moves need an Idempotency-Key and happen once

*High · Browser console helper*

**Steps**

1. With the loan at LOI Signed: advance WITHOUT the key (pass false as the 4th argument)
2. Advance twice with the SAME key (see guide: callWithKey)

**Expected**

- Without key → 400
- Both keyed calls → 200; the second has header Idempotent-Replayed: true
- The loan moved one stage only (pre_processing)


#### TC-WF-3.07 · Needs list drives Pre-Processing and Processing

*High · Browser console helper*

**Steps**

1. As processor.paul (Client Management): POST needs with 3 items
2. Advance; mark each need received; advance
3. Before marking them received, try to advance

**Expected**

- Adding needs → 200; advance → processing
- Advance with needs outstanding → 409 with the needs condition
- After all received → internal_review


#### TC-WF-3.08 · Fields by role: hidden fields are never sent

*High · Browser console helper*

**Steps**

1. At Internal Review, as approver.avery (Internal Underwrite): PATCH values { ltv: 0.7, creditMemoRating: "2 · Low" }
2. GET view as lo.alice

**Expected**

- avery → 200, both values in view.fields
- lo.alice's response does not contain "creditMemoRating" or "2 · Low" anywhere


#### TC-WF-3.09 · PII is stored encrypted and shown masked; entering it needs two-step

*High · Browser console helper*

**Steps**

1. As uma WITHOUT two-step: PATCH values { sponsorSsn: "123-45-6789" } at Pre-Approval
2. As uma signed in WITH two-step: the same
3. GET view as anyone on the loan

**Expected**

- Without two-step → 403
- With two-step → 200
- view shows •••-••-6789; the full number never appears in any response


#### TC-WF-3.10 · A field change sets off its rule (needs a published rule)

*Low · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. The built-in workflow has no field-change rule: in the builder add an automation "when Risk rating changes to 4 · Elevated → set status Items Requested" (Internal Review) and publish (see 2.06 note)
2. On a NEW loan at Internal Review as avery: PATCH values { creditMemoRating: "4 · Elevated" }

**Expected**

- status becomes items_requested
- Loans opened before the publish are unaffected (they keep their version)


#### TC-WF-3.11 · Review findings block the investor gate until cleared

*High · Browser console helper*

**Steps**

1. At Internal Review as avery: POST findings { review: "internal", title: "Missing rent roll", severity: "high" }
2. As avery set status approved (v5 tries to move the loan on by itself)
3. As avery clear the finding with note "ok" then "Rent roll received"
4. Advance again

**Expected**

- With the finding open the loan stays in Internal Review; the response notices say "Not moved to Investor Review yet: … findings …"
- Note "ok" → 400 (at least 3 characters); proper note → 200
- After clearing, as uma advance → investor_review


#### TC-WF-3.12 · Gate override: only an overridable condition, with a reason, two-step (needs a published rule)

*Low · Browser console helper*

**Steps**

1. No gate condition in built-in version 4 is overridable: in the builder make "LTV within policy" into Investor Review overridable by Credit, and publish (see 2.06 note)
2. NEW loan at Internal Review with ltv 0.8: as uma advance with overrides: [{ conditionId: "policy:ltv", reason: "short" }]
3. Again with reason "Approved exception, credit memo 14", signed in with two-step
4. Override "findings:internal" (not overridable) the same way

**Expected**

- Short reason → 400
- Proper reason + two-step → 200; the timeline shows an override entry with the reason
- Non-overridable → 422 OVERRIDE_NOT_ALLOWED


#### TC-WF-3.13 · The credit approval: two-step, within limit, independent

*High · Browser console helper*

**Steps**

1. Loan of $1,000,000 at Investor Review / approved
2. Advance as approver.ann WITHOUT two-step
3. Advance as approver.ann WITH two-step
4. Repeat on a $1,500,000 loan
5. Add approver.avery to 3rd Party Review too; on a loan avery underwrote, advance as avery

**Expected**

- No two-step → 403
- $1M → 200: stage closing, view.approval names ann
- $1.5M → 403 (over ann's $1,000,000 limit)
- avery → 403 (approver underwrote the loan)


#### TC-WF-3.14 · Terms lock at approval

*High · Browser console helper*

**Steps**

1. On the approved loan as closer.cole: PATCH values { amount: 900000 }

**Expected**

- 422; error names amount as locked


#### TC-WF-3.15 · Funded needs signed closing documents and two-step

*High · Browser console helper*

**Steps**

1. In Closing before the documents are signed, as cole (two-step): PATCH status funded

**Expected**

- 409 STATUS_REQUIREMENTS_NOT_MET (closing documents not signed)
- Once the envelope is completed: funded → 200; without two-step → 403


#### TC-WF-3.16 · Vendor work runs as workflow automations

*Medium · Browser console helper*

**Steps**

1. Set a loan to loi_out; then approve a loan into Closing
2. call('GET', `/documents?loanId=${id}`) after a minute

**Expected**

- A term sheet is generated after LOI Out
- The closing package and a signature envelope are requested on entering Closing (dev uses the fake vendor adapters)


#### TC-WF-3.17 · The deal team is notified of moves

*Medium · Browser console helper*

**Steps**

1. After any advance, as lo.alice: call('GET', '/notifications')

**Expected**

- A notification for the stage change of the loan


#### TC-WF-3.18 · A step done by hand can be reopened, and the reopening is recorded

*Medium · Browser console helper*

**Steps**

1. Pre-Approval steps complete themselves from statuses; at a later stage pick a key from view.can.completeSteps (as the person whose role it is); POST /steps/{key}/complete
2. POST /steps/{key}/reopen
3. GET timeline

**Expected**

- complete → 200, the step shows done in view.plan
- reopen → 200, the step is open again
- Timeline has step completed and reopened entries with who


#### TC-WF-3.19 · Assigning a role on a loan needs someone from that role's team

*Medium · Browser console helper*

**Steps**

1. As uma: PUT /team/internal_underwrite { userId: cole's id }
2. Then with avery's id

**Expected**

- cole → refused (not on that team)
- avery → 200; view.team shows avery for Internal Underwrite


#### TC-WF-3.20 · On-Hold stops the loan moving on until removed

*High · Browser console helper*

**Steps**

1. At LOI Signed as uma: POST /overlays/on_hold { reason: "Sponsor travelling" }
2. Advance
3. DELETE /overlays/on_hold; advance

**Expected**

- view.overlay = On-Hold with the reason
- Advance → 409 with condition on-hold
- After removal → advance 200


#### TC-WF-3.21 · Withdrawn takes the loan out of the pipeline until reinstated

*High · Browser console helper*

**Steps**

1. As uma: POST /overlays/withdrawn without a reason
2. With a reason, without two-step
3. With a reason, with two-step
4. PATCH a status; POST /overlays/on_hold
5. DELETE /overlays/withdrawn; PATCH a status

**Expected**

- No reason → 422 OVERLAY_REASON_REQUIRED
- No two-step → 403
- Two-step → 200; view.can shows only removeOverlay true
- Status → 409 LOAN_OUT_OF_PIPELINE; on_hold → 409 OVERLAY_ALREADY_SET
- Reinstated → status change 200


#### TC-WF-3.22 · Declined is Credit's alone, and not in Closing

*High · Browser console helper*

**Steps**

1. As lo.alice: POST /overlays/declined { reason }
2. As uma (two-step): the same
3. On a loan in Closing as uma: the same

**Expected**

- lo.alice → 403 and "declined" is not in her can.placeOverlays
- uma → 200
- In Closing → 422 OVERLAY_NOT_ALLOWED_HERE


#### TC-WF-3.23 · The buy rate never reaches a Loan Officer

*High · Browser console helper*

**Steps**

1. As uma at Pre-Approval: PATCH values { buyRate: 0.0815 }
2. GET view as lo.alice — now and again after the loan reaches Closing
3. As lo.alice: PATCH values { buyRate: 0.09 }

**Expected**

- uma sees buyRate 0.0815
- lo.alice's response never contains "buyRate" or "0.0815"
- lo.alice write → 403


#### TC-WF-3.24 · Loan timeline

*Medium · Browser console helper*

**Steps**

1. After 3.20–3.21: call('GET', `/loans/${id}/timeline`) as lo.alice; then as admin.ada

**Expected**

- Entries newest first: moves (incl. overlay_on / overlay_off with the overlay key), step events, overrides — each with who
- admin.ada → 404


#### TC-WF-3.25 · The legacy loan endpoints are gone

*Medium · Browser console helper*

**Steps**

1. call('PATCH', `/loans/${id}`, { amount: 1 })
2. call('POST', `/loans/${id}/decisions`, {})
3. call('GET', '/leads')

**Expected**

- Each → 404 ROUTE_NOT_FOUND


#### TC-WF-3.26 · Loans opened before the workflow were moved onto it

*Medium · Browser console helper*

**Steps**

1. call('GET', '/loans') as compliance.cara; open the view of a loan created before 8 Oct

**Expected**

- Every loan has a workflow stage and status (none blank)
- Older loans are on version 2 with a "backfill" first history entry; legacy declined/withdrawn loans sit at pre_approval / not_pre_approved


#### TC-WF-3.28 · v5: the hand-off email moves the loan to Pre-Processing only once the LOI is signed

*High · Browser console helper*

**Steps**

1. New loan; as uma: POST /steps/send-hand-off/complete (key) while at Credit Review
2. Set the statuses up to loi_signed; POST /steps/send-hand-off/reopen; complete it again

**Expected**

- First: 200, the loan stays in Pre-Approval; notices say "Not moved to Pre-Processing yet: LOI countersigned…"
- Second: the loan is in Pre-Processing; the timeline shows the move made by an automation


#### TC-WF-3.29 · v5: tasks that set the substage

*Medium · Browser console helper*

**Steps**

1. As uma complete internal-pre-approval-received, then send-loi-package, then loi-signed (each with a key)

**Expected**

- Status becomes Pre-Approval Requested, LOI Out, LOI Signed in turn


#### TC-WF-3.30 · v5: "if purchase / refinance / applicable" tasks

*High · Browser console helper*

**Steps**

1. In Processing as paul (Client Management edits there): PATCH values { transactionType: "Purchase" }; read view.plan
2. As paul: PATCH { transactionType: "Cash-out Refinance" }; read view.plan
3. As uma (Credit may set Capital Source at any stage): PATCH { capitalSource: "SCIF" }

**Expected**

- Purchase: "Upload the PSA" / "Approve the PSA" listed, no VOM or payoff
- Refinance: "Upload the VOM" / "Upload the payoff" listed, no PSA
- SCIF or Fortress: "Submit to Setpoint" listed


#### TC-WF-3.31 · v5: Capital Source belongs to Credit and the final reviewers; setting it selects the investor

*High · Browser console helper*

**Steps**

1. At Pre-Approved as lo.alice and as paul: PATCH values { capitalSource: "Fortress" }
2. As uma: the same
3. Read view.plan

**Expected**

- lo.alice / paul → 403
- uma → 200
- "Select the investor" shows done


#### TC-WF-3.32 · v5: anyone may put a loan On-Hold; only Credit or the final reviewers take it off

*High · Browser console helper*

**Steps**

1. As lo.alice: POST /overlays/on_hold { reason }
2. As paul: DELETE /overlays/on_hold
3. As lo.bob (Final Reviewers): DELETE /overlays/on_hold

**Expected**

- lo.alice → 200
- paul → 403
- lo.bob → 200


#### TC-WF-3.33 · v5: a task shared by several functions; a person task

*Medium · Browser console helper*

**Steps**

1. In Processing: complete approve-budget as lo.carol (Construction Management)
2. In Pre-Processing: complete assign-cm as paul (CM Team Lead) and as uma

**Expected**

- lo.carol → 200 (Credit, Construction Management and Underwriting may do it)
- paul → 200; uma → 403


#### TC-WF-3.27 · After the contract migration (0023): legacy history kept, legacy machine gone

*Medium · Developer machine*

**Steps**

1. Only after 0023 is deployed. As the reporting DB role: select count(*) from archive.loan_stage_history and archive.loan_decisions
2. As the app DB role: the same
3. Repeat 3.02–3.05

**Expected**

- Reporting reads the archived rows (counts match before the migration)
- App role → permission denied
- Loans still open and move normally


### Phase 4 · Dynamic data, layout and the real loan screens (4a–4e)


#### TC-WF-4.01 · Pipeline lists real loans with counts by stage and hold

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Sign in as lo.alice and open Pipeline (/pipeline)
2. Read the tabs above the table, then open another tab

**Expected**

- Tabs: All, the six stages (Pre-Approval … Approved), then On-Hold, Withdrawn, Declined — each with a count
- Rows show loan number, borrower ("No borrower yet" until one is added), product, amount, stage and status, days in status, Loan Officer
- The URL follows the tab (?stage=… or ?hold=on_hold) and Back returns to the previous tab


#### TC-WF-4.02 · Pipeline search, profile filters, sorting and paging

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Type the first characters of a loan number (e.g. LN-2026) in the search box
2. Set "Loan type" on one loan to Bridge (record › Loan › Loan profile), then pick Bridge in the pipeline's loan-type filter
3. Click the Amount, Days in status and Updated headers; change rows per page

**Expected**

- Search narrows to matching loans after typing pauses; "Clear filters" restores the list
- The transaction type / loan type / capital source filters list the workflow's options; only matching loans stay
- Sorting and paging are done by the server and kept in the URL (sort=, order=, page=, size=)


#### TC-WF-4.03 · New loan intake opens a real loan on the live version

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As lo.alice: Pipeline › New loan; press Open loan with nothing filled in
2. Pick a product, enter 1,250,000, rate 10.75, term 24; Open loan

**Expected**

- Errors: "Choose a product" and "Enter the loan amount" (rate, term and purpose are optional)
- A toast "LN-… opened"; the record opens on its Workflow tab, in Pre-Approval · Credit Review, Workflow v6
- The new loan is in the pipeline with lo.alice as its Loan Officer


#### TC-WF-4.04 · Row and bulk actions; CSV export

*Medium · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Open a row's ⋯ menu; use Copy loan ID and Open loan record
2. Select two rows; use Export in the bulk bar

**Expected**

- The ⋯ menu offers Open, Copy loan ID, Reassign…, Put on hold… (or Resume, if held)
- Export downloads pipeline-<date>.csv with the selected loans (labels, not keys)


#### TC-WF-4.05 · Hold and resume from the pipeline; refusals are per loan

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As lo.alice: ⋯ › Put on hold… on her loan; press Place On-Hold empty, then give a reason
2. As processor.paul (Client Management): ⋯ › Resume on that loan
3. As approver.avery (Credit): Resume it

**Expected**

- An empty reason is refused with the reason message; with one: "<ref> placed On-Hold", the row shows On-Hold beside its stage, the On-Hold count goes up
- paul: "<ref> wasn't changed" with the server's reason (only Credit or the final reviewers take a hold off)
- avery: resumed, back in the pipeline


#### TC-WF-4.06 · Reassign the Loan Officer

*Medium · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Precondition: an admin added a second person to the Loan Officer role (Administration › Workflow › People)
2. As approver.avery: ⋯ › Reassign… on a loan; pick the other Loan Officer

**Expected**

- The list shows the workflow team's Loan Officers (without the current one)
- The row's Loan Officer changes; without the precondition the list is empty


#### TC-WF-4.07 · The record reads from the server: header, tabs, rail

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Open the loan from 4.03 as lo.alice

**Expected**

- Header: loan number, stage and status badges, days in status, Workflow v6
- Tabs: Workflow, Loan, Property, Sponsor, Transaction, Contacts, Project, Activity; the Deal team card on the right
- The breadcrumb shows the loan number once loaded


#### TC-WF-4.08 · Statuses and the move to the next stage, with the gate

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As approver.avery on a Credit Review loan: More › Set status › Pre-Approval Requested, Pre-Approved, LOI Out
2. Press Move to Pre-Processing; read the dialog
3. Set LOI Signed; Move to Pre-Processing again with a note

**Expected**

- Each status change shows a toast and the header updates
- Before LOI Signed: the dialog lists what is not met yet and its Move button is disabled
- After: the loan is in Pre-Processing; the Activity tab shows the move with the note


#### TC-WF-4.09 · The Workflow tab: complete, decide and reopen steps

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As approver.avery in Pre-Approval: Complete a step (e.g. Verify the No Fly list)
2. Reopen it with the ↺ button
3. As lo.alice: look for Complete buttons on Credit's steps

**Expected**

- Done steps show who and when; the count "N of M done" moves
- Reopen puts it back; both appear in Activity
- lo.alice has no Complete button on Credit's steps


#### TC-WF-4.10 · Needs list on the record

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As processor.paul in Pre-Processing: Needs list › Add item (label, category)
2. Use the item's ⋯ to mark it Received, then Cleared
3. Press Move to Processing before and after adding items

**Expected**

- Items appear with their state; moves show a toast
- Processing is refused until the needs list is issued, then allowed


#### TC-WF-4.11 · On-Hold, Withdrawn and Declined from the record

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As lo.alice: More › Mark On-Hold (reason required)
2. As approver.avery: More › Mark Withdrawn without two-step

**Expected**

- On-Hold: a banner says the loan keeps its stage; Move is not offered while held
- Withdrawn / Declined need a two-step sign-in: without it the action is refused (or not offered); with it the banner says the loan is out of the pipeline and only Reinstate is offered


#### TC-WF-4.12 · A field change saved against a stale copy is refused, not lost

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Open the same loan as approver.avery in two browser windows
2. In window 1: Loan tab › Loan profile › Edit, change Exit strategy, Save
3. In window 2 (still showing the old copy): edit the same section, Save

**Expected**

- Window 1 saves
- Window 2: "Someone else changed this loan" with "Reload the loan"; nothing is overwritten


#### TC-WF-4.13 · Unknown or unreadable loan ids

*Low · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Open /loans/not-a-loan and a loan link from the (still mocked) Home dashboard

**Expected**

- Both show "Loan not found" with "Back to the pipeline"


#### TC-WF-4.14 · Version 6: the Data sheet's tabs and sections

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As approver.avery open a v6 loan; visit each tab

**Expected**

- Loan: Loan profile, Requested by the LO, Terms, Loan structure, Pricing, Broker, Underwriting
- Property: Address, Ownership, Units and area · Sponsor: Sponsor, Guarantors, Experience, Track record
- Transaction: Dates, Appraisal and budget vendors, Orders, Time stamps · Contacts: Companies + five groups · Project: Project
- Each field's help names its Data sheet row


#### TC-WF-4.15 · Estimate beside final value

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Loan tab › Loan structure (and Property › Units and area, Sponsor › Experience)

**Expected**

- One row per item: the pre-approval estimate and the Processing value (AIV, ARV, Budget, Initial proceeds, Holdback, Interest reserve, Loan term, # of extensions…)
- A final value shows empty until it is entered in Processing


#### TC-WF-4.16 · "Locked once the loan enters Pre-Processing"

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. In Pre-Approval as approver.avery: edit Approximate borrower FICO and Estimated AIV; save
2. Move the loan to Pre-Processing (4.08) and open the same sections

**Expected**

- In Pre-Approval both save
- From Pre-Processing they are read-only for everyone (no Edit for that section if nothing else is editable)
- Fields without a lock (e.g. Property type for lo.alice) stay editable


#### TC-WF-4.17 · Processing values open in Processing

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. In Pre-Approval: look at Appraised AIV, Budget, # of non-ADU units
2. In Processing as processor.paul: edit them

**Expected**

- Before Processing they read only
- In Processing Credit and Client Management can enter them


#### TC-WF-4.18 · Who writes which field (the sheet's write column)

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. In Pre-Approval compare lo.alice and approver.avery on: Property street (LO / Credit), Target funding date (LO), Estimated budget (Credit), Broker (Credit / CM)

**Expected**

- Each person can edit exactly the fields the sheet gives them; the rest read only


#### TC-WF-4.19 · The buy rate stays Credit's

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As approver.avery: Loan › Pricing — enter Estimated buy rate
2. Open the loan as lo.alice and as processor.paul
3. Open it as underwriter.uma

**Expected**

- avery edits it
- lo.alice and paul see no Pricing section at all
- uma sees it read-only


#### TC-WF-4.20 · "All but LO": appraisers are hidden from the Loan Officer

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Contacts tab as lo.alice, then as approver.avery

**Expected**

- lo.alice sees no Appraisers group and no Appraisal company
- avery sees and edits them


#### TC-WF-4.21 · "If purchase / refinance", broker and fee-type fields appear only when they apply

*Medium · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Loan › Loan profile: set Transaction type to Purchase, then Cash-out Refinance
2. Loan › Broker: tick Broker; set "Broker origination fee in" to %, then $
3. Set Loan type to Renovation

**Expected**

- Purchase: Estimated purchase price (Loan structure); Refinance: Purchased price / date (Property › Ownership) and the refinance toggles
- Broker fields show only with Broker ticked; Broker fee (%) or ($) follows the choice
- Renovation substatus (Heavy, Light, Lot Split) shows only for Renovation


#### TC-WF-4.22 · Time stamps are set by their task

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As approver.avery: complete "Send the LOI package (to the client or LO)" on the Workflow tab
2. Transaction › Time stamps

**Expected**

- "LOI sent" shows the date and time it was done
- Nobody can type into a time stamp


#### TC-WF-4.23 · Guarantors group: add, edit, primary, remove

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. Sponsor › Guarantors as approver.avery: Add guarantor (name, email, phone) twice
2. Use ⋯ › Make primary on the second; ⋯ › Remove on one
3. As lo.alice: open the group

**Expected**

- The first is Primary; Make primary moves the badge
- The last remaining guarantor can't be removed (the group needs one); the server's message shows
- lo.alice can read the guarantors but not change them


#### TC-WF-4.24 · Pick a contact field from the vendor directory

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As approver.avery: Transaction › Appraisal and budget vendors › Edit
2. Open the AMC picker

**Expected**

- The picker lists the company's vendors by name (empty on a new database)


#### TC-WF-4.25 · Add a vendor from a contact field

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. In the same section press "New contact" under AMC; press Add contact empty
2. Choose Company, name it, add an email; Add contact; Save the section
3. Open another loan's AMC picker

**Expected**

- Empty: "Enter the company name"
- The new vendor is picked at once and shows by name after saving
- It is listed on every loan (the directory is company-wide)


#### TC-WF-4.26 · Contact groups: title, escrow, insurance, lawyers

*Medium · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As processor.paul in Pre-Processing: Contacts › Title agents › Add title agent; pick or add a contact
2. Try the same in Pre-Approval

**Expected**

- In Pre-Processing the agent is added and shown by name
- In Pre-Approval the groups read only (they open in Pre-Processing)


#### TC-WF-4.27 · Borrowers and guarantors never appear in the vendor picker

*Medium · Browser console helper*

**Steps**

1. Add a borrower to a loan through the API: call('POST', `/loans/${id}/parties`, { role: 'borrower', contact: { contactType: 'individual', firstName: 'Bea', lastName: 'Borrower' } })
2. Open a contact picker in the web app; search the pipeline for "Borrower"

**Expected**

- Bea is not in any contact picker
- The pipeline finds the loan by the borrower's name and shows "Bea Borrower" in its row


#### TC-WF-4.28 · Activity: moves, steps and overrides, newest first

*Medium · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. After 4.08–4.09 open the Activity tab

**Expected**

- Each entry says what happened, who and when ("Moved to Pre-Processing", "Completed …", status changes, holds)


#### TC-WF-4.29 · Formulas and locks are read-only for everyone

*Low · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As approver.avery and as an admin preview, look for any calculated field (version 6 has none yet) and for locked fields after Pre-Processing

**Expected**

- No Edit is offered for a section whose fields are all locked or calculated


#### TC-WF-4.30 · Admin: the workflow builder shows version 6

*High · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As admin.ada (two-step): Administration › Workflow
2. Look at fields, collections and the published versions

**Expected**

- Live version is 6; 136 fields; collections guarantors, appraisers, title / escrow / insurance agents, lawyers
- The draft starts as a copy of version 6


#### TC-WF-4.31 · Admin: preview sandbox and email previews use sample loans

*Medium · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. As admin.ada: Administration › Preview; walk a sample loan through a step
2. Administration › Email templates: open a template

**Expected**

- Sample loans (SAMPLE-0000N, one per stage plus one On-Hold) — never real loans
- Reset returns the sample to where it started; no real loan changes


#### TC-WF-4.32 · Phone width

*Medium · Web app (local http://localhost:5180, or dev once deployed)*

**Steps**

1. At 390 px wide: Pipeline, a record, the New loan sheet, the New contact dialog

**Expected**

- Pipeline rows become cards; no sideways scrolling
- Dialogs and sheets fit the screen


#### TC-WF-4.33 · Write lock: a busy loan answers "retry", not a hang

*Low · Developer machine*

**Steps**

1. In monacle-os-backend: bun test tests/api/lock-timeout.test.ts

**Expected**

- Passes: a write behind a held row lock answers 409 RECORD_BUSY with Retry-After: 1 within ~0.3 s (DATABASE_LOCK_TIMEOUT_MS)


#### TC-WF-4.34 · Load test of the loan view

*Medium · Developer machine*

**Steps**

1. In monacle-os-backend (local stack up): bun run bench:view

**Expected**

- Prints 200 fields, 14 SQL queries and 2 Cerbos calls per view
- p95 at concurrency 1 well under 50 ms (≈17 ms on a laptop)

