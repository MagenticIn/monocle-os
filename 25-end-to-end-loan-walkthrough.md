# End-to-end loan walkthrough — from intake to Funded

One loan, taken through every stage of the built-in workflow **"Bridge lending" (version 7)** in the
web app, with the mock data to type at each step. Every step says **who** signs in, **where** to
click, **what** to enter and **what you should see**.

Journey: **Pre-Approval → Pre-Processing → Processing → Internal Review → Investor Review →
Approved (Closing) → Funded**

---

## The mock loan at a glance

| | |
|---|---|
| Borrowing entity | **Harbor Point Holdings LLC** |
| Guarantor | **Daniel Reyes** — `you+reyes@gomagentic.com` (an inbox **you** can open: DocuSign sends the closing documents here) |
| Property | **1452 Harbor View Drive, Jersey City, NJ 07305** — Multifamily, 6 units |
| Transaction | **Purchase**, purchase price **$1,250,000** |
| Loan | **Bridge**, **$850,000**, **10.75 %**, **12 months** → LTV **68 %** |
| Capital source | **Fortress** |

The amount is kept under **$1,000,000** on purpose: that is Ann's approval limit, and she approves
the loan into Closing. LTV must be **≤ 75 %** and DSCR **≥ 1.25** or the investor gate refuses.

---

## Step 0 — Before you start (once)

### 0.1 Where and with what password

| Environment | Web app | Password for every `@monacle-os.dev` account |
|---|---|---|
| **Dev** | https://dev.monocle.gomagentic.com | The `Dev-…-1!` password printed **once** when dev was seeded (`bun run aws:deploy` → "Seeded accounts use the password: …"). It is **not** the local one. |
| **Local** | http://localhost:5180 | `Monacle-Dev-Password-2026!` |

### 0.2 The people in this walkthrough

| Email | Plays | Needs two-step? |
|---|---|---|
| `lo.alice@monacle-os.dev` | **Loan Officer** — opens the loan | no |
| `credit.cody@monacle-os.dev` | **Credit** (the Credit role) — Pre-Approval, LOI, appraisal | no |
| `client.cleo@monacle-os.dev` | **Client Management** (the Client manager role) — needs list, Processing | no |
| `cmlead.leah@monacle-os.dev` | **CM Team Lead** (the CM team lead role) — assigns the CM, signs off the CM's work | no |
| `reviewer.finn@monacle-os.dev` | **Final Reviewers** (the Final reviewer role) — internal final review *(optional here)* | no |
| `underwriter.uma@monacle-os.dev` | **Underwriting** + **Construction Management** — LTV/DSCR, track record | no |
| `approver.ann@monacle-os.dev` | **Investor Review** — investor decision, **approval into Closing** (limit $1,000,000) | **yes** |
| `closer.cole@monacle-os.dev` | **Closing** — loan docs, **Funded** | **yes** |
| `admin.ada@monacle-os.dev` | Administrator — team setup only (sees no loans) | yes |

### 0.3 Check the workflow team (admin.ada)

Sign in as `admin.ada` (with her two-step code) → **Administration › Workflow roles & stages ›
People**. Make sure each role has at least this person:

| Workflow role | Person |
|---|---|
| Credit | credit.cody |
| Client Management | client.cleo |
| CM Team Lead | cmlead.leah |
| Underwriting | underwriter.uma |
| Construction Management | underwriter.uma |
| Investor Review | approver.ann |
| Closing | closer.cole |
| Final Reviewers | reviewer.finn |

> Before the Credit, Client manager, CM team lead and Final reviewer roles (migrations 0052–0054) the
> Credit seat was `approver.avery` and the Client Management seat `processor.paul`; dev may still
> have them on those teams; doc 21 sets it up differently again (Credit = uma, Underwriting = avery). Either works —
> just swap the names in the steps below. The one hard rule: **the person who approves into Closing
> (Ann) must not hold Underwriting or Loan Officer on this loan**, and the loan amount must be within
> their approval limit.

### 0.4 Two-step verification for Ann and Cole

Sign in as each → **Settings › Sign-in & security** → turn on two-step, scan the QR code with an
authenticator app, enter the code. From then on they sign in with password **+ code**. Approving
into Closing and marking Funded are refused without it.

### 0.5 Prepare dummy PDFs

Any small PDF works. Name them so the needs list reads well, e.g.:

```
LOI_signed_HarborPoint.pdf          Authorization_DReyes.pdf          DriversLicense_DReyes.pdf
Application_DReyes.pdf              BankStatements_DReyes_Aug-Sep.pdf SREO_DReyes.pdf
CreditReport_DReyes.pdf             Background_DReyes.pdf             UCC_DReyes.pdf
FederalDisclosures.pdf              EntityBankStatements_Aug-Sep.pdf  OperatingAgreement_HarborPoint.pdf
TrackRecord_DReyes.pdf              GoodStanding_HarborPoint.pdf      OrgChart_HarborPoint.pdf
PSA_1452HarborView.pdf              EscrowContact.pdf                 Appraisal_1452HarborView.pdf
PrelimTitle_1452HarborView.pdf
```

---

## Step 1 — Loan Officer opens the loan

**Sign in:** `lo.alice@monacle-os.dev` / *(password from 0.1)*

**Where:** **Pipeline** → **New loan**

| Field | Enter |
|---|---|
| Product | **Bridge** |
| Requested amount | **850,000** |
| Rate | **10.75** |
| Term | **12** (months) |
| Purpose | **Purchase of a 6-unit multifamily at 1452 Harbor View Drive, Jersey City, NJ. Light cosmetic work, exit by refinance in 12 months.** |

Click **Open loan**.

**Expect:** the loan record opens — header shows the loan's reference number (note it down), stage **Pre-Approval**, status **Credit Review**. Alice is on the Deal team as
Loan Officer.

## Step 2 — Loan Officer fills in the intake details

Still as Alice, on the loan record:

**Property tab › Address**

| Field | Enter |
|---|---|
| Street address (initial) | 1452 Harbor View Drive |
| City (initial) | Jersey City |
| State (initial) | NJ |
| ZIP code (initial) | 07305 |
| Property type | Multifamily |

**Loan tab › Loan profile** and **Requested by the LO**

| Field | Enter |
|---|---|
| Transaction type | Purchase |
| Loan type | Bridge |
| Requested total loan amount | 850,000 |
| Requested borrower coupon | 10.75 % |
| Requested origination fee in | % |
| Requested origination fee (%) | 2 % |

**Transaction tab › Dates** — Target funding date: **a date ~6 weeks from today** (e.g. 2026-11-30).

**Workflow tab › Needs list** → *General upload (Loan Officer)* → **Upload…** → any PDF *(optional —
it never blocks a gate).*

## Step 3 — Loan Officer adds the guarantor as a loan party ⚠️ required for DocuSign

There is no screen for this yet. **Do it now — before the loan reaches Closing.** When the loan
enters Closing, the platform builds the closing package and sends a DocuSign envelope to the loan's
borrower/guarantor parties; with no party email, the envelope fails permanently and **Funded can
never be reached**.

Still signed in as Alice, on the loan record copy the loan id from the URL (`/loans/<id>`), then
open **DevTools › Console** and paste (dev shown; for local use `http://localhost:5180/api/v1`):

```js
const API = 'https://api.dev.monocle.gomagentic.com/api/v1'
const loanId = '<paste the id from the URL>'
const res = await fetch(`${API}/loans/${loanId}/parties`, {
  method: 'POST', credentials: 'include',
  headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
  body: JSON.stringify({
    role: 'guarantor',
    ownershipPercent: 100,
    contact: {
      contactType: 'individual',
      firstName: 'Daniel', lastName: 'Reyes',
      email: 'you+reyes@gomagentic.com',   // ← an inbox you can open
      phone: '+1 201 555 0142',
    },
  }),
})
console.log(res.status, await res.json())
```

**Expect:** `201`. The pipeline row now shows **Daniel Reyes** instead of "No borrower yet".

**Sign out.**

## Step 4 — Credit: profile, guarantor and investor (Pre-Approval)

**Sign in:** `credit.cody@monacle-os.dev`

Open the loan from **Pipeline** (stage tab *Pre-Approval*).

**Loan tab › Loan profile**

| Field | Enter |
|---|---|
| Capital source | **Fortress** *(auto-completes "Select the investor")* |
| Exit strategy | Refinance |
| Guaranty type | Full recourse |

**Loan tab › Loan structure** (estimates) and **Pricing**

| Field | Enter |
|---|---|
| Estimated purchase price | 1,250,000 |
| Estimated AIV | 1,250,000 |
| Estimated ARV | 1,400,000 |
| Estimated initial proceeds | 850,000 |
| Estimated loan term | 12 |
| Estimated buy rate | 9.25 % |

**Sponsor tab › Sponsor**

| Field | Enter |
|---|---|
| Number of guarantors | 1 |
| Approximate borrower FICO | 742 |
| Approximate net worth | 4,800,000 |
| Approximate borrower liquidity | 650,000 |

**Sponsor tab › Guarantors** → **Add guarantor**

| Field | Enter |
|---|---|
| First name | Daniel |
| Last name | Reyes |
| Email | you+reyes@gomagentic.com |
| Phone | +1 201 555 0142 |
| Repeat guarantor | ☐ |

**Expect:** the Needs list gains **Signed authorization** for Daniel Reyes (plus **Signed LOI**,
already there from the start).

## Step 5 — Credit: work Pre-Approval to LOI Signed

Still as Cody → **Workflow tab**. Complete the steps top to bottom (**Complete**, or the outcome
button where there is one). The status changes by itself as you go:

| # | Step | Click | Status after |
|---|---|---|---|
| 1 | Verify the No Fly list | Complete | Credit Review |
| 2 | Send the internal pre-approval request | Complete | Credit Review |
| 3 | Internal pre-approval received | Complete | **Pre-Approval Requested** |
| 4 | Send the investor pre-approval request | Complete | Pre-Approval Requested |
| 5 | Investor pre-approval received | **Pre-approved** | **Pre-Approved** |
| 6 | Select the investor | *(already done — Capital source = Fortress)* | |
| 7 | Add additional needs-list requirements | Complete | |
| 8 | Send the LOI package | Complete | **LOI Out** *(term sheet generated)* |
| 9 | Order the appraisal | Complete | |
| 10 | LOI signed | Complete | **LOI Signed** |

**Needs list** (same tab):

| Item | Action | File |
|---|---|---|
| Signed LOI | **Upload…** | LOI_signed_HarborPoint.pdf *(auto-completes "Upload the signed LOI")* |
| Signed authorization — Daniel Reyes | **Upload…** | Authorization_DReyes.pdf |

Then the last step:

| 11 | Send the hand-off email (with the appraisal invoice) | Complete | → loan **moves to Pre-Processing** |
|---|---|---|---|

> Shortcut: **More › Set status** walks the statuses directly, and the **Move to Pre-Processing**
> button does the move. The gate only asks for status **LOI Signed**.

**Expect:** stage **Pre-Processing**. The needs list fills up with the standard list (≈ 15 new
items for a purchase with one guarantor).

**Sign out.**

## Step 6 — Client Management: Pre-Processing

### 6a. Leah (CM Team Lead) — assign the CM

**Sign in:** `cmlead.leah@monacle-os.dev` → the loan (stage tab *Pre-Processing*) → **Workflow
tab** → complete **Assign the CM**. **Sign out.**

### 6b. Cleo (Client Management) — the pre-processing work

**Sign in:** `client.cleo@monacle-os.dev`

Open the loan (stage tab *Pre-Processing*) → **Workflow tab**. Complete the tasks:

- Request outstanding authorizations · Send the pre-processing email · Order title ·
  Order escrow · Order legal · Send disclosures to the primary guarantor · Send the application to
  each guarantor · Send the kick-off email · Order UCC searches · Order background reports · Order
  credit reports · Develop the 5-page Google search PDF · Initial track record property list received ·
  Update the track record status · Update the needs list · Approve the guarantors

*(VOM / payoff tasks don't appear — they are refinance-only.)*

**Sponsor tab › Track record** — Track record status: **Initial**
**Sponsor tab › Guarantors** — Authorization status: **Signed 2026-10-12**

**Needs list — upload these now** (*Upload…* on each row):

| Item | File |
|---|---|
| Driver's license — Daniel Reyes | DriversLicense_DReyes.pdf |
| Completed and signed application — Daniel Reyes | Application_DReyes.pdf |
| Last 2 months of consecutive bank statements — Daniel Reyes | BankStatements_DReyes_Aug-Sep.pdf |
| Schedule of real estate — Daniel Reyes | SREO_DReyes.pdf |
| Credit report — Daniel Reyes | CreditReport_DReyes.pdf |
| Background report — Daniel Reyes | Background_DReyes.pdf |
| UCC search — Daniel Reyes | UCC_DReyes.pdf |
| Signed federal disclosures | FederalDisclosures.pdf |
| Last 2 months of consecutive entity bank statements | EntityBankStatements_Aug-Sep.pdf |
| Borrowing entity operating agreement | OperatingAgreement_HarborPoint.pdf |
| Track record | TrackRecord_DReyes.pdf |
| Certificate of good standing | GoodStanding_HarborPoint.pdf |
| Operating agreement org chart | OrgChart_HarborPoint.pdf |
| Purchase and sale agreement (PSA) | PSA_1452HarborView.pdf |
| Escrow contact information | EscrowContact.pdf |

*(No file handy? Row menu → **Mark received** does the same for the gate.)*

Finish with the last task: **Send the update email to the LO (needs list embedded)** → Complete.

**Expect:** loan **moves to Processing** (gate: a needs list was issued). New items appear:
**Appraisal** and **Preliminary title policy**.

## Step 7 — Processing (Cleo + Cody + Leah)

### 7a. Cleo (Client Management) — still signed in

**Loan tab › Loan structure** (final values)

| Field | Enter |
|---|---|
| Purchase price | 1,250,000 |
| Appraised AIV | 1,250,000 |
| Appraised ARV | 1,400,000 |
| Initial proceeds | 850,000 |
| Holdback | 0 |
| Interest reserve | 45,000 |
| # of extensions | 1 |

**Property tab › Units and area** — # of non-ADU units **6** · # of ADU units **0** · Current total SF **5,400**
**Loan tab › Terms** — Loan processing fee **1,495** · Extension fee **8,500**

Needs list → **Preliminary title policy** → Upload… `PrelimTitle_1452HarborView.pdf`

Workflow tab — complete: Approve the guarantors (if not yet) · Upload the operating agreement org
chart (auto) · Approve the operating agreement *(see 7c)* · Request the final structure · Final
structure received · Liquidity meets the initial requirement · Liquidity meets the final
requirement · Liquidity approved / deposits sourced · Request final structure approval from the LO
· Submit to Setpoint *(shows because capital source is Fortress)*. (*Client management manager
internal approval* is the CM Team Lead's — Leah, in 7d.)

**Sign out.**

### 7b. Cody (Credit) — the appraisal

**Sign in:** `credit.cody@monacle-os.dev` → the loan → Needs list → **Appraisal** → Upload…
`Appraisal_1452HarborView.pdf`. Then on the Workflow tab complete **Upload the budget**, **Approve
the budget**, **Send the budget to the appraiser** (manual for a Bridge loan).

### 7c. Accept what came in (each reviewer, on the Needs list → row menu → **Accept…**)

| Who | Accepts |
|---|---|
| **Cody** (Credit) | Signed LOI · Signed authorization · Appraisal |
| **Cleo** (Client Management) | Driver's license *(asks for the expiry date: **2030-08-14**)* · Application · Guarantor bank statements · SREO · Credit report · Background report · UCC search · Federal disclosures · Entity bank statements · Operating agreement · Good standing · Org chart · PSA · Escrow contact · Preliminary title |
| **Uma** (Construction Management) | Track record |

Accepting also auto-completes the matching "Approve …" steps (PSA, appraisal, operating agreement,
track record).

### 7d. Leah signs off, Cleo submits

**Sign in:** `cmlead.leah@monacle-os.dev` → Workflow tab → complete **Client management manager
internal approval**. **Sign out.**

**Sign in:** `client.cleo@monacle-os.dev` → Workflow tab → **Submit for internal final review** →
Complete.

**Expect:** loan **moves to Internal Review** · status **Under Review** (gate: every non-closing
item received).

## Step 8 — Underwriting: Internal Review

*(Optional — the gate doesn't need it)* **Sign in:** `reviewer.finn@monacle-os.dev` → Workflow tab →
complete **Internal final review**. **Sign out.**

**Sign in:** `underwriter.uma@monacle-os.dev`

**Loan tab › Underwriting**

| Field | Enter |
|---|---|
| LTV | **68 %** |
| LTC | 68 % |
| DSCR | **1.35** |
| Risk rating | **2 · Low** |
| Credit memo summary | Experienced sponsor (11 exits in 36 months), purchase at 68 % LTV with $650k verified liquidity. Exit via DSCR refinance on stabilised rents. Recommend approval. |

*(Optional — test findings)* **Findings › Raise** (internal): *"Confirm insurance binder names
Harbor Point Holdings LLC"*, severity Minor. Then **Clear finding** with note *"Binder received
2026-10-12"*. An open finding blocks the next gate.

**More › Set status › Approved.**

**Expect:** the loan **moves to Investor Review by itself**, status **Investor Approval Requested**
(gate: all items accepted, findings cleared, LTV 68 % ≤ 75 %, DSCR 1.35 ≥ 1.25). If it stays put,
the gate panel lists exactly what is missing.

**Sign out.**

## Step 9 — Client Management asks the investor

**Sign in:** `client.cleo@monacle-os.dev` → Workflow tab → **Request the investor's final
review** → Complete. **Sign out.**

## Step 10 — Investor Review: decision and approval into Closing (two-step)

**Sign in:** `approver.ann@monacle-os.dev` **+ two-step code**

1. Workflow tab → **Investor feedback received** → **Approved**. Status: **Approved**.
2. Click **Move to Approved / Closing** → confirm.

**Expect:** stage **Approved** (Closing), status **Loan Docs in Preparation**; the record shows Ann
as the approver. Amount, rate and term are now **locked**. In the background the closing package is
generated and a DocuSign envelope goes to `you+reyes@gomagentic.com`.

Refusals you might hit: no two-step → 403 · amount over Ann's limit → 403 · Ann underwrote the loan
→ 403.

**Sign out.**

## Step 11 — The guarantor signs (DocuSign sandbox)

Open the inbox for `you+reyes@gomagentic.com` → email **"Please sign: <loan ref> closing
documents"** from DocuSign (demo) → **Review document** → adopt a signature → sign → **Finish**.

**Expect (within a minute):** Alice gets the notification *"All signers have completed the
envelope. The loan is ready for funding."*

## Step 12 — Closing: docs to Funded (two-step)

**Sign in:** `closer.cole@monacle-os.dev` **+ two-step code**

Workflow tab, top to bottom:

| # | Step | Click | Status after |
|---|---|---|---|
| 1 | Create the loan docs (Lightning Docs) | Complete | Loan Docs in Preparation |
| 2 | Approve the loan docs | Complete | |
| 3 | Send the loan docs | Complete | **Loan Docs Sent** |
| 4 | **More › Set status › Docs Signed** | | **Docs Signed** |
| 5 | **More › Set status › Cleared to Close** | | **Cleared to Close** |
| 6 | **More › Set status › Funded** | | **Funded** ✅ |

Funded is refused (`STATUS_REQUIREMENTS_NOT_MET`) until the envelope from Step 11 is completed, and
without two-step.

*(Optional, after funding: Post Funding → Loan Sale → Servicing Onboarding → Archived.)*

## Step 13 — Check the result

**Sign in:** `lo.alice@monacle-os.dev`

- **Pipeline** → the loan sits under **Approved**, status **Funded**.
- Loan record → **Activity** tab: one line per move, from *(none) → Pre-Approval / Credit Review* to
  *Funded*, each with who did it.
- Bell → notifications for each stage move and "ready for funding".

---

## Quick reference — who moves the loan out of each stage

| Stage | Owner | Leaves when | Gate checks |
|---|---|---|---|
| Pre-Approval | Credit (Cody) | "Send the hand-off email" or **Move to Pre-Processing** | status = LOI Signed |
| Pre-Processing | Client Management (Cleo) | "Send the update email to the LO" or **Move to Processing** | needs list issued |
| Processing | Client Management (Cleo) | "Submit for internal final review" or **Submit to Internal Review** | all non-closing items received |
| Internal Review | Underwriting (Uma) | status **Approved** (auto) or Credit's **Submit to Investor Review** | items accepted · internal findings cleared · LTV ≤ 75 % · DSCR ≥ 1.25 |
| Investor Review | Investor Review (Ann) | **Move to Approved / Closing** (two-step, within limit, not LO/underwriter) | items accepted · investor findings cleared · decision Approved / Conditionally approved · LTV · DSCR |
| Approved | Closing (Cole) | status **Funded** (two-step) | DocuSign envelope completed |

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| "Loan not found" for a user | They aren't on the workflow team for any role on this loan (Step 0.3). Admins never see loans. |
| A button or status is missing | You're signed in as the wrong role — `More` only lists the statuses your role owns. |
| Move refused with a list of reasons | The gate panel names each unmet item — usually a needs-list item not received/accepted. |
| Accept on Driver's license refused | It needs the expiry date (`EXPIRY_REQUIRED`). |
| Approve into Closing → 403 | Two-step not done this session, amount over the approver's limit, or the approver underwrote the loan. |
| No DocuSign email | No guarantor/borrower party with an email when the loan entered Closing (Step 3). The envelope job does not retry — start a new loan. |
| Funded refused | Envelope not completed yet (Step 11), or no two-step. |
| Sign-in blocked | Better Auth allows 5 sign-in attempts per minute per IP — wait a minute. |
