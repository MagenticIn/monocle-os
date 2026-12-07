# The admin console — a frontend-only POC plan

**What this is.** The plan for a single React application, **no server and no
database**, that is the complete System Administrator dashboard
[`14-dynamic-workflow.html`](14-dynamic-workflow.html) designs: create a
workflow, draw its stage machine, lay out the tabs and write the fields, fill in
the permission matrix, write the rules and the four gates, set the permutations
and the Needs List that falls out of them, author the documents and emails,
publish a version — and then **run a loan through the published configuration
from Credit Review to Funded** and watch the configuration decide every screen,
every list and every refusal.

**What this is not.** A new design. The design is done — nine areas, **101
tables, 1,435 columns, 449 declared constraints**. This plan does not re-open
any of it. Where it disagrees with `14-dynamic-workflow.html`, that document
wins and this one is wrong.

**No estimates, no prices, no commercial terms**, in keeping with the rest of
this folder. Sequence and dependency are here; duration is not.

---

## Part 0 · Where this sits, and what is already here

Three things in this repo look adjacent and are not the same thing. Being clear
about it is the first job of this plan.

| | What it is | Stack | What it covers |
|---|---|---|---|
| [`studio/`](studio/) | The **stage machine editor** — M2 of [`17-workflow-builder-plan.md`](17-workflow-builder-plan.md) | React + **Bun/Hono + real PostgreSQL** | One area of nine. Proves its two invariants *in the database* |
| [`dashboard-builder/`](dashboard-builder/) | A **reporting** builder over `reporting.pulse` | React + Bun/Hono + PostgreSQL | None of the 101 tables. Demonstrates the *pattern*: rows compiled at read time |
| [`16-pulse.html`](16-pulse.html) + [`pulse-server/`](pulse-server/) | The pipeline dashboard | Static HTML + Node | The reporting contract the studio must not break |
| **`admin-console/`** — this plan | **All nine areas, all eleven surfaces, plus a loan runner** | **React + Vite + TypeScript. Nothing else** | The whole configuration layer, end to end, in a browser tab |

**Why build it frontend-only when `studio/` already has a server.** Three
reasons, and the third is the real one.

1. **Reach.** It opens from a file or a static URL. A reviewer with no
   `DATABASE_URL`, no Bun and no Neon account sees the whole thing.
2. **Breadth over depth.** `studio/` went deep on one area against real tables.
   Nine areas against real tables is a different size of undertaking. Nine areas
   in a browser is reachable, and breadth is what is missing.
3. **It forces the configuration to be self-contained.** With no server there is
   nowhere to hide a hard-coded fact. If a screen renders, it rendered from
   rows. That is the claim the whole design rests on, and this is the cheapest
   place to test it honestly.

**This POC does not replace `studio/` and does not supersede M2.** M2 is done
better, against real tables. This is the map; that is the survey.

---

## Part 1 · The one hard decision, and what it costs

`17-workflow-builder-plan.md` Part 2 names three properties everything hangs
off. **Two of the three are database guarantees**, and this POC has no database.
That has to be faced in Part 1, not buried.

> **Property 1 — a published version is a sealed unit.** Enforced by composite
> foreign keys: `FOREIGN KEY (tab_id, workflow_version_id) REFERENCES tabs (id,
> workflow_version_id)`. A group cannot point at a tab in another version
> because the row will not store.
>
> **Property 3 — publish is a gate, not a save.** Enforced by
> `CHECK (status <> 'published' OR (published_at IS NOT NULL AND published_by IS
> NOT NULL AND last_validation_id IS NOT NULL))`, plus the trigger `studio/`
> demonstrates, which refuses any write to a version that is not a draft.

### The answer: ship the constraints, generated from the design itself

The POC carries **a small relational kernel in the browser** — perhaps six
hundred lines — and the constraint set is **not hand-written**. It is generated
from `14-dynamic-workflow.html`, which already holds, per table, a machine-
readable `constraints` array of real SQL:

```
workflow_definitions → [ "PRIMARY KEY (id)",
                         "UNIQUE (key)",
                         "CHECK (key ~ '^[a-z0-9_]+$')" ]
```

**449 of those strings exist across the 101 tables** — 255 checks, 83 uniques,
37 primary keys, 31 foreign keys, and 43 notes, views and triggers stated in
English. The columns carry the other half: **97 marked `pk`, and 384 marked
`fk` with the table each one references**.

**That second half is referential intent just as much**, so the build derives a
foreign key for every fk-marked column no written constraint already covers —
354 more — and names each the way PostgreSQL would: `statuses_stage_id_fkey`.
Enforcing only the ones somebody happened to write out would leave the composite
seal working and ordinary references not. **The catalogue is therefore 803
constraints, of which 762 are enforced**; the 41 that are not are listed with
the reason on the Coverage screen.

So `studio/`'s two demonstrations still work here, and say the same thing:

```
✗ Refused · statuses · constraint "statuses_draft_only" (trigger)
  This version is published, not a draft. Published configuration is sealed —
  clone it to a new draft to make changes.

✗ Refused · status_transitions · constraint
  "status_transitions_to_status_id_workflow_version_id_fkey"
  FOREIGN KEY (to_status_id, workflow_version_id)
    REFERENCES statuses (id, workflow_version_id)
  That status belongs to version 1. This draft is version 2.
```

### What is genuinely lost, said plainly

- **Nothing stops a determined person editing IndexedDB by hand.** In
  PostgreSQL the guarantee holds against a buggy application *and* against a
  direct `UPDATE`. Here it holds against the application only. A POC's job is to
  show the shape and produce the right refusals, not to be tamper-proof — and
  the README says so in those words, rather than in a footnote.
- **246 CHECK constraints are SQL predicates, and the kernel is not a SQL
  engine.** It implements the shapes that actually occur — `IN` lists, regex,
  comparisons, `x <> y`, null co-requirements, and the
  `a <> 'v' OR (b IS NOT NULL AND c IS NOT NULL)` implication form. Anything
  outside the subset is loaded as **declared but unenforced** and the Schema
  browser marks it as such in orange.
  **P0 is not done until a coverage report states the exact numbers** — *N of
  449 enforced, M declared-only, here is the list of M.* An unenforced
  constraint that looks enforced is worse than a gap.
- **No concurrency, so nothing tests `DEFERRABLE INITIALLY DEFERRED`,** which
  `stages UNIQUE (workflow_version_id, ordinal)` needs for reordering. The
  kernel defers unique checks to commit time to imitate it, and the Schema
  browser flags it as imitation.

### Property 2 survives intact

**The resolver is the hot path.** That one is pure computation — nine lookups,
no code branches — and a browser runs it as faithfully as a server does. The
~80 authored grants expanding to ~15,000 `effective_permissions` rows is a
`Map` build measured in milliseconds, and the POC shows the number and the
timing on screen, because the claim in the design is a performance claim and it
should be visible rather than asserted.

---

## Part 2 · Architecture

```
admin-console/
  scripts/extract-catalogue.ts   ← reads ../14-dynamic-workflow.html, writes src/db/catalogue.gen.ts
  src/
    db/        the kernel — catalogue, constraints, transactions, journal, persistence
    seed/      Spreo's process as rows, also extracted from the design document
    engine/    resolver · conditions · validator · expander · selector · needs · gates
    surfaces/  one folder per admin_surfaces.key — the eleven screens
    runtime/   the loan runner
    shell/     rail, header, inspector, validation drawer, refusal toasts
    lib/       layout maths, diffing, formatting, hash
```

### 2.1 · The kernel (`src/db/`)

One object, one writer, no exceptions. Every screen goes through it.

```ts
const db = createDb(catalogue, seed)

db.rows('statuses', { workflow_version_id: v })        // indexed read
db.tx(t => {                                            // all-or-nothing
  const s = t.insert('statuses', { ... })               // → Row | Refusal
  t.update('stages', stageId, { ordinal: 3 })
  t.delete('status_transitions', id)
})                                                      // → Ok | Refusal[]
db.journal                                              // every commit, for undo and the event log
```

| Concern | How |
|---|---|
| **Storage** | Plain objects in `Map<TableName, Map<id, Row>>`. 101 maps |
| **Indexes** | Declared per table on the FK columns the screens filter by — `workflow_version_id` on all 72 config tables, plus `loan_id` on the runtime ones |
| **Constraints** | From `catalogue.gen.ts`. Checked per statement; uniques and deferred ones re-checked at commit |
| **Triggers** | A registry, not a language. `draft_only_write`, `exactly_one_default`, `retire_previous_on_publish`, `append_only` on the 12 audit tables |
| **Transactions** | Copy-on-write overlay; commit swaps it in, refusal discards it. Nothing half-applied ever reaches a screen |
| **Persistence** | IndexedDB, written on commit, debounced. Hydrate on boot; **Reset to seed** always available |
| **Portability** | Export the whole store as one `.json`; import replaces it. That is how a configuration gets reviewed by someone else, and it is the only "sharing" feature |
| **Undo** | The journal is the undo stack. Ctrl-Z reverses one commit, which is why every screen action must be exactly one commit |

**`append_only` on the audit tables matters more than it looks.** `events`,
`permission_decisions`, `loan_gate_evaluations`, `version_validation_findings`
and the other eight are the POC's proof that it is not faking: every refusal it
shows has a row behind it, and the Event log screen is that row.

### 2.2 · The engine (`src/engine/`)

Seven modules. Each is pure, each is separately testable, and none of them
touches React.

| Module | Reads | Answers |
|---|---|---|
| `resolver.ts` | `permission_grants`, `tabs`, `field_groups`, `field_definitions`, `conditions` | *field × group × stage × role × workflow → hidden \| read \| edit \| required*, **with the chain** |
| `conditions.ts` | `conditions`, `condition_nodes`, `condition_variables`, `condition_messages` | A tree walk → `{ value, why, undecided }` |
| `expander.ts` | `permission_grants` | `effective_permissions` — the ~15,000-row materialisation, rebuilt on publish |
| `validator.ts` | everything in the draft | `version_validations` + `version_validation_findings` |
| `selector.ts` | `workflow_selectors`, `workflow_selector_terms`, `loan_permutations` | Which definition this loan runs, and the term that decided it |
| `needs.ts` | `needs_rules`, `requirement_types`, `loan_permutations` | The generated list, each item naming its rule |
| `gates.ts` | `gate_definitions`, `override_policies` | Met / unmet, and **what is unmet, in the audience's words** |

**The resolver is a transcription, not an invention.** `14-dynamic-workflow.html`
already contains it as running JavaScript, and it stays step for step:

1. **Phase gate, per group not per field** — D-027: *"a half-populated group
   reads as broken"*. `gate = 'or'` lets a group's condition stand in for the
   stage.
2. The group's own display condition, then the field's.
3. Every grant that could apply — role or `*`, stage-matching or unscoped,
   targeting the field, its group, its tab or `all`.
4. **Specificity wins**: field 300 · group 200 · tab 100 · all 0, `+10`
   stage-scoped, `+1` role-specific.
5. **On a tie the more restrictive effect wins**, along
   `hidden < read < edit < required`.
6. Undecidable condition → **shown, and reported**. A condition never silently
   hides a field.

**One thing gets upgraded rather than transcribed.** The design's demo evaluates
conditions with a `switch` over literal strings — fine for a document, useless
for a rule builder, because an administrator writing a new condition would fall
straight through to `default`. `conditions.ts` is the real tree walker over
`condition_nodes`, and **this is the thing M5 actually needs**, built here first
where it is cheap to get wrong.

### 2.3 · Shell and state

- **React 19 + TypeScript + Vite.** No Redux, no React Query — there is no
  network. `db` lives in a context; a version counter bumped on commit drives
  re-render; screens read through `useRows(table, filter)`.
- **Router:** hash routes, `#/rbac/matrix`, so a deep link survives a static
  file open with no server.
- **Layout:** left rail of nine areas → surfaces; header carrying **workflow
  definition · version chip (`v1 published` / `v2 draft`) · Acting as (role,
  stage, scenario)**; a context inspector on the right; a validation drawer
  along the bottom that is present on every screen, not just the console.
- **Draft state is visible at all times.** A published version renders every
  control disabled, with the constraint name in the tooltip. `studio/` learned
  that being told afterwards is a poor experience; being told afterwards *and*
  having the row refused is the correct pair.
- **No CSS framework.** One stylesheet, CSS variables, light and dark, matching
  the existing repo artifacts so all five read as one system.
- **`admin_surfaces` is honoured, not decorated.** The rail is built from the
  `admin_surfaces` rows, and a surface the current user has no grant for is not
  rendered. Capability is `read · edit · publish · migrate`, and the design is
  pointed about it: the three that are not read or edit *"should be granted to
  one or two people, not to a role called Admin."* The POC ships a **Priya
  (Admin, all four)** and a **Sam (Admin, read + edit only)** so that
  **Publish** being absent for Sam is something a reviewer can see.

---

## Part 3 · The screens

Fourteen. Eleven are `admin_surfaces` rows, one (`form_builder`) is the
addition `17-workflow-builder-plan.md` already marked, and two are the POC's
own — the Schema browser and the Event log — because with no `psql` there is
otherwise no way to look behind a screen.

Each screen states the tables it writes, the controls, **the refusal it must be
able to produce**, and done-when. A screen is not done when it renders. It is
done when its refusal fires.

### 3.1 · Workflows — `workflow_builder`

| | |
|---|---|
| **Writes** | `workflow_definitions`, `workflow_versions`, `workflow_selectors`, `workflow_selector_terms` |
| **Controls** | Definition list with `is_default`; version timeline (draft / validating / published / retired) with **Clone to draft**; selector builder — axis, operator, values — with a live *"this scenario would run…"* panel |
| **Refusal** | Two definitions marked `is_default` → `workflow_definitions_one_default` (trigger). A version set to `published` by hand without `published_at` → the CHECK, verbatim |
| **Done when** | Five definitions coexist; changing one permutation dial in the header moves the selector's answer between them and names the term that decided it |

Seeded from the design's own five, codes and all: **WF-100 Spreo Standard**
(the fallback, matching any loan no other definition claims), **WF-220
Ground-Up Construction**, **WF-210 DSCR Refinance**, **WF-240 Churchill
Portfolio Refi** and **WF-230 Broker Purchase — Bridge**. Each carries its own
version, so the Workflows screen shows five definitions at v1, v2, v3 and v4
simultaneously — which is the situation the version spine exists for.

### 3.2 · Stage machine — `stage_editor`

| | |
|---|---|
| **Writes** | `stages`, `statuses`, `status_transitions`, `workflow_effects`, `workflow_branches`, `workflow_overlay_states` |
| **Controls** | Stages as lanes, statuses as cards, transitions as edges drawn by dragging from a card's right-hand dot. Inspector for terminal / repeatable / entry, effects on a transition, the On-Hold overlay as a band across every lane |
| **Refusal** | The design's own worked example: add a status **Closed**, publish, get *"Closed has nothing leading into it. A loan can never reach it."* and *"Closed can be entered but never left, and it is not marked terminal."* |
| **Done when** | That refusal appears with both sentences; On-Hold reads as an overlay across six stages rather than a status inside one; an effect with no target is refused as `effect_missing_target` |
| **Built** | [`admin-console/`](admin-console/). The canvas and the twelve rules ported from `studio/`; the seeded process returns **3 repeatability warnings and no errors**, unwaived. **33 conformance cases, 33 passing** |

**This area is the one already prototyped.** [`studio/`](studio/) has it against
real tables, and its canvas maths (`web/src/lib/layout.ts`) and validator
findings port directly. This is the **only** place in the POC where existing code
transfers rather than the idea transferring.

### 3.3 · Tabs & groups — `form_builder` *(the addition)*

| | |
|---|---|
| **Writes** | `tabs`, `field_groups`, `column_sets`, `column_set_columns` |
| **Controls** | The tab strip reordered by dragging; groups inside a tab with `render` (`grid` / `repeater` / `list`), `stage_from`, and an optional condition with `gate = and \| or`; **the loan screen rendered live beside the editor** |
| **Refusal** | `field_groups` pointing at a tab in another version → the composite foreign key, with its DDL |
| **Done when** | Eleven tabs; dragging a group from UW Material to Closing moves where it renders in the live pane without a reload; a group's `stage_from` raised to Internal Review makes the whole group disappear from the Pre-Approval preview — **the group, not the field, which is D-027** |

### 3.4 · Field catalogue — `field_catalogue`

| | |
|---|---|
| **Writes** | `field_definitions`, `option_sets`, `option_values`, `field_validations`, `computed_fields`, `computed_field_inputs` |
| **Controls** | A 169-row table — filter, group by tab, bulk edit. Inspector: type, **`storage`**, option set, validations, `applies_to_ordinal`, provenance (`source_note`, `is_assumption`) |
| **Refusal** | A computed field whose input names a deleted field → `computed_field_inputs` FK; a `select` field with no option set → its CHECK |
| **Done when** | A field created here appears on the right tab in the right group from the right stage in the live pane; a `storage = 'column'` field and a `storage = 'overlay'` field are indistinguishable on the rendered screen and visibly different in the Schema browser |

**`field_definitions.storage` is the hinge** — `column` · `overlay` · `computed`
— and it is what lets one catalogue describe both the 139 fields in Jonathan's
register and every field nobody has thought of yet. The POC must make the three
look identical to a user and different to an administrator.

### 3.5 · Permission matrix — `permission_matrix`

| | |
|---|---|
| **Writes** | `roles`, `role_parents`, `permission_resources`, `permission_actions`, `permission_grants`, `permission_policy_tests`, and `permission_grant_revisions` as a side effect |
| **Controls** | The grid: rows = tabs → groups → fields, columns = **role × stage**, cells cycling `hidden → read → edit → required`. Paint by drag. Row scope per role shown as the compiled `WHERE` fragment |
| **Refusal** | A grant naming a role this draft deleted → `orphan_grant` at validation, which is the design's own second seeded finding. A `permission_policy_test` failing — *"a client manager cannot remove a Needs List item"* — refuses the publish |
| **Done when** | ~80 authored grants; the expander reports its row count and milliseconds on screen; **every assumed grant renders as an assumption**, hatched, with its `assumption_note` on hover |

**This screen is blocked on Dan and ships anyway.** `11-open-questions.md` and
`13-system-design.md` Part 3 both record it: the roles list and the
**stage axis** of the view/update matrix are owed. The design's instruction is
followed exactly — rows the team chose carry `is_assumption` and
`assumption_note` and **render as assumptions on screen**. The screen is done;
the content is owed; and nobody reading it can mistake one for the other.

### 3.6 · Permission explorer — `permission_matrix` (read)

| | |
|---|---|
| **Controls** | Pick field, group, stage, role, workflow. Get the answer, **the grant that won, the grant it beat, and why** |
| **Done when** | It reproduces the design's own explorer for all 169 fields × 13 roles × 6 stages, and the "no grant reaches this field" case says *deny by default* rather than showing an empty panel |

### 3.7 · Rules & gates — `rule_builder`

| | |
|---|---|
| **Writes** | `condition_variables`, `conditions`, `condition_nodes`, `condition_messages`, `condition_variable_refs`, `gate_definitions`, `override_policies`, `rule_sets`, and `rule_simulations` on each dry run |
| **Controls** | A condition tree editor — `and` / `or` / `not` / leaf, variable from `condition_variables`, operator from the **seeded** list, value typed to the variable. A dry-run panel against the header scenario showing which clause failed |
| **Refusal** | A condition referencing a deleted field via `condition_variable_refs`; an operator not in the seeded list is simply not offered |
| **Done when** | The four gates are rows — `processing_gate` (four clauses), `no_open_findings`, `no_fly_clear`, `investor_approved`; the Processing gate is edited and the loan runner's behaviour changes with no code change; a refusal is worded from `condition_messages` in the audience's own language |

**The operator list is deliberately not editable.** It is in the design's
`DROPPED` list — *"a new operator is a code change in the evaluator anyway"* —
and the POC must not quietly add it back.

### 3.8 · Permutations — `permutation_editor`

| | |
|---|---|
| **Writes** | `permutation_dimensions`, `permutation_values` |
| **Controls** | Six dimensions — five with value lists, plus **Guarantors**, which is a count and so has none — eleven add-ons as booleans, ordering, and the `affects_selector` / `affects_needs` flags |
| **Done when** | Adding a value to Property type makes it selectable in the header scenario, re-runs the selector and regenerates the Needs List, all in one commit |

### 3.9 · Needs List designer — `requirement_catalogue`

| | |
|---|---|
| **Writes** | `requirement_lists`, `requirement_types`, `needs_rules`, `requirement_list_actions` |
| **Controls** | Permutations on the left, rules in the middle, **the generated list on the right, updating as you type**. Each item names the rule that produced it |
| **Refusal** | A rule whose condition names a permutation dimension that was deleted |
| **Done when** | 16 rules over 6 dimensions and 11 add-ons produce 35 requirement types; every generated item names its rule; toggling *Repeat Borrower* removes items and the diff panel says which and why; an item removed by Credit **with a reason survives the item being regenerated** |

That last clause is the one that is easy to get wrong and is the whole point of
`loan_requirement_reasons` and `requirement_carry_overs`.

### 3.10 · Label vocabulary — `label_vocabulary`

| | |
|---|---|
| **Writes** | `document_state_labels`, `review_layer_outcomes` |
| **Controls** | One row per state, two columns: what staff call it, what the client is shown |
| **Done when** | The runtime shows *Outstanding* in the portal pane and *Received — pending internal review* in the staff pane, from one row |

### 3.11 · Documents & communications — `template_editor`

| | |
|---|---|
| **Writes** | The 16 document tables and the 13 communications tables |
| **Controls** | Review layers as a small state machine; templates with versions and sections; the merge-variable palette; recipient selectors resolved from the scenario's own parties; trigger and schedule rows; sender rules |
| **Refusal** | A template referencing a merge variable that does not exist **fails validation before publish** — the design's stated requirement for M7 |
| **Done when** | The LOI's 28 merge variables resolve against the runtime loan; the Final Approval email's non-standard sender is a `template_sender_rules` row and not an exception; the Mon/Wed/Fri chase is a `schedule_definitions` row and **nothing anywhere is an SLA or a due date** |

### 3.12 · Simulator — `simulator`

| | |
|---|---|
| **Writes** | `version_simulations`, `rule_simulations` |
| **Controls** | Build a hypothetical loan from the dials, pick a role and a stage, and get: which workflow, which tabs, which groups, every field's effect, which actions are offered, the Needs List, and every gate's state — **against the draft and the published version side by side** |
| **Done when** | A change in a draft shows as a behaviour difference here before it is published, in the same view |

### 3.13 · Publish console — `publish_console`

| | |
|---|---|
| **Writes** | `version_validations`, `version_validation_findings`, `config_snapshots`, `version_migrations`, `version_migration_map`, `version_migration_loans` |
| **Controls** | **Validate** → findings list, each a sentence and a link to the row. **Diff against live** → added / changed / removed per table. **Publish** → refused while any error stands; a warning waivable **only with a reason**. **Migrate** → move in-flight loans, listing every loan it refuses and why |
| **Refusal** | Errors cannot be waived, full stop. `CHECK (NOT waived OR waiver_reason IS NOT NULL)` makes the prompt not a formality |
| **Done when** | Publishing **re-runs the validator itself** rather than trusting the run on the version; v1 retires in the same commit; the snapshot's content hash is shown; a loan created under v1 still resolves against v1 afterwards |

### 3.14 · Schema browser and Event log — the POC's own two

| | |
|---|---|
| **Schema browser** | All 101 tables by area, every column, every constraint — **green enforced, orange declared-only**, with the coverage count at the top. The row count in the live store beside each table. This is where *"the process is data"* stops being a claim |
| **Event log** | The journal: every commit, the table, the rows, the constraint that refused one. Filterable to the 12 audit tables, which is what production would actually keep |

---

## Part 4 · Build order

Nine steps. Each one is buildable because the one before it landed. Each states
what it demonstrates from `17-workflow-builder-plan.md`, so the POC and the
production plan stay in step rather than drifting.

### P0 · The kernel and the catalogue

| | |
|---|---|
| **Lands** | `scripts/extract-catalogue.ts`, `src/db/`, the Schema browser, the Event log |
| **No screens that edit anything.** | Read-only, and that is the point |
| **Establishes** | The 101 tables and 449 constraints are loaded from the design document, not typed in — so the POC cannot drift from it |
| **Done when** | The Schema browser shows 101 tables, 1,435 columns, and a coverage line reading *"N of 449 constraints enforced, M declared-only"* with M listed; a scripted attempt to violate one of each constraint class is refused with the right name |
| **Built** | [`admin-console/`](admin-console/). **803 constraints, 762 enforced, 41 listed. 25 conformance cases, 25 passing, 0 rows leaked by a refusal.** Spreo's process seeds in ~20ms and is refused 0 times. See its README |

**Nothing after this is safe without it.** A POC that fakes its constraints is a
mockup, and a mockup cannot answer the only question worth asking about this
design — *does it hold together?*

### P1 · The shell, the version spine, the read-only console

| | |
|---|---|
| **Tables** | `workflow_definitions`, `workflow_versions`, `workflow_selectors`, `workflow_selector_terms`, `admin_surfaces`, `config_snapshots` |
| **Screens** | Shell, Workflows, Selector, Publish console — **validate and diff only** |
| **Demonstrates** | **M1.** Property 1, in the browser's terms |
| **Done when** | v1 published and v2 draft coexist; every control on v1 is disabled *and* refused; a hand-written cross-version reference is refused by the kernel with the composite FK name; the rail is built from `admin_surfaces` and Sam has no Publish button |

### P2 · The stage machine

| | |
|---|---|
| **Demonstrates** | **M2** — and ports `studio/`'s canvas and validator |
| **Done when** | The Closed-status refusal reproduces both of the design's sentences; On-Hold is an overlay; the seed publishes with its real warnings about repeatability, unwaived, because **they are questions and not noise** |

### P3 · The form builder

| | |
|---|---|
| **Screens** | Tabs & groups, Field catalogue, and **the live loan screen beside them** |
| **Demonstrates** | **M3** — a field added without a migration |
| **Done when** | A field created in the catalogue renders in the live pane on the right tab, in the right group, from the right stage; the three `storage` values are indistinguishable to a user; `applies_to_ordinal` makes one rule apply to Guarantor 1 alone |
| **Found** | `field_definitions` carries exactly one enforced constraint — UNIQUE (version, key). Neither `data_type` nor `storage` is constrained on the row, so the hinge of the whole design is unguarded and the validator has to do it |

### P4 · The permission matrix and the explorer

| | |
|---|---|
| **Demonstrates** | **M4.** Property 2 — both axes in one table |
| **Done when** | The explorer answers field × group × stage × role × workflow with the grant that won *and* the grant it beat; the expander's row count and timing are on screen; assumptions render as assumptions; `permission_policy_tests` refuses a publish that breaks *"a client manager cannot remove a Needs List item"* |

This is the step the design calls its own centre, and the one where the POC
earns the most: the matrix is impossible to reason about as a table of rows and
obvious as a grid.

### P5 · The condition language and the gates

| | |
|---|---|
| **Demonstrates** | **M5.** One language, used by field visibility, Needs List rules, grants and gates alike |
| **Done when** | The `switch` is gone; the four gates are rows; editing the Processing gate changes the runner's behaviour; an undecidable condition shows the field **and reports it** |

### P6 · Permutations and the Needs List designer

| | |
|---|---|
| **Demonstrates** | **M6** — and that the selector and the Needs List are two faces of one mechanism, which is why they share a screen edge |
| **Done when** | Every item names its rule; a regeneration writes a readable diff; a removal with a reason survives regeneration |

### P7 · Documents, communications, labels

| | |
|---|---|
| **Demonstrates** | **M7** |
| **Done when** | A missing merge variable fails validation before publish; one state yields two words in two panes |

### P8 · The loan runner — the complete loan workflow

**This is the step that makes it a dashboard rather than eleven editors**, and
it is what the ask *"complete loan workflow"* means.

| | |
|---|---|
| **Tables** | The 29 non-config tables: `loan_workflow_bindings`, `loan_stage_instances`, `loan_status_history`, `loan_gate_evaluations`, `loan_branches`, `loan_overlay_states`, `events`, `custom_field_values`, `loan_permutations`, `loan_requirements`, `loan_requirement_reasons`, `requirement_generation_runs`, `requirement_generation_diffs`, `requirement_carry_overs`, `loan_requirement_layer_states`, `document_signatures`, `document_generation_attempts`, `loan_policy_attributes`, `requirement_policy_attributes`, `effective_permissions` |
| **Screen** | A loan. Tabs rendered from the published configuration, the Needs List generated, the transitions offered subject to their gates, the documents and emails produced, the events accumulating, and an **Acting as** switch that changes every one of those at once |
| **Demonstrates** | That the configuration is complete. [`15-walkthrough.html`](15-walkthrough.html) is the script it must reproduce |
| **Done when** | One loan goes Credit Review → Funded entirely through configured transitions; the Processing gate refuses the move and names the unmet clause; switching role from Credit to Client Management changes the visible fields, the offered actions and the Needs List with no reload; **a Client Management user pressing Remove on a Needs List item is refused with D-013's own reasoning** |
| **Built** | [`admin-console/`](admin-console/). Credit Review → Funded in 22 moves and six stage legs; the gate refuses with 409, names three unmet clauses and records them; Credit sees 10 fields and edits all of them where the portal sees 9 and edits none. **65 conformance cases, 65 passing** |
| **Found** | An exception list transcribed from prose drifts: `loan_stage_instances` is "insert-only apart from the four exit columns", and one was written as `exit_transition_id` where the column is `exited_via_transition_id`. A loan could not leave Pre-Approval. The exceptions are now a pattern resolved against the real columns |

### P8.5 · The navigation, in the words of the person using it

Not in the original plan. It was added because the console, finished, was
**unusable** — nineteen flat destinations named after areas of the schema
(*Stage machine*, *Permutations*, *Label vocabulary*, *Coverage*), table names
on screen, no starting point, and nowhere a sentence saying what changing a
screen would do to a loan.

| | |
|---|---|
| **The diagnosis** | Every name was exact, and none of them was a question anybody arrives with. The only way to find a screen was to already know the design |
| **Screens** | Six sections named after the task — *Start here · The process · What people see · What we ask for · Releasing a change · Under the hood*. Thirteen configuration screens become **eight**: two views of one thing are now one entry with a switch at the top (grid ⇄ explainer, tabs ⇄ field list, templates ⇄ wording, versions ⇄ routing) rather than two lines in a menu |
| **The overview** | A new landing screen. The six stages as a picture, each one a link into the machine; **what needs a decision** — the errors, the questions grouped by kind rather than listed 36 times, the 149 unconfirmed rows named by what they are, and what is waiting to go live; and six common tasks that deep-link |
| **Every screen** | Opens with what it is, what it is for, and **what changing it does to a loan** — "When you publish this draft: a grant written here takes effect on every loan running this version." That sentence did not exist anywhere before |
| **Simple / Full detail** | One control, kept across sessions. Simple says what a screen does; Full adds the design's own names — the table a row lives in, the constraint that refused a write. Nothing is deleted, and nothing schema-level is in the way by default |
| **Done when** | A person who has never seen the schema can find the screen that changes what an email says, and knows before clicking whether it will affect a loan already in flight |
| **Built** | Old addresses still resolve (`#/matrix` → `#/access`), the capability filter now hides the overview's publish button as well as the rail's screen, and **65 conformance cases still pass**. `src/lib/nav.ts` holds the whole information architecture as data |
| **Found** | The prose was the problem, not the layout. Twenty-odd paragraphs explained a screen by naming its constraint — true, and not what anybody came for. Marking them `tech` rather than deleting them kept the explanation and moved it behind the toggle. One of them, on the permission matrix, was the *only* statement that an edit there cannot be undone — hiding it wholesale would have hidden a warning, so it was split: the warning stayed, the `ON DELETE RESTRICT` went |

### P9 · Publish, migrate, and the guided tour

| | |
|---|---|
| **Tables** | `config_snapshots`, `version_migrations`, `version_migration_map`, `version_migration_loans` — and the publish half of `workflow_versions` |
| **Demonstrates** | **M8**, and the training surface `17-workflow-builder-plan.md` Part 6 identifies as the transferable part of `dashboard-builder/` |
| **Done when** | A migration moves in-flight loans v3 → v4 and lists every loan it refuses with the reason; two tours — *"configure a new document requirement end to end"* and *"find out why a field is hidden"* — drive the real screens through the command bus rather than a slideshow |
| **Built** | [`admin-console/`](admin-console/). **Publishing** is one transaction — the snapshot, the lifecycle, and retiring the version it supersedes — then 26,100 permission answers rebuilt across every version a loan is still running, in ~130ms. **Six loans** are seeded standing in five different stages. A migration plans **243 map rows** by matching keys across seven object kinds, dry-runs every loan, and **moves five while refusing the sixth by name**: *"Sits at Items Requested — no status with this key in the new version"*. Nothing moves without somebody opting that loan in. **Two tours** drive the real screens through a command bus: a requirement, a condition, a rule and a rebuild; and a field, a stage, a role and the grant that won. **78 conformance cases, 78 passing, 0 rows leaked** |
| **Found** | **Two constraints on `loan_status_history` cannot both hold.** `CHECK (cause <> 'migrated' OR status_transition_id IS NULL)` says a migration names no transition; the kept trigger refuses any `(from, to)` pair absent from `status_transitions`. A migration's pair spans two versions and a transition belongs to one, so no such row can exist — **no loan could be migrated at all**. And `version_migration_map.object_kind` enumerates three kinds (`requirement_type`, `role`, `permutation_value`) whose tables carry no `workflow_version_id`, so a migration can never map one — which also means **a change to the Needs List catalogue takes effect on every loan immediately, with no version and no publish** |

---

## Part 5 · The seed

**Everything is Spreo's own process, and every row cites its source.** Nothing
is invented for demonstration purposes; `source_note` is a column on most config
tables precisely so that a reviewer can ask *"who said that?"* and get an answer.

| | | Source |
|---|---|---|
| 6 stages, **23 statuses**, **24 transitions** | The stage machine | The design's own `STAGES` and `TRANSITIONS` arrays. `studio/` seeds 28, read off `02-the-flowchart.md`; the two are reconciled below |
| 11 tabs, 14 groups | The form | `00-what-we-are-building.md` §1, 17 September — Workflow and Closing are new |
| **169 fields** | The catalogue | `07-data-fields.md`, plus Jonathan's register |
| **13 roles** | Access | `05-roles.md` (7) + the 17 September reconciliation (5 more, marked `added`) |
| **~123 grants** | The matrix | `05-roles.md` rows; the stage-scoped ones marked `is_assumption` |
| 25 actions | The action half of the matrix | `13-system-design.md` |
| **6 dimensions + 11 add-ons** | Permutations | `00-what-we-are-building.md` §3 — supersedes the five-dimension form in `07-data-fields.md`. Guarantors became a dimension of its own; Condo and Townhouse joined Property type; Global Required moved from Channel to Capital source |
| **16 needs rules → 35 requirement types** | The Needs List | `06-communications.md`, `01-the-process.md`. The array holds 16 rules in 10 groups; between them they add 35 distinct items |
| 4 gates | Rules | `13-system-design.md` Part 3 |
| 5 workflow definitions | Workflows | The design's own selector examples |

**The seed is extracted, not retyped.** The same build step that reads the
`constraints` arrays reads `STAGES`, `ROLES`, `TABS`, `GROUPS`, `FIELDS_RAW`,
`WORKFLOWS`, `GRANTS`, `ACTIONS`, `DIMS`, `ADDONS`, `NEEDS_RULES`, `TRANSITIONS`
and `GATES` out of `14-dynamic-workflow.html`. When the design changes, the POC
changes with it — and if extraction fails, the build fails rather than silently
using a stale copy.

**The seed publishes as v1, then clones v2 as a draft**, following `studio/`:
the app opens on a draft that is safe to break.

**Where the record disagrees with itself, the POC records rather than resolves.**
The transition count is stated three times and differently: the design's own
`TRANSITIONS` array enumerates **24**, `studio/` reads **28** off the
stage-by-stage flowcharts in `02-the-flowchart.md`, and `config_snapshots` seeds
**41** for the same version. The statuses are stated twice — the stage-machine
section says twenty where the stage list enumerates 23, and `studio/` already
settled that at 23, because *In Review* is two rows and not one.

**P0 seeds 24 — the design's own array, because it is the only one written as
rows — and shows all three numbers on the Audit screen** with Q14 beside them,
the *"back to Internal Approved with a different capital partner"* path. A POC
that quietly picks a number has thrown away the finding.

The same applies to the permutations. The design's own comment reads *"Six
dimensions, ten add-ons"* above arrays holding **five and eleven** — the sixth
dimension is Guarantors, which has no value list because it is a count, and the
eleventh add-on is one the comment predates. The POC seeds six and eleven, and
the Permutations screen says why the comment above it says otherwise.

---

## Part 6 · The demos that prove it

Each of these is short, scripted in the README, and reproducible by a reviewer
with no setup. They are the acceptance criteria in the form anyone can check.

1. **A field, end to end.** Create *Sponsor FICO — Guarantor N* in the
   catalogue, put it in the Guarantors group, grant Credit `edit` at
   Pre-Approval and everyone else `read`, publish, open the loan, see it. Then
   switch to Client Management and watch it go read-only. Four screens, one
   commit each, no code.
2. **The design's own validator failure.** Add **Closed**, publish, get both
   sentences back verbatim. Then fix it and watch the diff, the snapshot and the
   hash.
3. **A cross-version reference, refused.** Try to point a v2 group at a v1 tab
   from the Event log's console. Get the composite foreign key by name, with its
   DDL.
4. **Why is this field hidden?** Open the explorer on a field showing nothing for
   3rd Party Review at Closing. Get *deny by default* and the grant that would
   have applied one stage earlier.
5. **The Processing gate, changed live.** Drive the runner to the Processing
   transition; it refuses, naming the unpaid appraisal. Edit the gate to drop
   that clause, republish, try again, it passes. **The code did not change.**
6. **Repeat Borrower.** Toggle it in the header. Watch six Needs List items
   disappear, the diff say which rule dropped each, and one item that Credit had
   removed with a reason stay removed.
7. **A CM tries to remove a Needs List item.** Refused, in D-013's own words,
   with a `permission_decisions` row to show for it.
8. **Publish with an error.** Delete a role that a grant names. Publish.
   Refused, unwaivable, with the orphan grant named — the design's second seeded
   finding, reproduced.
9. **Two versions, two loans.** A loan started under v1 keeps v1's screens after
   v2 publishes. Then migrate it, and see the loans the migration refuses and
   why.
10. **The coverage report.** Open the Schema browser and read the honest number.

---

## Part 7 · What this POC deliberately does not do

The design's own `DROPPED` list stands — `condition_operators`,
`template_variants`, `field_variants`, `requirement_origin_policies`,
`schedule_sections`, `tenants`, `config_generations` — plus
`17-workflow-builder-plan.md`'s own addition, **no workflow scripting
language**: effects are rows chosen from a registry, because the moment an
administrator can write code the validator stops being able to tell them what is
wrong before they publish.

And four that are this POC's own:

| | |
|---|---|
| **No authentication** | *Acting as* is a dropdown. Users are seed rows. A login screen would demonstrate nothing the resolver does not already demonstrate |
| **No real documents or email** | `document_generation_attempts` and the send tables get rows; nothing renders a PDF or leaves the browser. The LOI's 28 merge variables resolve to values on screen, which is the part under test |
| **No multi-user editing** | One browser, one draft. Concurrency is a server problem and pretending otherwise would be dishonest about the `DEFERRABLE` imitation in Part 1 |
| **No reporting** | `16-pulse.html` and `dashboard-builder/` have that ground covered. The POC links to them rather than reimplementing them — and every step still has to say what it does to `database/reporting.sql`'s five views, because that file is a contract |

---

## Part 8 · How the two plans relate

```mermaid
flowchart LR
  subgraph d["The design"]
    dd["14-dynamic-workflow.html<br/>101 tables · 1,435 columns<br/>449 constraints"]
  end
  subgraph prod["Production — 17-workflow-builder-plan.md"]
    m0["M0–M1<br/>data · version spine"]
    m2["M2 · studio/<br/>built, real Postgres"]
    m37["M3–M7<br/>area by area"]
    m8["M8 · migration"]
  end
  subgraph poc["This POC — admin-console/"]
    p0["P0 · kernel<br/>generated from the design"]
    p18["P1–P7<br/>all nine areas, no server"]
    p8["P8 · the loan runner"]
  end

  dd -->|"extracted at build time"| p0
  p0 --> p18 --> p8
  dd --> m0 --> m2 --> m37 --> m8
  p18 -.->|"finds what the screens<br/>cannot express"| m37
  m2 -.->|"canvas and validator<br/>port directly"| p18

  classDef design fill:#bfdbfe,stroke:#1d4ed8,color:#111
  classDef built fill:#e5e7eb,stroke:#374151,color:#111
  classDef later fill:#fff,stroke:#6b7280,stroke-dasharray:4 3,color:#111
  class dd design
  class m2,p0 built
  class m0,m37,m8,p18,p8 later
```

**The dotted line pointing left is the reason to build this.** Eleven screens
over 101 tables will find things the design cannot state and the production plan
cannot schedule — a grid column that turns out to need a fourth axis, a condition
the tree cannot express, a field the resolver answers twice. Finding those in a
browser, before M3, is worth more than the screens themselves.

---

## Part 9 · What is still owed

Nothing in this plan is blocked. Two things are known-incomplete, and both
render as incomplete rather than quietly resolved.

| | |
|---|---|
| **The stage axis of the permission matrix** | Owed by Dan — `11-open-questions.md`, `13-system-design.md` Part 3. P4 ships with `is_assumption` rows rendered as assumptions. **The screen is done; the content is owed** |
| **The 13 unnamed transitions** | The rewinds and Q14's capital-partner path. P2 seeds 28 and shows the gap with its question number |

---

## Where to start reading

| | |
|---|---|
| **The design being built** | [`14-dynamic-workflow.html`](14-dynamic-workflow.html) — the table catalogue and the permission explorer |
| **The production plan this shadows** | [`17-workflow-builder-plan.md`](17-workflow-builder-plan.md) |
| **The one area already built properly** | [`studio/`](studio/) — and its README's two invariant demonstrations |
| **The behaviour the runner must reproduce** | [`15-walkthrough.html`](15-walkthrough.html) |
| **Why it is Phase 2 at all** | [`10-decisions.md`](10-decisions.md) D-016 |
