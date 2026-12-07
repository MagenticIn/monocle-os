# The workflow builder — a build plan

**What this is.** How we actually build the thing
[`14-dynamic-workflow.html`](14-dynamic-workflow.html) designs: the screens where
an administrator creates a workflow, lays out the tabs, writes the fields, fills
in the permission matrix, and publishes — plus everything that has to be true
underneath before those screens can exist. It names the order, the tables each
step introduces, the invariant each step establishes, and how we know a step is
finished.

**What this is not.** A new design. The design is done — nine areas, 101 tables,
1,435 columns, consolidated from eight independently-designed domains with the
duplicates merged and the overreach dropped. This document does not re-open any
of it. Where it disagrees with `14-dynamic-workflow.html`, that document wins and
this one is wrong.

**No estimates, no prices, no commercial terms**, in keeping with the rest of
this folder. Sequence and dependency are here; duration is not. The order below
is a dependency order — each milestone is buildable because the one before it
landed, not because a calendar says so.

---

## Part 0 · Where this sits, and why it is not next

**The client put this in Phase 2, and said so twice.** D-016, 2026-08-04:

> Dan: *"I see the word workflow, and that's why I didn't think that was part of
> this phase."*
> Jonathan: *"I love this engine… but I think we look at this as more phase two."*

Nothing in this plan changes that. Phase 1 work happens in the tabs; the process
is fixed and built for Spreo. This is the plan for when Phase 2 starts, and the
first two milestones below are worth doing *regardless of whether it ever does* —
which is the single most useful thing in this document.

`database/notes.md`, decision 2, already committed Phase 1 to making this
possible without a rewrite:

> *"**The process is data.** Stages, statuses, transitions, needs rules, the
> document catalogue, email templates, triggers, the role matrix and field
> visibility are all tables. Phase 1 seeds them and shows no screens (D-016
> keeps the workflow engine out); the Phase 2 admin studio is screens over
> these tables."*

So the question this plan answers is not *"can we?"* — the schema was built for
it. It is *"in what order, so that each step is safe on its own."*

```mermaid
flowchart LR
  p1["Phase 1<br/>the process is fixed<br/>and built for Spreo"]
  m0["M0 · the process<br/>becomes data"]
  m1["M1 · the version<br/>spine"]
  m2["M2–M7 · the studio<br/>screens, area by area"]
  m8["M8 · migrating<br/>loans in flight"]

  p1 --> m0 --> m1 --> m2 --> m8

  subgraph worth["Worth doing whether or not the studio is ever built"]
    m0
    m1
  end

  classDef done fill:#e5e7eb,stroke:#374151,color:#111
  classDef next fill:#bfdbfe,stroke:#1d4ed8,color:#111
  classDef later fill:#fff,stroke:#6b7280,stroke-dasharray:4 3,color:#111
  class p1 done
  class m0,m1 next
  class m2,m8 later
```

---

## Part 1 · What we are building

The screen list is not invented here. `admin_surfaces` is a table in the design
precisely so that *"who may publish a workflow version"* is an ordinary
permission grant rather than a hard-coded check on the Admin role, and its `key`
column enumerates them:

> `workflow_builder · stage_editor · field_catalogue · permission_matrix ·
> rule_builder · template_editor · permutation_editor · requirement_catalogue ·
> label_vocabulary · simulator · publish_console · …`

| Screen | `admin_surfaces.key` | Capability | Operates on | What it edits |
|---|---|---|---|---|
| **Workflow builder** | `workflow_builder` | edit | draft | Definitions, versions, and the selector that decides which loan runs which |
| **Stage machine** | `stage_editor` | edit | draft | Stages, statuses, transitions, effects, branches, overlays |
| **Field catalogue** | `field_catalogue` | edit | draft | Every field — type, storage, option set, validation |
| **Tabs & groups** | `form_builder` *(added)* | edit | draft | The tab strip and the groups inside each tab — layout, not content |
| **Permission matrix** | `permission_matrix` | edit | draft | The role × field × stage grid |
| **Rules & gates** | `rule_builder` | edit | draft | The condition language, the four gates, override policies |
| **Permutations** | `permutation_editor` | edit | draft | The dials a loan can be set to, and their value lists |
| **Requirements** | `requirement_catalogue` | edit | draft | Everything Spreo can ask for, and the rules that put each item on a list |
| **Label vocabulary** | `label_vocabulary` | edit | draft | One state, two words — what staff call it and what the client is shown |
| **Templates** | `template_editor` | edit | draft | Documents, merge variables, emails, recipients, triggers |
| **Simulator** | `simulator` | read | draft + published | Dry runs — a made-up loan, a role, and what it would resolve to |
| **Publish console** | `publish_console` | publish · migrate | draft → published | Validate, diff against live, publish, migrate loans in flight |

**One of these is added by this plan.** `form_builder` is not in the design's
list, and `tabs` and `field_groups` need an editor that none of the named
surfaces covers — `field_catalogue` is about fields, not about where they sit.
It is marked here rather than slipped in, on the same principle the design marks
its own assumptions.

**Capability is not seniority.** The design is pointed about this: of the four
capabilities, *"the three that are not 'read' or 'edit' are the ones that should
be granted to one or two people, not to a role called Admin."*

**The screens themselves are code.** The `admin_surfaces` rows exist for exactly
one reason — so `permission_grants` can name them. That is worth restating
because it is the shape of the whole system: configuration is rows, the thing
that *renders* configuration is code, and the boundary between them never moves.

---

## Part 2 · The three properties everything else hangs off

Get these wrong and the studio is a liability rather than an asset. Each one is
established by a specific milestone, and once established it is never revisited.

### 1 · A published version is a sealed unit

**Nothing in one version may reference a row in another.** This is the first of
the seven themes the design review raised, and it accounts for the largest share
of the 93 blocking findings.

The mechanism is already specified: every config table carries
`workflow_version_id`, and the child tables carry composite foreign keys —
`field_groups` has `FOREIGN KEY (tab_id, workflow_version_id) REFERENCES tabs (id,
workflow_version_id)`, which is why `tabs` carries the otherwise-pointless
`UNIQUE (id, workflow_version_id)`. A group cannot point at a tab from a
different version because the database will not store the row.

**We do not enforce this in application code.** A studio that can produce a
cross-version reference has already lost, and it will produce one, because the
copy-a-version-and-edit-it path touches every table at once.

### 2 · The resolver is the hot path

Between a user clicking a loan and the page rendering, the server answers: *for
this field, in this group, at this stage, for this role, under this workflow —
hidden, read, edit or required?* Nine lookups, no code branches.

About eighty authored grants expand to roughly **7 roles × 6 stages × 200 fields**
plus the action and template rows — call it fifteen thousand rows in
`effective_permissions`. That is nothing for PostgreSQL, and it is the whole
point: **the authoring surface stays small enough for a person to fill in, and
the read stays one index scan.**

The expansion is a materialization, so it needs the discipline every
materialization needs — it is rebuilt on publish, it is keyed by version, and a
stale one must be impossible rather than unlikely.

### 3 · Publish is a gate, not a save

`workflow_versions.status` moves `draft → validating → published → retired`, and
the CHECK constraint refuses `published` unless `published_at`, `published_by`
and `last_validation_id` are all present. The validator writes
`version_validations` and `version_validation_findings`, and **publishing is
refused while any error stands.**

The seeded example is the right shape for what the validator catches:

> Run 12 on draft version 3, `result = fail`, `error_count = 2`: *'Closed' was
> added as a status but nothing leads into it*, and *permission grant #118 names
> the role `internal_pre_approval_reviewer`, which this draft deleted.* Run 13,
> forty minutes later: `pass_with_warnings`, one warning — *the Workflow tab has
> no fields* — waived, because it is a task list, not a form.

---

## Part 3 · The build order

Each milestone states what lands, which tables it introduces, the invariant it
establishes, and the test that says it is finished. A milestone is not done when
the screen renders; it is done when the invariant holds.

### M0 · The process becomes data

**No new tables. No screens. No visible change.**

`stages`, `statuses`, `status_transitions`, `requirement_types`, `needs_rules`,
`field_definitions` and `email_templates` are already tables in
[`database/schema.sql`](database/schema.sql). Fill them completely, and make the
Phase 1 application read them instead of its constants.

| | |
|---|---|
| **Establishes** | No fact about the process lives in code |
| **Done when** | The constants file is deleted, the application behaves identically, and renaming a stage in the database changes the screen without a deploy |
| **Risk** | Low, and entirely regression risk — this is why it goes first and alone |

**This is worth doing whether or not anything after it happens.** It is how the
Phase 1 schema was already designed to work, and it is the difference between
"the process is data" being a claim and being a fact.

### M1 · The version spine

| | |
|---|---|
| **Tables** | `workflow_definitions`, `workflow_versions`, `workflow_selectors`, `workflow_selector_terms`, `loan_workflow_bindings`, `config_snapshots` |
| **Schema change** | Every config table from M0 gains `workflow_version_id`; the composite foreign keys go in |
| **Screens** | Workflows, Selector, Publish console — the console read-only at this point: validate and diff, no editing |
| **Establishes** | Property 1. A version is sealed; a loan pins the version it started on |
| **Done when** | Two versions coexist; a loan created before the publish still resolves against v1 while new loans bind to v2; a hand-written cross-version reference is refused by the database, not by a check |

Until this milestone there has been one implicit version. This makes it explicit,
and it is what makes every later change safe. **It is the second thing worth
doing regardless** — it costs nothing until a second version exists, and without
it there is no safe way to change anything later.

### M2 · The stage machine editor

> **Prototyped.** [`studio/`](studio/) builds this milestone against the real
> tables — the canvas, the validator, the draft/publish lifecycle and the diff.
> Both invariants below are enforced by the database and were verified by
> trying to break them. What it leaves out is listed in its README.

| | |
|---|---|
| **Tables** | `workflow_effects`, `workflow_branches`, `workflow_overlay_states` |
| **Screen** | Stage machine — stages as lanes, statuses as nodes, transitions as edges, drawn and edited directly |
| **Establishes** | The first configuration area that is fully editable, validated and publishable |
| **Done when** | Adding an unreachable status makes the validator name it and refuse the publish; On-Hold behaves as an overlay across every stage rather than a status inside one |

**Why this area first.** It is the smallest complete story — the design
describes it as *"Six stages, twenty statuses, every legal move and what has to
be true before it is allowed"* — so it exercises the whole draft → validate →
publish loop against something a person can hold in their head. Every later
screen reuses that loop.

**One thing settled on the way in.** The design states the status count twice
and differently: the stage-machine section says twenty, while the
`config_snapshots` seed records `{ stages: 6, statuses: 23, transitions: 41 }`
for the same published version. Building the seed resolved it — **twenty-three**
is what the document's own stage list enumerates as per-stage rows, because
*In Review* appears in both review stages and is two rows, not one.

The transition count is still open. The record supports **28**; the remaining
thirteen are routes it does not name — rewinds between stages, and the *"back to
Internal Approved with a different capital partner"* path that Q14 is still
asking about.

### M3 · The form builder

| | |
|---|---|
| **Tables** | `tabs`, `field_groups`, `field_definitions` (extended), `option_sets`, `option_values`, `field_validations`, `computed_fields`, `computed_field_inputs`, `custom_field_values`, `column_sets`, `column_set_columns` |
| **Screens** | Tabs & groups, Field catalogue — with the loan screen rendered live beside the editor |
| **Establishes** | A field can be added after go-live without a migration |
| **Done when** | A new field created in the studio lands in `custom_field_values`, renders on the right tab, in the right group, from the right stage — and a field with `storage = 'column'` still reads and writes its typed column unchanged |

**The hinge is `field_definitions.storage`** — `column` (a typed column on a real
table), `overlay` (a value in `custom_field_values`), or `computed` (a formula).
That one column is what lets the catalogue describe both the 139 fields already
in Jonathan's register and every field nobody has thought of yet.

**This milestone drops two things**, and both are deliberate:
`UNIQUE (entity, field)` — described in the design as *the single biggest blocker
in the current schema, because it allows a field exactly one visibility rule for
its whole life* — and the `visible_roles` / `editable_roles` text arrays, which
cannot express a stage. Which leads directly to the next milestone.

### M4 · The permission matrix

| | |
|---|---|
| **Tables** | `roles`, `role_parents`, `permission_resources`, `permission_actions`, `permission_grants`, `user_roles`, `delegations`, `portal_links`, `loan_policy_attributes`, `requirement_policy_attributes`, `effective_permissions`, `permission_grant_revisions`, `permission_decisions`, `permission_policy_tests` |
| **Screens** | Permission matrix, Permission explorer |
| **Establishes** | Property 2. Both axes — role *and* stage — in one table |
| **Done when** | The explorer answers *field × group × stage × role × workflow* with the grant that won and the grant it beat; the ~80 authored grants expand to ~15,000 `effective_permissions` rows; a list query's row scope is compiled into its `WHERE` clause rather than filtered after the fact |

**This is the milestone that closes the gap `13-system-design.md` Part 3 names**:
the matrix has one axis and five of the rules already written down need two. It
is also the screen that *"finally answers the view-access and update-access
columns that are empty against all 139 confirmed fields in Jon's register."*

**It is the milestone with a dependency outside the build** — see Part 5.

`permission_policy_tests` gates the publish with assertions in the client's own
terms — *"a client manager cannot remove a Needs List item"* — so a matrix edit
that breaks a rule the record already settled cannot reach production.

### M5 · One condition language

| | |
|---|---|
| **Tables** | `condition_variables`, `conditions`, `condition_nodes`, `condition_messages`, `condition_variable_refs`, `gate_definitions`, `override_policies`, `rule_sets`, `gate_overrides`, `rule_simulations` |
| **Screens** | Rules & gates, with a dry-run simulator |
| **Establishes** | One condition language, used by field visibility, Needs List rules, permission grants and gates alike |
| **Done when** | The four gates are rows; the Processing gate can be changed without a release; a refusal is explained in the audience's own wording via `condition_messages`; a simulation against a made-up loan shows which clause failed |

The consolidation already happened on paper and should not be undone: four
separately-designed condition tables (`display_conditions`, `condition_clauses`,
`needs_rule_conditions`, `permission_conditions`) were merged into `conditions`,
because *field visibility and Needs List rules point at the same condition
language.* Two mechanisms for one idea is the thing this milestone exists to
prevent.

### M6 · The Needs List designer

| | |
|---|---|
| **Tables** | `permutation_dimensions`, `permutation_values`, `loan_permutations`, `requirement_lists`, `requirement_types` (extended), `needs_rules` (extended), `requirement_list_actions`, `loan_requirements` (extended), `loan_requirement_reasons`, `requirement_generation_runs`, `requirement_generation_diffs`, `requirement_carry_overs` |
| **Screen** | Needs List designer — permutations on the left, the generated list on the right |
| **Establishes** | The one genuinely automatic thing in Phase 1, generalised |
| **Done when** | Every item on a generated list names the rule that put it there; a regeneration writes a diff a person can read; an item removed by Credit with a reason survives the item returning |

The same engine picks **which workflow the loan runs**, from the same
permutations — so this milestone and the selector from M1 are two faces of one
mechanism, and the designer should show both.

### M7 · Documents and communications

| | |
|---|---|
| **Tables** | The 16 document tables and the 13 communications tables |
| **Screens** | Documents & comms |
| **Establishes** | The LOI's 28 merge variables, the four review layers, the six chasing triggers and the Mon/Wed/Fri schedule all become rows |
| **Done when** | A template version referencing a merge variable that does not exist fails validation before publish; the Final Approval email's non-standard sender is a `template_sender_rules` row rather than an exception in code |

### M8 · Migrating loans in flight

| | |
|---|---|
| **Tables** | `version_migrations`, `version_migration_map`, `version_migration_loans`, `version_validations`, `version_validation_findings`, `version_simulations` |
| **Screen** | Publish console, now with migration |
| **Establishes** | A published change can reach loans that are already running |
| **Done when** | A migration moves in-flight loans from v3 to v4, and every loan it *refuses* to move is listed with the reason |

**This is last on purpose.** Until it exists, the answer to *"what happens to
loans already in flight?"* is *"they finish on the version they started on"* —
which is correct, safe, and enough for a long time. Migration is the feature that
lets a change reach them sooner, and it is the one most able to do damage.

---

## Part 4 · The hard parts

The design review raised **300 findings — 93 blocking, 149 important, 58 minor**
— across seven themes. All seven are engineering concerns that belong in the
build plan rather than the design, and they are listed here so they are
scheduled rather than discovered.

| Theme | What it means in practice | Where it lands |
|---|---|---|
| **Version scoping** | A published version must be a sealed unit | M1, structurally — composite foreign keys, not checks |
| **Referential integrity** | Foreign keys pointing at tables no design actually produced | M1, as a one-time audit of all 1,435 columns against the final table set |
| **Payload completeness** | Rules about what a request must *carry*, not who may make it — the 400 class, distinct from the 403 class | Each milestone, alongside its own endpoints |
| **Idempotency and replay** | An effect that fires twice, a webhook that arrives twice, a loop leg counted once | M2 for `workflow_effects`, M7 for sends |
| **Existing reporting** | New columns silently changing what the live reporting views already compute | Every milestone — `database/reporting.sql` is a contract, and [`16-pulse.html`](16-pulse.html) reads it |
| **Query cost** | The resolver on the hot path | M4 — what is indexed, what is materialized |
| **Per-guarantor fan-out** | One socket per guarantor, and rules that apply to Guarantor 1 alone | M3 (`field_definitions.applies_to_ordinal`) and M6 |

**The reporting one deserves emphasis** because it is the easiest to miss. The
Pulse dashboard already in this repo reads `reporting.pulse`, and that view is a
contract. Every milestone that adds a column has to say what it does to the five
views, and "nothing" has to be demonstrated rather than assumed.

---

## Part 5 · What has to be true before M4

**M4 is blocked on something outside the build.** `13-system-design.md` Part 3
and `11-open-questions.md` both record it: Dan owes the roles list and the
view/update matrix, and in particular **the stage axis** — what each role may see
and change *at each stage*, not just in general.

The design is explicit about how to proceed meanwhile: rows the team chose rather
than the client confirmed are marked `is_assumption` with an `assumption_note`,
and they **render as assumptions on screen** until someone confirms them. That is
the right behaviour and it should ship that way — an assumption that looks like a
fact is worse than a gap.

So M4 is buildable before the matrix arrives. What it cannot do is *claim* to be
finished. The screen is done; the content is owed.

**Everything before M4 is unblocked.** M0 through M3 depend on nothing the client
still owes.

---

## Part 6 · What already exists, and what it is worth

| | |
|---|---|
| [`database/schema.sql`](database/schema.sql) | The 59 tables, built so this could be added without a rewrite. M0 and M1 are mostly filling in what is already there |
| [`database/reporting.sql`](database/reporting.sql) | Five views. A contract every milestone has to respect |
| [`14-dynamic-workflow.html`](14-dynamic-workflow.html) | The design this plan builds. 101 tables with every column, constraint and seed example already written |
| [`15-walkthrough.html`](15-walkthrough.html) | One loan start to finish — the behaviour any configuration has to keep producing |
| [`16-pulse.html`](16-pulse.html) + `pulse-server/` | The reporting surface, reading the real views |
| [`dashboard-builder/`](dashboard-builder/) | **A different thing, and worth being clear about it** |

**On `dashboard-builder/`.** It is a reporting builder — it composes queries over
`reporting.pulse` and draws them. It is *not* the configuration engine, and the
101 tables above are not in it. What transfers is the shape rather than the code:

- configuration held as rows and compiled at read time, with the compiled output
  shown rather than described;
- an identifier allow-list drawn from the database catalogue, every literal a
  bind parameter — the same discipline the condition language in M5 needs;
- a draft/publish lifecycle where publishing runs the thing first and refuses if
  it fails;
- the guided-tour engine, which is a plausible way to train administrators on a
  studio this large.

What does not transfer is everything specific to the loan process. It is a
working demonstration of the *pattern*, at a scale small enough to hold, and it
should be read as that and not as a head start on M2.

---

## Part 7 · What we are deliberately not building

Taken from the design's own `DROPPED` list, reproduced so nobody adds them back:

| | |
|---|---|
| `condition_operators` | The operator list is a seeded constant, not something an administrator should invent. A new operator is a code change in the evaluator anyway |
| `template_variants`, `field_variants` | Variant-per-workflow is already expressible by scoping the row to a workflow version. Two mechanisms for one idea |
| `requirement_origin_policies` | Collapsed into columns on `requirement_types`. A separate table for four booleans earns nothing |
| `schedule_sections` | The recurring Needs List email has one body; sectioning it is invention, not record |
| `tenants` | `database/notes.md` decision 7 is explicit — no tenant column; a second lender gets its own database |
| `config_generations` | A cache generation counter is an implementation detail of the resolver, not a schema object |

And one more, which is this plan's own: **no workflow scripting language.**
Effects are rows in `workflow_effects` chosen from a registry. The moment an
administrator can write code in the studio, the validator stops being able to
tell them what is wrong before they publish — and that guarantee is the reason
the studio is safe to hand over at all.

---

## The shape of the whole thing

```mermaid
flowchart TB
  subgraph cfg["Configuration · written by an administrator, before a loan exists"]
    direction LR
    wf["Workflow<br/>stages · statuses<br/>transitions · effects"]
    fm["Forms<br/>tabs · groups<br/>fields · options"]
    ac["Access<br/>roles · grants<br/>row scopes"]
    ru["Rules<br/>conditions · gates<br/>overrides"]
    nd["Needs List<br/>permutations<br/>rules"]
    dc["Documents & comms<br/>layers · templates<br/>triggers"]
  end

  pub{{"Publish console<br/>validate · diff · publish<br/>refuses while any error stands"}}
  snap[("config_snapshots<br/>the sealed version")]

  subgraph rt["Runtime · written by the process, as loans move"]
    direction LR
    bind["loan_workflow_bindings<br/>the version this loan pinned"]
    res["the resolver<br/>nine lookups, no branches"]
    eff[("effective_permissions<br/>~15,000 rows<br/>one index scan")]
  end

  aud[("Audit · append-only<br/>events · gate evaluations<br/>grant revisions · decisions")]

  wf --> pub
  fm --> pub
  ac --> pub
  ru --> pub
  nd --> pub
  dc --> pub
  pub --> snap
  snap --> bind
  bind --> res
  ac -.->|"expanded on publish"| eff
  eff --> res
  res --> aud

  classDef config fill:#bfdbfe,stroke:#1d4ed8,color:#111
  classDef runtime fill:#e5e7eb,stroke:#374151,color:#111
  classDef audit fill:#fff,stroke:#6b7280,stroke-dasharray:4 3,color:#111
  class wf,fm,ac,ru,nd,dc config
  class bind,res,eff,snap runtime
  class aud,pub audit
```

**The line across the middle is the whole idea.** The top half can change without
a deploy. The bottom half keeps its meaning because every row points at the
version of the top half it was written under.

---

## Where to start reading

| | |
|---|---|
| **The design being built** | [`14-dynamic-workflow.html`](14-dynamic-workflow.html) — open the table catalogue and the permission explorer |
| **Why it is Phase 2** | [`10-decisions.md`](10-decisions.md) D-016 |
| **What Phase 1 already committed to** | [`database/notes.md`](database/notes.md) decision 2 |
| **The permission gap M4 closes** | [`13-system-design.md`](13-system-design.md) Part 3 |
| **What is still owed** | [`11-open-questions.md`](11-open-questions.md) |
