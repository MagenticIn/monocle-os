# Dashboard Builder — a POC

**A workflow is a row in a table, and a dashboard is a set of bindings to
workflows.** Nothing about either is hard-coded. You assemble a chain of steps
on a canvas; the server compiles that chain into one parameterised SQL
statement and runs it on PostgreSQL; a widget names a workflow, a chart type
and which column goes on which axis. That is the whole idea, and everything
below is in service of it.

React + Vite · Bun + Hono · PostgreSQL (Neon) · object storage for snapshots.

```bash
cd dashboard-builder
cp .env.example .env     # fill in DATABASE_URL
bun install
bun run db:reset         # builds both schemas and seeds everything (~60s)
bun run dev              # API on :8787, app on :5173
```

Then open <http://localhost:5173> and press **Guided tour**.

---

## The guided tour

Two tutorials, and they are the fastest way to understand the thing:

| | |
|---|---|
| **Build a dashboard, end to end** | 20 steps, about 2½ minutes. From an empty canvas to a live widget — filter, derive, aggregate, sort, run, publish, open the dashboard |
| **How a graph becomes one statement** | 9 steps. What each step emits, why the column list is tracked through the chain, and what happens when it is wrong |

**The tour drives the real application.** There is no recording and no fixture.
It clicks real controls and calls the same handlers the buttons call, against
the same API. Two kinds of step action:

| | |
|---|---|
| `click` | a real DOM click on a real control — used where the point is to show you where the button is |
| `command` | the same handler the button calls, through a bus each page registers on mount — used for the fiddly parts, where synthesising twenty keystrokes would be slow to watch and would break the first time an input moved |

The steps live in `builder.tutorials` as JSON, so a tour is data like everything
else. If a screen stops existing, its step fails loudly with the selector it
could not find rather than quietly showing something that is no longer true.

Pause at any point and take the canvas — the veil takes no pointer events, so
the app stays usable underneath it. Back moves the guide, not the application:
a step that added a node is not undone by re-reading the step before it.

Controls: `←` `→` step, `space` play/pause, `esc` exit, and 0.5× / 1× / 2×.

---

## What the compiler does

Six steps on a canvas become one statement, one CTE per step, reading top to
bottom in the same order the canvas does:

```sql
with s1 as (                      -- Source: the relation, plus the role scope
  select * from "demo"."loan_pipeline"
  where "lo_last_name" = $1
), s2 as (                        -- Filter
  select * from s1 where "on_hold" is not true
), s3 as (                        -- Aggregate: the rows are reshaped here
  select "stage_ordinal", "stage",
         count(*) as "loans",
         sum("total_loan_amount") as "value"
  from s2 group by "stage_ordinal", "stage"
), s4 as (                        -- Sort
  select * from s3 order by "stage_ordinal" asc nulls last
), s5 as (
  select * from s4
)
select * from s5 limit 5000
```

**Two things this buys.**

*The database does the work.* A dashboard is not a table pulled into the
browser and filtered there. A widget over a million rows returns the same
handful of rows a widget over a thousand does.

*The columns are tracked through the chain.* After the Aggregate above, the
rows carry four columns instead of thirty-three. A Sort placed after it can
only name one of the four — checked at compile time and reported against the
step that got it wrong, not discovered as a database error with no idea which
box on the canvas caused it. The second tutorial breaks one on purpose:

> **This workflow does not compile.** column `total_loan_amount` is not
> available here. At this step the rows carry: stage_ordinal, stage, loans, value

### Why it is safe

A workflow is assembled by a person clicking around, so every part of it is
untrusted input. `server/src/engine/guard.ts` is narrow and total:

- an identifier is emitted **only** if it is in the column list the compiler is
  carrying at that point — never because it looked well-formed. That list comes
  from `information_schema`, for a relation a `builder.datasources` row names;
- operators, measures, sort directions and date units come from fixed maps, so
  there is no path from user input to a SQL keyword;
- **every literal becomes a bind parameter.** There is no string interpolation
  of a value anywhere in the compiler.

So a workflow cannot name a table nobody registered, cannot call a function
nobody listed, and cannot put a value into the statement text. Those are
properties of the compiler, not habits of the person using it.

The read path runs on a second pool that PostgreSQL will not let write:

```
read pool refused the write: cannot execute INSERT in a read-only transaction
```

That is checked, not assumed — see the note in `server/src/lib/db.ts` about
why the obvious way to configure it silently does nothing on a pooled
connection.

---

## The row scope

Pick a role in the top bar and every query in the app is issued under it. The
scope is a list of conditions on the datasource, compiled through the *same*
renderer the Filter step uses, so "what a condition means" is written down once:

| role | scope | what the statement gets |
|---|---|---|
| Credit · Admin · Management | all loans | no clause |
| Loan Officer | own loans | `where "lo_last_name" = $1` |
| Client Management | own loans | `where "client_manager" = $1` |
| Internal UW | queue only | `where "stage" = any($1)` |
| Closing | approved only | `where "stage" = $1` |

A row outside the scope is **never fetched**. It is not fetched and then hidden
in the browser. The dashboard shows the clause it was served under, read back
off the response rather than asserted.

`vendor_orders` carries no owner column, so every role sees every row — and the
datasource says so rather than pretending otherwise.

---

## The pieces

```
dashboard-builder/
├── server/                        Bun + Hono
│   ├── sql/001-schema.sql         builder.*  — datasources, workflows, nodes,
│   │                              edges, runs, dashboards, widgets, tutorials
│   ├── sql/002-demo-schema.sql    demo.*     — the warehouse being reported on
│   └── src/
│       ├── engine/guard.ts        what may exist in a statement
│       ├── engine/compile.ts      graph → one SQL statement
│       ├── engine/registry.ts     the seven node types, described once
│       ├── lib/db.ts              the write pool and the read-only pool
│       ├── lib/workflows.ts       load, edit, compile, run, record
│       └── routes/                datasources · workflows · dashboards · tutorials
└── web/                           React + Vite
    └── src/
        ├── components/Canvas.tsx      nodes and edges, hand-rolled
        ├── components/Inspector.tsx   an editor per node type
        ├── components/charts/         five forms + a table, hand-rolled SVG
        ├── components/tour/           the tutorial engine and its spotlight
        └── pages/                     Dashboards · Studio · Data · Activity
```

**The registry is served, not duplicated.** `/api/registry` returns the node
types, operators, measures and widget kinds; the React app renders its palette
and its inspector from that. Adding an eighth node type means an entry in
`registry.ts` and a case in `compile.ts` — there is no third place, and in
particular no copy of the list in the client to fall out of step.

### The seven step types

| | |
|---|---|
| **Source** | the relation, plus the role's scope. Every chain starts here |
| **Filter** | keep the rows that match |
| **Derive** | add a column — truncate a date, age in days, band a number, arithmetic, relabel values. Deliberately *not* "type an expression": each kind is a shape the compiler can type-check rather than a string it passes through |
| **Aggregate** | group and measure. The one step that reshapes the rows |
| **Sort** | order them. Nulls last, whichever direction |
| **Limit** | take the first N |
| **Output** | where the workflow ends and a widget begins |

### The API

| | |
|---|---|
| `GET /api/registry` | the builder's whole vocabulary |
| `GET /api/datasources` · `/:key/preview` | what may be read, and a peek under the role's scope |
| `POST /api/workflows/:key/compile` | compile without touching the database — this is what the Studio calls on every edit |
| `POST /api/workflows/:key/run` | compile and execute |
| `GET /api/dashboards/:key/data` | load every widget and its workflow in one round trip, run them concurrently, return each one's rows **and its SQL** |
| `POST /api/dashboards/:key/snapshot` | write the current rows and their SQL to object storage |
| `GET /api/tutorials/:key` | a tour, as data |
| `GET /api/activity` | every run, with the statement it issued |

---

## The data

`db:reset` generates 240 invented loans, their stage history and their vendor
orders from a fixed seed, so every rebuild produces the same warehouse and a
number in the tutorial is the number you actually see.

`demo.loan_pipeline` carries the same columns `reporting.pulse` returns in
[`database/reporting.sql`](../database/reporting.sql), so pointing a datasource
at the real view is a row change in `builder.datasources` and nothing else.

**Nothing here is a real borrower.** The client's own extract carries live loans
with real names, addresses, amounts and rates, and is deliberately kept out of
this repository.

---

## Honest notes

- **No authentication.** The role picker is a lens, not a login. Real
  enforcement belongs where `13-system-design.md` puts it — a policy decision
  point that compiles the same policy into both the decision and the `WHERE`
  clause. The scope mechanism here is shaped so that swap is a substitution
  rather than a rewrite.
- **A chain, not a general DAG.** One Source, one Output, each step feeding one
  other. Joins and unions would need a second input on a node and a compiler
  that tracks two column lists; the shape is deliberate, not an oversight, and
  anything else is refused with the reason.
- **`int8` and `numeric` are parsed to JavaScript numbers.** Right for a book of
  loans, wrong above 2⁵³ — stated in `lib/db.ts` rather than discovered.
- **Latency is round trips, and they were the whole story.** From this machine
  a bare `select 1` to Neon in `us-east-2` costs ~280ms, so the only number
  that matters is how many times a request waits. A dashboard of seven widgets
  went from **9.1s to 1.14s**, and none of it was query tuning:

  | | |
  |---|---|
  | 9.1s | the starting point |
  | −3 round trips per statement | the read path wrapped every query in its own `BEGIN … COMMIT`, which a session-level read-only pool makes unnecessary |
  | −2 round trips per widget | each widget re-loaded its own workflow; they are loaded together |
  | −500ms per load | `information_schema` is slow and was being re-read every 30 seconds; it is primed at boot instead |
  | −2 round trips per load | the widgets, their workflows and those workflows' nodes were fetched one after another. None depends on the previous one's *result*, only its keys — which a subquery expresses as well as a round trip does, so all of them go at once |
  | **1.14s** | one round trip to load, one for the seven widgets running concurrently |

  What is left is about as low as it goes without moving the app nearer the
  database.
- **Snapshots need a bucket that exists.** Without credentials the endpoint
  reports itself unavailable rather than failing.

## Scripts

| | |
|---|---|
| `bun run dev` | API and web app together |
| `bun run db:reset` | rebuild both schemas and reseed everything |
| `bun run db:tours` | reseed just the tutorials — for iterating on tour copy without rebuilding 240 loans |
| `bun run build` | production build of the web app |
