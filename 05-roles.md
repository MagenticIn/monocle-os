# Roles

The six from Jonathan's workbook Sheet1 rows 31–36, plus the loan officer, who
appears throughout Dan's process but is not on that list.

| Role | Owns | Dan / Jonathan on it |
|---|---|---|
| **Loan Officer** | Creating the loan; emailing structure to `submissions@` offline | "The only thing somebody outside of credit will do, it'll be the salesperson emailing information" |
| **Credit** | All of Pre-Approval. The permutations, the needs list, the LOI package, the appraisal order | Sheet1 row 31: "For creating the LOI" |
| **Client Management** | Pre-Processing onward. The kick-off, the vendor chase, document review, clearing findings | "Pre-processing is driven by client management" |
| **3rd Party Review** | The external document layer — Setpoint or off-shore | Sheet1 row 33 |
| **Internal Underwrite** | The exception-based review. Raises findings, approves or sends back | The named internal reviewer |
| **Closing** | Lightning Docs fields and post-funding capture | Sheet1 row 35 |
| **Admin** | Everything, plus No Fly overrides | Sheet1 row 36 |

## What each role sees

Jonathan, 2026-08-06: *"what you see under those tabs depends, one, on the phase
it's in, and then two would be your user role."* Phase gating is in `07-data-fields.md`.
This is the role half.

| Surface | Loan Officer | Credit | Client Mgmt | 3rd Party | Internal UW | Closing | Admin |
|---|---|---|---|---|---|---|---|
| Loans list | own loans | all | own loans | queue only | queue only | approved only | all |
| Sponsor · Project · Loan | read | **edit** | read | — | read | read | edit |
| Transaction · appraisal/budget | read | edit | **edit** | — | read | read | edit |
| Transaction · Lightning Docs | — | — | — | — | — | **edit** | edit |
| Transaction · post-funding | — | — | — | — | — | **edit** | edit |
| Internal review findings | — | — | **clear** | — | **raise/decide** | — | both |
| Investor review findings | — | — | clear | — | — | — | **raise/decide** |
| UW Material · add item | — | **yes** | **yes** | — | — | — | yes |
| UW Material · remove item | — | **yes** | **no — email Credit** | — | — | — | yes |
| UW Material · third-party review | — | — | — | **yes** | — | — | yes |
| Communications · send | yes | yes | yes | — | yes | yes | yes |
| No Fly override | — | — | — | — | — | — | **yes** |
| Pulse · Reporting | read | read | read | — | read | read | read |

## Rules that are enforced, not just displayed

- **Only Credit removes a needs-list item.** A client manager asks Credit by
  email — there is deliberately no button. Dan: *"I don't want a button… it's
  distracting."* Enforced at the API: a CM gets `403`.
- **Nothing approves in review while a finding is open.** Enforced at the API:
  `409`.
- **The Processing gate.** Enforced at the API: `409`, naming what is unmet.
- **No Fly gates LOI generation** until an override is recorded.

## How the platform carries these roles

Since migrations 0052–0054 (2026-10-13) **Credit** (`credit`), **Client manager**
(`client_manager`), **CM team lead** (`cm_team_lead`) and **Final reviewer** (`final_reviewer`) are
sign-in roles, alongside Loan officer, Processor, Underwriter, Approver, Closer, Compliance and
Administrator. Before that they existed only as the workflow's teams (Credit, Client Management, CM
Team Lead, Final Reviewers), worked by an approver and a processor — or by nobody.

### Credit

- **Sees** every loan except restricted (insider/employee/VIP) ones: the loans list, the record
  (read-only when not on the loan's team), document metadata and non-sensitive downloads. Borrower
  PII and sensitive documents stay with the deal team, with two-step verification. Cerbos rule:
  `credit_reviewer` in `policies/derived_roles/loan_relationships.yaml`.
- **Works** a loan through the workflow's **Credit** role — whatever the published workflow gives
  that role (the Pre-Approval steps and statuses among them). Holding the sign-in role does not
  seat anyone: an administrator adds them to the Credit team (Administration › Workflow roles &
  stages › People).
- **Opens no loans** (no `loans.create`; the loan officer does) and approves none (no approval
  limit; that stays the Approver's).
- **Never alongside an administration role** — separation of duties, enforced by the database.
- Seeded account: `credit.cody@monacle-os.dev`, who holds the built-in workflow's Credit seat.

### Client manager

- **Sees** only the loans they work — the "own loans" column above: loans where they are the
  assigned Client Management, or still unassigned while they are on the Client Management team.
  Nothing branch-wide, no extra visibility rule.
- **Works** a loan through the workflow's **Client Management** role (Pre-Processing onward: the
  kick-off, vendors, document review, clearing findings).
- **Opens no loans**, approves none, **never alongside an administration role**.
- Seeded account: `client.cleo@monacle-os.dev` (Client Management seat).

### CM team lead and Final reviewer

Both work like the Client manager: they see only the loans they work and act through their
workflow role, open and approve nothing, and are never combined with an administration role.

- **CM team lead** → the workflow's **CM Team Lead**: assigns the CM (Pre-Processing), gives the
  client management manager's internal approval (Processing), can put a loan on hold. Seeded
  account: `cmlead.leah@monacle-os.dev`.
- **Final reviewer** → the workflow's **Final Reviewers**: the internal final review (Internal
  Review), requesting the investor's review, approving the loan documents, putting a loan on hold
  and releasing it. Seeded account: `reviewer.finn@monacle-os.dev`.

## Known gap

Role filtering of *fields* is not yet applied across the tabs — only the
enforcement rules above and Closing-group visibility. See QA finding F4.
