# Stage machine editor — the M2 prototype

**Milestone M2 of [`../17-workflow-builder-plan.md`](../17-workflow-builder-plan.md):**
the first screen of the admin studio, built over the tables
[`../14-dynamic-workflow.html`](../14-dynamic-workflow.html) designs.

Stages are lanes, statuses are cards, transitions are edges. You edit a draft,
the validator tells you what is wrong in a sentence you can act on, and
publishing is refused while any error stands.

```bash
cd studio
cp .env.example .env     # fill in DATABASE_URL
bun install
bun run db:reset         # schema + Spreo's process as v1, published (~90s)
bun run dev              # API on :8788, app on :5174
```

It opens on **v2, a draft** — a copy of the published version, safe to break.

---

## What to try

**The design's own worked example.** `14-dynamic-workflow.html` illustrates its
validator with a failure. Reproduce it in about thirty seconds:

1. Scroll to **Approved / Closing** and press **+ status**.
2. Rename it to **Closed** in the inspector on the right.
3. Press **Publish…** → **Validate and publish**.

It is refused, with the design's own sentence:

> **Refused** — Publishing refused: 2 errors must be fixed first.
> · *Approved / Closing · Closed has nothing leading into it. A loan can never reach it.*
> · *Closed can be entered but never left, and it is not marked terminal. A loan that reaches it would be stuck.*

Now fix it and watch it go through: drag from the dot on the right of **Funded**
onto **Closed** to create the move, untick **Terminal** on Funded, tick it on
Closed, and publish. The console shows the three changes against the live
version, writes the snapshot, retires v1 and hands back the content hash.

**Then try to edit the version you just published.** Every control is disabled —
but that is a courtesy, not the guarantee. See below.

---

## The two invariants, and where they actually live

Neither of these is a check the studio performs. They are things the database
will not do, which is the only kind of guarantee an editor can be trusted with.

### 1 · A published version is sealed

```
$ update studio.statuses set name = 'Tampered'
  where workflow_version_id = (select id from studio.workflow_versions where status = 'published');

ERROR:  This version is published, not a draft. Published configuration is
        sealed — clone it to a new draft to make changes.
```

A trigger on every machine table refuses writes to anything that is not a
draft. The studio greys its controls out as well, because being told afterwards
is a poor experience — but if the studio had a bug, the row still would not
change.

### 2 · A version cannot reference another version

```
$ insert into studio.status_transitions (..., from_status_id, to_status_id, ...)
  values (..., <a status in the draft>, <a status in the published version>, ...);

ERROR:  insert or update on table "status_transitions" violates foreign key
        constraint "status_transitions_to_status_id_workflow_version_id_fkey"
```

Composite foreign keys — `FOREIGN KEY (to_status_id, workflow_version_id)
REFERENCES statuses (id, workflow_version_id)` — make a cross-version reference
unstorable. This is the design's first review theme and the largest share of
its 93 blocking findings, and it is closed structurally rather than by care.

---

## The validator

`version_validations` records the run, `version_validation_findings` records
each problem "written in a sentence an administrator can act on and pointing at
the exact row that caused it". The canvas outlines the rows a finding names, and
clicking a finding selects it.

| | code | |
|---|---|---|
| **error** | `no_creation_transition` | Nothing creates a loan |
| **error** | `stage_without_entry_status` | A loan arriving at the stage has nowhere to land |
| **error** | `unreachable_status` | Nothing leads into it |
| **error** | `unreachable_stage` | No route reaches any of its statuses |
| **error** | `status_without_outbound_transition` | Can be entered, never left, not terminal |
| **error** | `terminal_status_with_outbound` | It is either the end or it is not |
| **error** | `effect_missing_target` | An effect that does not say which one |
| **warning** | `stage_without_statuses` | A stage a loan can never be in |
| **warning** | `multiple_creation_transitions` | More than one possible first status |
| **warning** | `repeatable_status_not_in_a_cycle` | Marked repeatable, but no route leads back |
| **warning** | `cycle_through_status_not_marked_repeatable` | A loan can return, but each visit counts as the first |
| **warning** | `backward_move_not_marked_as_return` | Time in stage will restart rather than accumulate |

**Errors block the publish and cannot be waived.** A warning can be accepted,
but only with a reason — `CHECK (NOT waived OR waiver_reason IS NOT NULL)`, so
the prompt is not a formality.

**Publishing runs the validator again itself** rather than trusting the run
already on the version. Otherwise a draft could be validated, edited, and then
published on the strength of the earlier pass.

### Two findings on the seeded process, which are real

The seed publishes with two warnings, and they are worth reading rather than
clearing:

> A loan can return to Pre-Approval · **Credit Review**, but it is not marked as
> repeatable. Each visit will be counted as the first, and time-in-status will
> be wrong on the second.

The rework loop in `02-the-flowchart.md` §3 — *"no — rework"* — sends a loan from
Pre-Pre-Approval Requested back to Credit Review. The design marks the two
review stages' statuses repeatable and does not mark these. Both readings cannot
be right, and the answer decides whether Days in Current Status is correct on a
reworked loan.

---

## What is seeded

Spreo's process, as the record describes it: **6 stages, 23 statuses, 28
transitions**, the On-Hold overlay, and the four effects of One Send on
`loi.issue`.

Stages and statuses are `14-dynamic-workflow.html`'s own list. Transitions are
read off the stage-by-stage flowcharts in `02-the-flowchart.md`.

**The design's published snapshot records 41 transitions, not 28.** The
difference is routes the discovery record does not name — rewinds between
stages, and the *"back to Internal Approved with a different capital partner"*
path that Q14 is still asking about. Seeding 28 and saying so is better than
inventing 13 to match a number.

**One status was changed to make the seed publish.** `Funded` is marked terminal
here. The record stops at Funded; the design's own version 3 is labelled *"Adds
Post Funding and Closed — the specification stopped at Funded; the process does
not"*. So this is the end of what the record describes, not the end of the
process, and the note is on the row.

---

## What this is not

- **No conditions.** A gate is a sentence on the transition (`gate_note`). M5
  turns it into a `conditions` row with a real evaluator. The four gates are
  seeded as the sentences the record uses.
- **No permissions.** `owner_role_id` on a stage is as far as it goes. The
  matrix is M4, and it is blocked on the stage axis Dan still owes.
- **No branches, no substages.** `workflow_branches` and `stages.parent_stage_id`
  are in the schema and not in the editor.
- **No migration of loans in flight.** Publishing changes what new loans bind
  to; existing loans keep the version they started on, which is correct and is
  the whole point of the version spine. Moving them is M8.
- **No authentication.** Everything is done as `studio`.

---

## The shape

```
studio/
├── server/                      Bun + Hono
│   ├── sql/001-schema.sql       12 tables, the two invariants, the seal trigger
│   └── src/
│       ├── lib/validate.ts      the twelve checks
│       ├── lib/machine.ts       load · validate · snapshot · publish · clone
│       ├── seed/spreo.ts        the process, as data
│       └── routes/api.ts        editing, validation, publishing, diff
└── web/                         React + Vite
    └── src/
        ├── lib/layout.ts        lanes, cards, and the four edge-routing cases
        └── components/          Canvas · Inspector · ValidationPanel · PublishConsole
```

### The tables

From `14-dynamic-workflow.html`, column for column, in a `studio` schema so the
prototype can live beside `database/schema.sql` without colliding with it. In
the real platform these *are* the platform's tables — `stages`, `statuses` and
`status_transitions` already exist there, and this is what they grow into.

`workflow_definitions` · `workflow_versions` · `stages` · `statuses` ·
`status_transitions` · `workflow_overlay_states` · `workflow_effects` ·
`version_validations` · `version_validation_findings` · `config_snapshots` ·
`admin_surfaces` · `roles`

### Scripts

| | |
|---|---|
| `bun run dev` | API and app together |
| `bun run db:reset` | rebuild the schema and reseed Spreo's process |
| `bun run build` | production build of the app |
