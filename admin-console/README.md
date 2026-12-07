# The admin console — P0 to P9

**Steps P0 to P9 of [`../18-admin-console-plan.md`](../18-admin-console-plan.md).**
All 101 tables of [`../14-dynamic-workflow.html`](../14-dynamic-workflow.html)
are loaded **from the design document itself** — its columns, its constraints
and Spreo's own process — and a small relational kernel enforces them in the
browser, refusing a bad row with the name PostgreSQL would give the constraint.

| | |
|---|---|
| **P0** · the kernel and the catalogue | 101 tables, 803 constraints, the conformance suite |
| **P1** · the version spine | Workflows, Selector, and a publish console that validates and diffs |
| **P2** · the stage machine | The canvas, 5 more validator rules, effects, and the On-Hold overlay |
| **P3** · the form builder | Tabs & groups with the loan screen rendered live beside them, the 169-field catalogue, and one condition language |
| **P4** · the permission matrix | The grid, the explorer, the resolver, and the expansion to 13,050 rows |
| **P5** · one condition language | The four gates as editable trees, refusals in the audience's own words, and a dry run |
| **P6** · the Needs List designer | Dials on the left, rules in the middle, the generated list on the right, and a diff a person can read |
| **P7** · documents and communications | 16 emails, the LOI package, the review layers, and one state in two vocabularies |
| **P8** · the loan runner | One loan, Credit Review to Funded, driven entirely by the configuration |
| **P8.5** · the navigation | Six sections named after the task, an overview that opens on the loan journey, and a Simple / Full detail control |
| **P9** · publish, migrate, tour | Going live, moving the loans already running, and two tours that drive the real screens |

**No server. No database. No network calls.** One React app in one browser tab.

```bash
cd admin-console
bun install
bun run dev            # http://localhost:5175
bun run conformance    # the acceptance suite, in the terminal
```

It opens on **v5, a draft** — a clone of the published version, safe to break —
and on an **overview**: the six stages as a picture, and the handful of things
that need somebody to decide.

---

## What P0 establishes

> **Done when** the Schema browser shows 101 tables, 1,435 columns and a
> coverage line reading *"N of 449 constraints enforced, M declared-only"* with
> M listed; and a scripted attempt to violate one of each constraint class is
> refused with the right name.

Both hold. The numbers are **larger than the plan predicted**, and the reason is
the first thing P0 found.

| | |
|---|---|
| Tables · columns | **101 · 1,556** — the design's own 1,435, plus 121 merged in from `database/schema.sql` for the 21 tables that extend a Phase 1 table |
| Constraints | **803**, of which **766 are enforced** and 37 are declared-only, each listed with the reason |
| Conformance | **78 cases, 78 passing**, and **0 rows leaked** by any refused transaction |
| Seed | Spreo's process — **5,643 rows in ~80ms, refused 0 times**, including six loans in flight |

**Why 803 and not 449.** The design writes 449 constraints as SQL strings. It
also marks **384 columns as foreign keys and names the table each one
references**, and that is referential intent just as much. Enforcing only the
ones somebody happened to write out would have left the composite seal working
and ordinary references not. So the build derives the other 354 and names them
the way PostgreSQL would — `statuses_stage_id_fkey`.

---

## What P1 establishes

> **Done when** v1 published and v2 draft coexist; every control on v1 is
> disabled *and* refused; a hand-written cross-version reference is refused by
> the kernel with the composite FK name; the rail is built from
> `admin_surfaces` and Sam has no Publish button.

All four hold, and the fourth was already true at P0.

**A version is a sealed unit, and the screen and the rows agree about it.** The
label of a published version is greyed with *"v4 is published. Its label is
frozen — clone it to a new draft"*; going round the control and writing directly
gets `workflow_versions_version_content_frozen`, and a status in that version
gets `statuses_draft_only`. The disabling is the courtesy. The refusal is the
guarantee.

**Cloning is the operation everything else rests on**, because it touches every
table at once and is therefore the path that would produce a cross-version
reference if the keys were not composite. Press **Clone to draft** on the
published version and the new draft's diff against its source reads *identical*.
The conformance suite asserts that rather than leaving it to the eye.

**The console validates and diffs; it does not publish**, and the button says so
rather than being hidden. Publishing rebuilds `effective_permissions` and writes
the snapshot, so it lands in P9 once the resolver exists. What P1 does establish
is the gate itself — `workflow_versions` will not accept `published` without a
recorded validation run, and `CHECK (NOT waived OR severity = 'warning')` means
an error cannot be waived however the screen behaves.

**Nine rules, and a list of what is not being checked yet.** The validator is a
registry, and each later step registers its own: the stage machine in P2, the
forms in P3, the matrix in P4. The Rules tab prints both lists, because a
validator that quietly checks less than you think is worse than one that says so.

### Reproduce the design's own waived warning

Open the **publish console**, press **Validate**, find *The Workflow tab has no
fields*, press **Waive…** and type a reason. The verdict becomes
*9 warnings standing, 1 waived* — which is the design's own seeded example:

> Run 13: `pass_with_warnings`, one warning — *the Workflow tab has no fields* —
> waived, because it is a task list, not a form.

Try leaving the reason blank and nothing happens, because
`CHECK (NOT waived OR waiver_reason IS NOT NULL)` means the prompt is not a
formality.

### The selector

**Selector** puts the six permutation dimensions and eleven add-ons on the right
and every selector on the left, green where a term holds. Turn *Loan type* to
DSCR and *Transaction* to C/O and the loan moves from the fallback to **WF-210 ·
DSCR Refinance**, with the specificity that won it. There is always an answer,
because exactly one definition is the fallback — and the validator has a rule
for the case where none is.

One special case disappeared on the way in. The design's own evaluator writes
`broker_yn` and then translates it to `channel === 'Broker'`; as a term it is
just that, with no special case left to remember.

---

## What P2 establishes

> **Done when** the Closed-status refusal reproduces both of the design's
> sentences; On-Hold reads as an overlay across six stages rather than a status
> inside one; an effect with no target is refused as `effect_missing_target`.

All three hold, and all three are conformance cases rather than claims.

**The design illustrates its validator with a failure, and this reproduces it.**
Open the **Stage machine**, press **+ status** under Approved / Closing, rename
it to **Closed** in the inspector, and press **Check the machine**:

> · *Approved / Closing · Closed has nothing leading into it. A loan can never reach it.*
> · *Closed can be entered but never left, and it is not marked terminal. A loan that reaches it would be stuck.*

Both sentences, word for word, and the card is outlined on the canvas. Then fix
it the way the design describes — drag from Funded's right-hand dot onto Closed,
untick Terminal on Funded, tick it on Closed — and the errors clear.

**The twelve rules are ported from `studio/`**, which built this milestone
against real PostgreSQL and got them right once. This is the only place in the
console where existing code transfers rather than the idea transferring, and it
is deliberate. Two are worth reading twice: *repeatable* is a claim about the
graph, so it is checked against the graph rather than against any transition's
flag; and only a move to an **earlier stage** is a rewind, because inside a
stage `ordinal` is the order the statuses are listed in, not the order a loan
passes through them.

**The seeded process comes back with three warnings and no errors**, and they
are left unwaived because they are questions:

> Internal Review · Approved is marked as one a loan may come back round to, but
> no route leads back to it. A loan can only ever arrive here once.

The design marks the review stages' statuses repeatable; its own transition list
provides no way back to *Approved*. Both readings cannot be right, and the
answer decides whether Days in Current Status is correct on a reworked loan.

**On-Hold is a band across every lane, not a card in one.** It is carried
*across* the process — the loan keeps whatever status it had underneath — so it
lives in `workflow_overlay_states` and is drawn over the top of all six stages.
A conformance case asserts it is not also a status.

### Three findings P2 produced

**The seed needed a creation transition that the design's array does not have.**
`status_transitions.from_status_id` is nullable in three of the design's own
CHECK constraints precisely for this, and the record says a loan begins at Credit
Review — so one row was added, cited.

**Two statuses had no way out.** Feedback Requested and Conditionally Approved
are in Investor Review, neither is terminal, and the design's transition array
names no route from either. Without a route the machine will not publish at all,
so two are seeded and marked `ASSUMED` in their own `source_note` — the
inspector renders those in amber rather than grey. It is the same gap as the
missing thirteen transitions, at the scale of two rows.

**`condition_nodes` carries no `workflow_version_id`.** The plan says every
config table does; this one does not. A node belongs to its condition and the
condition belongs to the version, so a clone that copies only the versioned
tables leaves the new draft's conditions pointing at the published version's
nodes — a cross-version reference the composite foreign keys cannot catch,
because the child has no version column to be composite with. See below.

---

## What P3 establishes

> **Done when** a field created in the catalogue renders in the live pane on the
> right tab, in the right group, from the right stage; the three `storage`
> values are indistinguishable on the rendered screen and visibly different in
> the Schema browser; `applies_to_ordinal` makes one rule apply to Guarantor 1
> alone.

All three hold, as conformance cases.

**A field without a migration.** Add one in the **Field catalogue** with storage
`overlay`, put it in the Guarantors group, and it renders on the loan screen
beside fields that are real typed columns — with nothing on screen to tell them
apart. `field_definitions.storage` is the hinge the plan says it is: 159 of the
seeded fields are `column`, 9 are `computed`, and one is `overlay`. That ratio
is the honest shape of it — overlay is not for the fields in Jonathan's
register, it is for the ones nobody has thought of yet.

**D-027, which is the part that is easy to get wrong.** Phase gating is applied
**per group, not per field**, because "a half-populated group reads as broken".
Raise the Guarantors group's *Appears from* to Internal Review and the whole
group leaves the Pre-Approval screen, saying so in D-027's own terms. And the
one exception it needs is a row rather than a branch: set the stage to
Pre-Approval and act as **Closing**, and Loan Documents appears anyway —
`gate = 'or'` lets the group's condition stand in for the stage. Act as Credit
and it does not. Without that, the phase gate would lock Closing out of the one
tab it exists to use.

**Everything hidden is still drawn**, greyed, with the sentence that hid it.
"Why is this field not on my screen?" is the question the whole layer exists to
answer, and an answer that says *hidden* without saying why is not an answer.

**The `switch` is gone.** The design's own demo evaluates conditions with a
switch over literal strings — fine for a document, useless behind a rule
builder, because a new condition falls straight through to `default`. P3 walks
the stored tree instead: `conditions` → `condition_nodes` →
`condition_variables`, in the same table the four gates already live in. That is
the design's point about one condition language, and it is M5's evaluator built
early where it is cheap to get wrong. One rule governs it: **anything it cannot
decide is shown, and reported.** A field wrongly shown is a question somebody
asks; a field wrongly hidden is a field nobody knows is missing.

### Four findings P3 produced

**`field_definitions` carries exactly one enforced constraint** — UNIQUE
(workflow_version_id, key). Neither `data_type` nor `storage` is constrained on
the row at all, so nothing in the schema stops the hinge of the whole design
being the word "banana". A conformance case sets it to exactly that, watches it
store, and then watches the validator catch it.

**The shorthand and the vocabulary are different lists.** `FIELDS_RAW` types
fields as email, phone, longtext, contact, user_ref; `data_type` offers
thirteen, and none of those five is among them. The mapping does not drop what
it loses — email and phone become `text` with a `regex` **validation**, which is
what the design says should happen to `required_for text[]`: *"becomes
field_validations rows, so the rule can be conditional and can carry the wording
of its own refusal."*

**Nine fields are called a choice without saying what the choices are** —
Property State, Recourse Type, Lien Position, Dutch / Non-Dutch Interest. They
get an **extensible** option set with no values, which is precisely what
`option_sets.extensible` is for, marked as an assumption. The validator reports
each one as a warning rather than passing over it.

**Two `_dt` suffixes that do not exist.** Writing the computed fields' inputs
against the register turned up `loi_issued_dt` and `loi_signed_dt`, which are
actually `loi_issue_dt` and `loi_signed_date`. The `computed_field_input_missing`
rule found all four in one run — which is the rule earning its place on its
first outing.

---

## What P4 establishes

> **Done when** the explorer answers field × group × stage × role × workflow
> with the grant that won *and* the grant it beat; the expander's row count and
> timing are on screen; assumptions render as assumptions;
> `permission_policy_tests` refuses a publish that breaks *"a client manager
> cannot remove a Needs List item"*.

All four hold.

**Property 2 — both axes in one table.** The matrix is 194 resource rows by
**13 roles × 6 stages**. A cell cycles hidden → read → edit → required, and
which grant it writes depends on the stage filter: *every stage* writes an
unscoped grant, one stage writes a grant scoped to that stage alone. That second
one is the axis `13-system-design.md` Part 3 names as missing, and it is the
whole reason this screen exists.

**The expansion is on screen, not asserted.** Press **Expand**: 200 authored
grants become **13,050 rows in ~60ms**, keyed by version, every row naming the
grant that decided it. The plan predicted "roughly 7 roles × 6 stages × 200
fields — call it fifteen thousand rows"; the seed's 13 roles × 6 stages × 169
fields lands at 13,182 combinations, of which the ones that resolve to the
default are not stored.

**Nothing writes to `effective_permissions`.** It is a MATERIALIZED VIEW in the
design, "refreshed inside the transaction that publishes a workflow version and
at no other time". PostgreSQL refuses an INSERT and allows a REFRESH, and so
does the kernel: the conformance case that tries to insert still gets
`effective_permissions_is_a_view`, and `db.refresh()` is the only way rows
arrive.

**The explorer answers the question the layer exists for.** Pick a field, a
stage and a role and get the chain — every grant that could have applied, most
specific first, each saying why it did or did not:

> **hidden** — Deny by default. Every role starts with nothing, and that floor
> is a row rather than an absence.
>
> · no · edit on field_group · Loan Documents · depth 2 — *Written for Admin.*
> · no · read on tab · Closing · depth 1 — *Written for Closing.*
> · **won** · hidden on workflow · Spreo Standard · depth 0

Beside it, the role's **row scope** as the fragment it compiles to —
`WHERE l.cm_id = :me` — because the design is pointed that a row scope belongs
in the list query's `WHERE` clause rather than being filtered after the fact.

**The policy tests are a gate.** Four assertions in the client's own terms, all
passing. Grant a Client Manager the remove action and
`cm_cannot_remove_item` fails as an **error**, so the publish is refused — D-013
is a rule the record already settled, and a matrix edit cannot quietly undo it.

### Three findings P4 produced

**Sealing has to mean *any* grant, not *a matching* grant.** The design says a
sealed resource is one where "any grant here silences everything above". Read as
*a grant that applies to you*, a role with no grant of its own still inherits
`edit` on the Buy Rate from whoever was granted the Loan tab — which is the
exact thing sealing exists to prevent. The sealed-resource rule found four such
inheritances on the FICO fields before the reading was corrected.

**The record marks fields restricted without saying who may edit them.** Buy
Rate, SSN, the identity document and the credit-risk block are sealed, and a
sealed resource needs a grant of its own or none at all. Credit and Admin is the
team's reading; both rows carry `is_assumption` and say so.

**A matrix edit cannot be undone, and that is the design working.** Every edit
writes a `permission_grant_revisions` row, and that row holds a foreign key to
the grant `ON DELETE RESTRICT` — *"grants are deactivated, never removed, so the
history never dangles"*. So ⌘Z stops at a recorded decision and says why, rather
than stepping over it and reversing something from before. Cycle the cell back
instead; that writes a second revision, which is the point of having the table.

---

## What P5 establishes

> **Done when** the four gates are rows; the Processing gate can be changed
> without a release; a refusal is explained in the audience's own wording via
> `condition_messages`; a simulation against a made-up loan shows which clause
> failed.

All four hold.

**The four gates are trees, not strings.** The design writes the Processing gate
as `appraisal.status >= 'Paid'` and three more like it. A string is a summary; a
clause needs a variable, an operator and a typed value before anything can
evaluate it. So they are written out as `condition_nodes` — and the moment they
are, the gate can be changed by deleting a clause rather than by shipping code.
A conformance case does exactly that and watches the refusal change.

**A ladder compares by position.** `appraisal.status >= 'Paid'` only means
anything if the statuses have an order, and *Received* sorts before *Paid*
alphabetically and after it on the ladder. `condition_variables.allowed_values`
holds the order; getting it wrong would refuse a loan whose appraisal is done,
so a case asserts both directions.

**The same refusal, in two vocabularies.** Staff see:

> The loan cannot move to Processing yet.
> · The appraisal is not paid
> · No escrow contact has been provided — purchase only
> · Not every guarantor authorization is signed and received
> · Track record has not reached Initial

The borrower sees:

> We are still gathering a few things before underwriting starts.
> · The appraisal invoice is still outstanding
> · We are still waiting on a signed authorization form

Two clauses are missing from the second list, and that is deliberate: **a clause
with no wording for an audience says nothing to them rather than falling back to
the staff sentence.** Falling back is how internal language leaks. The screen
says how many stayed silent, and the validator reports it as
`clause_without_client_wording`.

**A dry run writes nothing.** The simulator runs every gate and resolves every
field for all thirteen roles against a made-up loan, records the run in
`rule_simulations`, and touches nothing else — a conformance case counts every
other table before and after to prove it.

### The finding P5 produced

**`condition_variables` cannot be both global and version-specific, and it is
both.** It has no `workflow_version_id` and carries `UNIQUE (key)`, so the
variable list is shared. It also carries `field_definition_id`, and
`field_definitions` is versioned. The moment a version is cloned, every
condition in the new draft reads variables pointing at the *original* version's
fields — which the validator reported as seven errors on the draft the first
time it ran.

The resolution here is to match a variable to a field **by key**, which is what
a real implementation would have to do. The design needs either
`workflow_version_id` on `condition_variables` or a key-based reference instead
of an id; it cannot have both as they stand. It is on the Audit screen.

---

## What P6 establishes

> **Done when** every item on a generated list names the rule that put it there;
> a regeneration writes a diff a person can read; an item removed by Credit with
> a reason survives the item returning.

All three hold.

**Turn a dial and the list changes.** Transaction from Purchase to C/O: 20 items
become 19, and 20 rules firing become 21. Every item says why it is there, with
the dial as a link rather than a sentence — *"Because this is a Purchase
(**Transaction** is Purchase)"*.

**A rebuild is a diff, and it never silently loses work.** Build the list, mark
one item not needed with a reason, mark another as uploaded, change a dial and
rebuild:

> **2 added · 17 kept · 1 retired · 1 retained**
>
> · *retained manual* — Authorization form · Guarantor 1 — **Still not needed —
>   Already on file from loan 2024-031.** The rule asks for it again; the
>   decision stands until somebody puts it back.
> · *added* — PSA — Added — Transaction Type is Purchase
> · *retired* — Latest mortgage statement — Retired — no rule asks for it any
>   more, and nobody had touched it.

`items_retained` is the count the design says "must never be silently zero", and
there are four ways to earn it: submitted, touched, added by hand, or removed by
Credit with a reason.

**The engine has no hard-delete path at all.**
`requirement_list_actions.soft_only` is `CHECK (soft_only = true)` — a
conformance case sets it false and watches the row refuse. A removed item goes
to the drawer.

**The selector sits on the same screen**, because the dials that build the list
are the dials that pick the workflow. The design is explicit that they are two
faces of one mechanism, and putting them on two screens would hide it.

### Two findings P6 produced

**`needs_rules` has no column naming its condition.** Its own `condition` column
says *"the evaluator reads `needs_rule_conditions` and never this column"* — and
`needs_rule_conditions` is one of the four tables the consolidation merged into
`conditions`. So the evaluator is pointed at a table that no longer exists, and
the one column left is the one it is told not to read. The condition id goes in
that column because there is nowhere else. It is the third instance of the same
class — after `option_values → display_conditions` and `condition_variables` —
and all three are on the Audit screen.

**The catalogue was a diff pretending to be a schema.** The design lists only
what each extension table *adds*, and `needs_rules.requirement_type_id` — the
whole link between a rule and the item it asks for — is a Phase 1 column, so it
was not in the catalogue at all and the kernel refused the seed for naming a
column that exists. P6 merges `database/schema.sql` in: **121 inherited columns
across 21 tables**, which also took four more constraints from declared-only to
enforced and removed the last three synthetic primary keys.

---

## What P7 establishes

> **Done when** a template version referencing a merge variable that does not
> exist fails validation before publish; the Final Approval email's
> non-standard sender is a `template_sender_rules` row rather than an exception
> in code.

Both hold, and so do the rest of the area's claims.

**A token that names nothing is a publish-time error.**
`template_merge_refs` stores each token *"exactly as written, including a typo —
that is the point"*. Write `{{sponsor_middle_name}}` into a body and validation
refuses the publish rather than letting it render as a blank in somebody's
inbox. On screen a token is blue where the catalogue has it and red where it
does not.

**Three things that would otherwise be `if` statements are rows.**

| | |
|---|---|
| The **sender** of the two approval emails | `template_sender_rules` — *on behalf of role · Management*. Change it to Credit and nothing in code reads the template key |
| The **single bcc** in the whole system | On the budget order, and on nothing else. `CHECK (kind <> 'bcc' OR allows_bcc)` means the database refuses a bcc on any template not marked for one |
| The **Mon/Wed/Fri** cadence | `schedule_definitions`, 08:00, starting when the Kick-off goes out and stopping at Funded |

**Nothing here is an SLA.** `suppress_when_empty` is on: nothing outstanding, no
email, *and no record anywhere that anything was late* — because there is no
late. All six chasing triggers carry `is_assumption`, because Dan said he would
send the definitive list and Q-019 is still open.

**One state, two vocabularies.** Staff read *Received — pending internal
review*; the borrower reads *Under Review*, because Dan rejected "Received"
outright. And the states an audience is **not** shown matter as much:
`CHECK (visible = true OR fallback_state_key IS NOT NULL)` means an internal
rejection has to say what the borrower sees instead — *Under Review* — rather
than telling them their document was rejected by a review they do not know
exists.

**The review layers are a state machine**, so *"the second internal review the
reconciliation proposes"* is the fourth row, marked optional and hatched as a
proposal. A proposal that looks like a fact is worse than a gap.

### Two findings P7 produced

**An email token has no catalogue of its own.**
`merge_variables.template_version_id` points at `document_template_versions`, so
the only merge-variable catalogue in the schema belongs to a *document*. Every
email footer carries `{{loan_number}}` — Dan's own requirement — and the LOI's
28 do not include it. A twenty-ninth is seeded and says so; without it sixteen
templates name a token nothing resolves to.

**The LOI prints three things nothing on the loan holds.** 26 of the 28 merge
variables resolve to a field in Jonathan's register. **Origination fee, LTV and
LTC do not.** They are seeded as `manual` resolvers — typed at generation rather
than read — and the question is whether they are calculations nobody has written
down or three fields the register is missing. LTV and LTC read like computed
fields.

---

## What P8 establishes

> **Done when** one loan goes Credit Review → Funded entirely through
> configured transitions; the Processing gate refuses the move and names the
> unmet clause; switching role from Credit to Client Management changes the
> visible fields, the offered actions and the Needs List with no reload; a
> Client Management user pressing Remove on a Needs List item is refused with
> D-013's own reasoning.

All four hold. **This is the step that makes it a dashboard rather than eleven
editors** — nothing on the loan screen is written in code. The tabs come from
`tabs` and `field_groups`, the moves from `status_transitions`, the refusals
from `gate_definitions` and `condition_messages`, the list from `needs_rules`,
and what each role may see and do from `permission_grants`.

**Credit Review to Funded in 22 moves**, six stage legs, every one of them a
transition the process defines — `loan_status_history` carries the trigger that
refuses a `(from, to)` pair that is not in `status_transitions`, so there is no
other way through.

**The Processing gate refuses with 409 and names what is unmet:**

> The loan cannot move to Processing yet.
> · No escrow contact has been provided — purchase only
> · Not every guarantor authorization is signed and received
> · Track record has not reached Initial

And the refusal is *recorded*, not only shown: `loan_gate_evaluations` carries
the outcome, the unmet list and a snapshot of every attribute it read, so the
refusal can still be explained a year later. `CHECK (outcome <> 'passed' OR
unmet = '[]')` means a passed gate cannot claim something was unmet.

**The third clause counts items off the Needs List**, not off a field — so the
only way to satisfy it is for the guarantors to actually sign. P6 and P5 meet on
that one clause.

**Switching role changes everything at once**, with no reload:

| Acting as | Fields on screen | Read-only | Remove button |
|---|---|---|---|
| Credit | 10 of 10 | 0 | 27 |
| Loan Officer | 9 of 10 | 14 | none |
| Client Management | 9 of 10 | 14 | none |
| Guarantor (portal) | 9 of 10 | 9 | none |

The tenth field is Guarantor N Middle FICO, and it says why it is not there:
*"sealed, and nothing here is granted to guarantor_portal. Nothing above it was
consulted — that is what sealing a sensitive resource is for."*

**D-013, in the record's own words.** A Client Manager sees **no Remove button
at all** — not a disabled one — because Dan asked for the button to go: *"I
don't want a button… it's distracting."* And it does not leave them stuck:
*"Instead: Ask Credit by email."* Both the absence and the alternative are rows
in `requirement_list_actions`.

**On-Hold blocks every move across every stage** and the loan keeps whatever
status it had underneath — which is what an overlay is.

**Two toggles are deliberately visible.** Open findings and No Fly matches read
`findings` and `no_fly_matches`, which are among the 59 Phase 1 tables and not
among the 101. Inventing them would have been the easy thing; showing them as
what they are is the honest one.

### The finding P8 produced

**An exception list transcribed from prose drifts.** The design says
`loan_stage_instances` is *"insert-only apart from the four exit columns"*, so
the four were written down — and one of them was written as
`exit_transition_id` when the column is `exited_via_transition_id`. Closing a
stage was refused, and a loan could not leave Pre-Approval. The exceptions are
now a **pattern resolved against the table's real columns** (`/^exit/`,
`/^waive/`), which cannot drift because the columns are the catalogue. It is the
same lesson as the clone order in P2, in a different table.

---

## What P8.5 establishes

> **Done when** a person who has never seen the schema can find the screen that
> changes what an email says, and knows before clicking whether it will affect a
> loan already in flight.

The console was finished and **unusable**. Nineteen flat destinations named
after areas of the design — *Stage machine*, *Permutations*, *Label vocabulary*,
*Coverage* — table names on screen, no starting point, and nowhere a sentence
saying what changing a screen would do to a loan. Every name was exact. None of
them was a question anybody arrives with.

| | |
|---|---|
| **Six sections, not one list** | *Start here · The process · What people see · What we ask for · Releasing a change · Under the hood*. Named after the task, in the order somebody would do it |
| **Thirteen screens become eight** | Two views of one thing are one entry with a switch at the top: the matrix ⇄ the explainer, tabs & groups ⇄ the field list, templates ⇄ wording, versions ⇄ which loan runs which |
| **The five engineering screens** | Schema, coverage, audit, history, self-check — folded under *Under the hood*, collapsed by default, expanded automatically at Full detail |
| **An overview** | The stages as a picture, each a link into the machine. **What needs a decision**: errors, questions *grouped by kind* rather than listed thirty-six times, 149 unconfirmed rows named by what they are ("92 of the 400 rules about who sees what"), and what is waiting to go live. Then six common tasks that deep-link |
| **Every screen says what it changes** | "When you publish this draft: a grant written here takes effect on every loan running this version." On a sealed version the same line reads *On a published version*. That sentence existed nowhere before |
| **Simple / Full detail** | One control, kept across sessions. Simple says what a screen does. Full adds the design's own names — the table a row lives in, the constraint that refused a write. `#/matrix` and the other old addresses still resolve |

The whole information architecture is **data**, in
[`src/lib/nav.ts`](src/lib/nav.ts): each screen carries its plain label, its
one-line purpose, the sentence about what it changes, and the design's own name
for it. `src/lib/screen.tsx` renders that header for every screen, so no surface
writes its own title any more.

### The finding P8.5 produced

**The prose was the problem, not the layout.** Twenty-odd paragraphs explained a
screen by naming its constraint — true, and not what anybody came for. They are
marked `.tech` and hidden at Simple detail rather than deleted, so the
explanation survives one click away.

One of them mattered more than the rest. On the permission matrix, the only
statement that **an edit there cannot be undone** was inside a paragraph about
`permission_grant_revisions` and `ON DELETE RESTRICT`. Hiding the paragraph
would have hidden a warning. It was split: the warning stays visible in plain
words, the mechanism moved behind the toggle. *A rule for hiding detail has to
be applied by reading each thing it would hide.*

The same pass found the capability filter was only half wired — the rail left
out the publish console for Sam, but the overview still offered a **Check and
publish** button and three links into it. Both now read the same
`admin_surfaces` rows through one hook, which is the only way the two answers
can agree.

---

## What P9 establishes

> **Done when** a migration moves in-flight loans onto a newer version and
> **lists every loan it refuses with the reason**; and two tours — *configure a
> new document requirement end to end* and *find out why a field is hidden* —
> drive the real screens through a command bus rather than a slideshow.

### Publishing

Everything before this edits a draft nobody is running. Publishing is **one
transaction** that does four things the design states individually:

| | |
|---|---|
| **Validates again** | Against the content as it stands, not the run recorded earlier. A pass against an older hash is a pass for a different draft |
| **Writes the snapshot** | "Built inside the publish transaction from the rows, never lazily afterwards" — 443 kB over 45 tables |
| **Moves the lifecycle** | Status, `published_at`, `published_by` and `last_validation_id` in one update, because `CHECK (status <> 'published' OR …)` refuses any order that is briefly illegal |
| **Retires the one it supersedes** | With the reason. Retirement "never affects a loan already bound to it" — and the conformance suite counts the loans before and after to prove it |

Then `effective_permissions` is rebuilt — **26,100 answers across every version
a loan is still running**, in about 130ms. Not only the new version: a loan on
the version just retired reads its permissions from the same view.

### Moving loans that are already running

The console is safe because publishing never moves a loan. This is the screen
for the times you want it to, and it is built so that wanting it is not enough.

**Six loans** are seeded standing in five different stages — a migration's whole
question is which of them can come and which cannot, and with every loan in the
same status there is nothing to tell apart.

| | |
|---|---|
| **The preview** | *"What would happen to the loans in flight if I published this draft?"* — computed and **stored nowhere**, because `migration_target_published` refuses a draft target and rightly: a migration is a record of loans moving, and nothing moves onto a draft |
| **The plan** | **243 map rows**, one per object in the old version, matched by key across the seven kinds that are versioned. A `block` with no note is refused — *"a report nobody can act on"* |
| **The dry run** | Every loan gets a row: mappable, blocked, pinned or out of scope. A blocked loan carries `blocked_by` — the map rows that stopped it — so the report reads **"Sits at Items Requested — no status with this key in the new version"** rather than "blocked" |
| **Opting in** | `opt_in` is a CHECK that is a hard true. Pressing **Move them** with nobody opted in moves nothing and says why: *"No loan moves version because somebody flipped a global switch"* |
| **Applying** | The open leg closes with `exit_reason = 'migrated'`, which "exists so a version change does not look like process movement in the cycle-time report". A new leg opens under the new version, the old binding is **superseded rather than overwritten**, and the history row names no transition |
| **Putting one back** | Two more bindings, both kept. `CHECK (rolled_back_at IS NULL OR applied_at IS NOT NULL)` refuses rolling back something that never moved |

**The demonstration.** Remove *Items Requested* from Investor Review in the
draft — nothing else points at it, which is the only reason the kernel allows
it — publish, and migrate. **Five loans come across. The sixth is refused by
name**, and stays exactly where it was on the version it started on.

### The two tours

Not a recording and not a slideshow. A step either clicks a real control or
calls **the same handler that control calls**, through a bus each screen
registers on mount. Every row a tour writes is a row anybody could have written,
refused by the same constraints, and in the history afterwards.

| | |
|---|---|
| **Ask the borrower for something new** | Nine steps: set a dial, write the requirement type, write the condition and its node, write the rule, watch it fire, and rebuild a list that already exists |
| **Find out why a field is hidden** | Nine steps: the grid, the explainer, three dropdowns set at once, the verdict, the chain, the floor — and the same answer on a real loan |

The veil takes no pointer events: a tour here is a guide, not a modal, which is
why the control says **pause** rather than cancel. Going back moves the guide,
not the console — a step that published a version is not un-published by
re-reading the step before it, and the control says so.

### Two findings P9 produced

**Two constraints on `loan_status_history` cannot both hold.** The design says,
in the same list:

> `CHECK (cause <> 'migrated' OR status_transition_id IS NULL)`
> "The existing trigger that refuses a (from, to) pair absent from
> `status_transitions` is kept, and now scopes its lookup by
> `workflow_version_id`"

A migration's pair spans **two versions** — a v4 status to a v5 status — and no
`status_transitions` row can ever hold it, because a transition belongs to one
version. So the trigger as kept refuses every row the CHECK was written for, and
**no loan can be migrated at all**. The column's own note says what was meant:
`status_transition_id` is *"empty for a migration or a system correction, which
is how those are told apart from process movement"*. The trigger now excepts
those two causes, named after them rather than after the migration that found
it.

**The migration map enumerates three kinds of object that cannot differ between
versions.** `version_migration_map.object_kind` names `requirement_type`, `role`
and `permutation_value` — and none of those three tables carries
`workflow_version_id`. A migration can never need to map one. Either the
enumeration is aspirational, or three tables are missing a version column, and
the second reading is the alarming one: **a change to the Needs List catalogue
takes effect on every loan immediately, with no version and no publish.** Seven
kinds are mapped — the seven that are versioned. Both are on the Audit screen.

---

## What to try

### 1 · The seal, in about twenty seconds

Open **Conformance** and press **Run the suite**, then open the case called
*A group in the v2 draft pointing at a tab in published v1*.

```
✗ Refused · field_groups_tab_id_workflow_version_id_fkey
  A group can never point at a tab from another workflow version. There is no
  tabs with id = '…' and workflow_version_id = '…'.

  ALTER TABLE field_groups
    ADD FOREIGN KEY (tab_id, workflow_version_id) REFERENCES tabs (id, workflow_version_id);
```

That is Property 1 of the build plan — *a published version is a sealed unit* —
and it is closed structurally rather than by care, here as in `studio/`.

### 2 · The cases that must be **allowed**

Three of the 25 are there because over-enforcement reads as rigour and is a bug:

- **Swap two stages' ordinals in one transaction.** `UNIQUE (workflow_version_id,
  ordinal)` is momentarily broken in the middle and must not refuse — the design
  marks it `DEFERRABLE INITIALLY DEFERRED` for exactly this.
- **Waive a warning with a reason.** `version_validation_findings` is append-only
  *except for the waiver columns*, and applying plain append-only there would
  refuse the one update the process needs.
- **The same stage key in another version.** Scoped, so it is fine.

Beside them, the same tables refuse the near-miss: leaving two stages on one
ordinal at commit, rewriting a finding's code instead of waiving it, waiving an
**error** rather than fixing it.

### 3 · The honest number

Open **Coverage**. 41 constraints are not enforced and each says why. They fall
into four groups and none of them is hand-waved:

| | |
|---|---|
| **26 design notes** | `DROPPED: UNIQUE (entity, field)`, retention policies, publish procedures. Not constraints |
| **3 relations** | `effective_permissions` is a materialized view; two more are views. They hold no rows, and writing one is refused |
| **3 triggers in prose** | Cross-table rules the design states in English. Shown as declared triggers, not as notes |
| **Constraints over columns this table does not list** | 21 tables extend a Phase 1 table and the design lists only the columns it **adds**, so a constraint over an inherited column cannot be evaluated |

And three CHECKs are **abbreviated with an ellipsis in the design document
itself**. That is a gap in the design, not a limit of the parser, and the Audit
screen says so rather than counting it as a parser failure.

### 4 · What reading the design closely turned up

Open **Audit**. Every item is a fact about the document, not an opinion about it.

- **`option_values.condition_id → display_conditions`.** `display_conditions` is
  one of the four condition tables the design says it *merged into* `conditions`.
  The key is a leftover from before the consolidation.
- **`requirement_lists.workflow_id → workflows`.** There is no `workflows` table;
  it is `workflow_definitions` everywhere else.
- **Nullability is not declared anywhere** in the design's column list, so no
  `NOT NULL` is enforced except on the columns a primary key names.
- **Three numbers the record states twice and differently** — transitions,
  permutation dimensions, statuses. The seed records the disagreement and seeds
  the one written as rows. A POC that quietly picks a number has thrown away the
  finding.

### 5 · The loan that could not come

Open **Loans already running**. The preview at the top says the draft and the
live version are identical, so every loan would come across unchanged.

Now go to **How a loan moves**, find *Items Requested* in Investor Review, and
delete it. (Try any other status first — most are refused, because something
still points at them. That refusal is the point.) Publish, come back, and press
**Plan it** then **Work out what would happen**:

```
6 loans in scope · 5 can move · 1 cannot
24-1136 · Oakfield portfolio   blocked
  Sits at Items Requested — Items Requested: no status with this key in the
  new version — a loan standing on it has nowhere to be
```

Press **Move them** before opting anybody in and nothing happens, with the
reason. Opt the five in, move them, and the sixth stays exactly where it was.

### 6 · Acting as Sam

Switch **Acting as** to *Sam · Admin*. **Check and publish disappears from the
navigation** — not greyed, absent — and so does the publish button on the
overview, and the three links into it. The rail is built from the
`admin_surfaces` rows, which exist for exactly one reason: so that *"who may
publish a workflow version"* is an ordinary permission grant rather than a
hard-coded check on a role called Admin.

---

## What this cannot do, said plainly

**The kernel guards the application, not the storage.** In PostgreSQL a
constraint holds against a buggy application *and* against a direct `UPDATE`.
Here it holds against the application only — nothing stops a determined person
opening devtools and editing IndexedDB by hand. A POC's job is to show the shape
and produce the right refusals, not to be tamper-proof.

Two more, both on the Coverage screen:

- **`DEFERRABLE INITIALLY DEFERRED` is imitated**, by checking those constraints
  at commit rather than per statement. With one browser and no concurrency the
  difference does not show, which is why it is worth saying it is an imitation.
- **The CHECK evaluator is a subset**, not a SQL engine. It covers every shape
  that occurs in the design's 255 CHECKs — `IN`, `BETWEEN`, regex, null
  co-requirements, `num_nonnulls`, `array_length`, `<@`, `= ANY`, the
  `(a) = (b)` boolean-equality form, and three-valued logic throughout. Anything
  outside it is loaded as declared-only.

---

## How it is built

```
scripts/extract.ts     reads ../14-dynamic-workflow.html → catalogue.gen.ts + design.gen.ts
src/db/                the kernel
  parse.ts             449 SQL constraint strings → typed constraints
  predicates.ts        the CHECK subset, in SQL's three-valued logic
  triggers.ts          the registry — a trigger is code chosen by name, never a script
  kernel.ts            one object, one writer: tx, journal, undo, indexes, persistence
src/seed/build.ts      Spreo's process as rows, through the same constraints
src/engine/
  clone.ts             what belongs to a version, and how a version is copied
  hash.ts              a version's content hash — reference-independent, so a clone hashes the same
  selector.ts          which definition a loan runs, and the term that decided it
  validator.ts         the rule registry, and what each step has not registered yet
  machine.ts           the twelve stage-machine rules, ported from studio/
  conditions.ts        the condition tree walker — one language, and it never hides silently
  form.ts              what the loan screen shows, and why
  forms-rules.ts       the form builder's rules, including two the design has no CHECK for
  resolver.ts          field × group × stage × role × workflow, with the chain
  expander.ts          ~200 grants → 13,050 rows, rebuilt on demand and timed
  rbac-rules.ts        orphan grants, sealed resources, and the policy tests
  gates.ts             a gate, what is unmet, and the words for each audience
  simulate.ts          a dry run over a made-up loan — it writes nothing
  rules-rules.ts       the condition language's own rules
  needs.ts             generating a list, and the diff a rebuild writes
  needs-rules.ts       the Needs List's own rules
  comms-rules.ts       merge tokens, senders, recipients, and nothing being late
  loan.ts              a loan: create, move, gate, list, and who may see what
  diff.ts              one version against another, matched on natural keys
  conformance.ts       the 78 cases, each from the same store
src/lib/layout.ts      lanes, cards and four kinds of edge — also ported from studio/
src/seed/forms.ts      option sets, computed fields, validations, and the field conditions
src/seed/rules.ts      the four gates written out as clauses, with their wording
src/seed/needs.ts      33 requirement types and 35 rules, each naming its one item
src/seed/comms.ts      16 emails, the LOI package, four review layers, six triggers
src/surfaces/          Workflows · Selector · Stage machine · Tabs & groups · Field catalogue
                       Permission matrix · Permission explorer · Rules & gates
                       Needs List designer · Documents & comms · Label vocabulary
                       A loan · Publish console
                       Overview · Schema browser · Coverage · Audit · Event log · Conformance
```

**The journal is the undo stack**, which is why every screen action is exactly
one commit. ⌘Z reverses the last one, and the button names what it will reverse.
An undo goes through `tx` like any other write, so an undo that would break a
constraint is refused rather than forced.

**Two versions of a thing that hashes the same.** `contentHash` resolves every
reference to the referenced row's own key before hashing, so a clone — in which
every uuid is different — produces the identical hash. Without that, "has this
draft actually changed?" would be unanswerable.

**What belongs to a version is decided over rows, not tables.** This took three
attempts and every one of them was instructive:

1. The clone order was a hand-written list, in three places. P2 added
   `workflow_effects` to one of them and the conformance suite caught the other
   two. It is now a topological sort over the design's own foreign keys, in one
   place, and cannot drift from the catalogue.
2. The set was "versioned config tables", which silently omits `condition_nodes`.
   Widening it to "anything pointing into the set" dragged in `roles` and the
   whole access layer — a role points at a condition for derived roles. The test
   is now whether a table has a scope of its own: a `workflow_id` means it
   belongs to a definition and is shared on purpose.
3. Ordering by table cannot work at all, because `conditions.root_node_id` points
   at a node and `condition_nodes.condition_id` points back. Membership is a
   fixpoint over rows, and the copy makes two passes — the second relinks the
   references the first had to leave null.

**Every conformance case starts from the same store.** They did not, and it cost
two false failures: the deferred-unique case swaps two stages' ordinals and
commits, so every case after it ran against a process whose first stage was
Pre-Processing. Case order was deciding outcomes invisibly, which is the one
thing a suite must not do.

**The seed's fingerprint is computed, not typed.** A saved store is dropped when
this build's seed would produce something different. That was a constant somebody
had to remember to bump, which lasted about an hour: it cost half a day chasing a
bug that had already been fixed, in a store restored from before the fix. It is
now a hash of the fresh seed's row counts and content, taken before anything is
restored over it, so a person's own edits do not move it.

**Nothing in `src/db/catalogue.gen.ts` or `src/seed/design.gen.ts` is
hand-written.** The catalogue is parsed from the design's own `constraints`
arrays; the seed constants are transplanted verbatim, arrow functions and all,
because a Needs List rule is a predicate and cannot survive a round trip through
JSON. If extraction fails the build fails — it never falls back to a stale copy.

**One object writes.** Every screen goes through `db.tx()`, which is copy-on-write:
a refused transaction is discarded whole, and the conformance suite asserts per
case that it left exactly zero rows behind.

### The seed is a test

Spreo's process goes in through the same constraints as everything else — 6
stages, 23 statuses, **27 transitions** (24 from the design's array, one that
creates a loan, two marked ASSUMED), the four One Send effects, the On-Hold
overlay, 11 tabs, 14 groups, 169 fields, 13 roles, **200 grants (46 of them marked
as assumptions)**, 25 actions, 4 policy tests, 6 permutation dimensions, 11 add-ons, **4 gates written out as 21 clauses with
36 messages across two audiences**, 2 override policies, 4 rule sets, and **33 requirement types with 35
rules** — the design's sixteen headings, one rule per item, because Phase 1's
`needs_rules.requirement_type_id` is NOT NULL — and, from P7, **16 email
templates with 35 recipient rules**, the LOI package with 29 merge variables and
4 sections, **4 review layers with 18 outcomes**, 6 chasing triggers and one
Mon/Wed/Fri schedule — and, from P3, **12 option sets
over 43 values** plus nine left open, **9 computed fields** with the sentence
each uses to explain itself, and **6 conditions** shared between six groups and
fourteen fields.

It is refused **0 times**, and that is the claim: *if Spreo's own process could
not be stored in the design's own tables, the design would be wrong, and this is
where we would find out.* Building it has surfaced six real mistakes so far — a
transition key that collided because status keys are stage-scoped, three columns
the seed invented that the design does not have, a status-name lookup that
silently resolved *In Review* to the wrong review stage and left three statuses
with no way out, and four computed-field inputs naming fields that do not
exist.

---

## What P0 deliberately does not do

| | |
|---|---|
| **No publishing** | The console validates and diffs. Publishing rebuilds `effective_permissions` and writes the snapshot, so it lands in P9 — the button says so rather than being hidden |
| **Thirty-six validator rules** | Every step's rules are now registered, and the Rules tab's "not checked yet" list is empty |
| **No publishing or migration** | The console validates and diffs; publishing rebuilds `effective_permissions` and writes the snapshot, and migrating moves loans already in flight. Both are P9 |
| **No authentication** | *Acting as* is a dropdown. A login screen would demonstrate nothing the resolver does not |

---

## Deploying

A static-assets Worker — **no server code at all**, which is the point: the
kernel, the seed and every constraint run in the browser.

```bash
bun run deploy
```

That builds (which typechecks, so a broken build cannot ship) and uploads
`dist/` to Cloudflare. [`wrangler.jsonc`](wrangler.jsonc) holds the whole
configuration: an assets directory and `single-page-application` handling, so a
bare path serves `index.html` rather than 404ing. The console routes on the hash
(`#/access`), so that fallback is belt and braces rather than load-bearing.

**A `workers.dev` deployment is public.** Anybody with the link can open it,
read Spreo's process and change the draft. The store is per-browser — IndexedDB,
never a server — so nothing one visitor does reaches another, but the
configuration itself is readable by anybody who has the URL. To gate it, put
[Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/policies/access/)
in front of the Worker, or add a custom domain and apply a policy there.
`wrangler delete` takes the link down.

---

## Commands

| | |
|---|---|
| `bun run dev` | Extract, then serve on :5175 |
| `bun run extract` | Regenerate the catalogue and the seed from the design document |
| `bun run conformance` | The 78 cases, in the terminal. Exits non-zero on a failure |
| `bun run check` | Extract, then `tsc --noEmit` |
| `bun run build` | Production bundle into `dist/` |
| `bun run deploy` | Build, then `wrangler deploy` |
| `bun run deploy:dry` | The same, without uploading — checks the config |

The store lives in **IndexedDB for this origin only**. It never leaves the
browser. **Reset to seed** is on the Overview screen. A store saved by an
earlier build is not restored — the seed has grown tables since, and showing it
half-empty would be worse than replacing it, so the Overview says what happened.
