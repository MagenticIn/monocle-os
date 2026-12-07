-- ============================================================================
-- Monocle OS · Dashboard Builder — the builder's own schema
--
-- Two schemas, and the split matters:
--
--   builder.*   what a person assembles: datasources, workflows, the nodes and
--               edges of each graph, dashboards, widgets, tutorials, and the
--               log of every run. This is the only schema the app writes to.
--
--   demo.*      the data being reported on. The builder only ever SELECTs from
--               here, through a datasource row that names the relation. Swap
--               these for reporting.pulse and nothing above changes.
--
-- The rule the rest of the system leans on: a workflow is *data*, not code. A
-- graph in builder.workflow_nodes compiles to one SQL statement at run time.
-- Nothing about a dashboard is hard-coded in the server or the client.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS builder;
CREATE SCHEMA IF NOT EXISTS demo;

-- ── what may be read ────────────────────────────────────────────────────────
-- A datasource is an allow-list entry, not a connection string. The compiler
-- refuses any relation that is not named here, so a workflow cannot reach a
-- table nobody registered.
CREATE TABLE IF NOT EXISTS builder.datasources (
  id            bigserial PRIMARY KEY,
  key           text UNIQUE NOT NULL,
  label         text NOT NULL,
  schema_name   text NOT NULL,
  relation_name text NOT NULL,
  description   text,
  -- role -> SQL predicate, applied as a WHERE clause on every read. A row
  -- outside the scope is never fetched; it is not fetched and then hidden.
  row_scopes    jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (schema_name, relation_name)
);

-- ── the workflow ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS builder.workflows (
  id             bigserial PRIMARY KEY,
  key            text UNIQUE NOT NULL,
  name           text NOT NULL,
  description    text,
  datasource_key text NOT NULL REFERENCES builder.datasources(key) ON UPDATE CASCADE,
  state          text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft','published')),
  version        integer NOT NULL DEFAULT 1,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS builder.workflow_nodes (
  id          bigserial PRIMARY KEY,
  workflow_id bigint NOT NULL REFERENCES builder.workflows(id) ON DELETE CASCADE,
  key         text NOT NULL,
  type        text NOT NULL,
  label       text,
  config      jsonb NOT NULL DEFAULT '{}'::jsonb,
  pos_x       integer NOT NULL DEFAULT 0,
  pos_y       integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workflow_id, key)
);

CREATE TABLE IF NOT EXISTS builder.workflow_edges (
  id          bigserial PRIMARY KEY,
  workflow_id bigint NOT NULL REFERENCES builder.workflows(id) ON DELETE CASCADE,
  from_key    text NOT NULL,
  to_key      text NOT NULL,
  UNIQUE (workflow_id, from_key, to_key),
  CHECK (from_key <> to_key)
);

-- Every run, kept with the SQL it actually issued. This is what makes the
-- pipeline auditable: you can read back the statement that produced a number
-- on a dashboard six weeks ago, not a description of it.
CREATE TABLE IF NOT EXISTS builder.workflow_runs (
  id           bigserial PRIMARY KEY,
  workflow_key text NOT NULL,
  status       text NOT NULL CHECK (status IN ('ok','error')),
  role         text,
  compiled_sql text,
  params       jsonb NOT NULL DEFAULT '[]'::jsonb,
  row_count    integer,
  duration_ms  integer,
  error        text,
  ran_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS workflow_runs_recent ON builder.workflow_runs (ran_at DESC);

-- ── the dashboard ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS builder.dashboards (
  id          bigserial PRIMARY KEY,
  key         text UNIQUE NOT NULL,
  name        text NOT NULL,
  description text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- A widget is a binding: this workflow, drawn this way, in this cell. It holds
-- no data and no query of its own.
CREATE TABLE IF NOT EXISTS builder.widgets (
  id           bigserial PRIMARY KEY,
  dashboard_id bigint NOT NULL REFERENCES builder.dashboards(id) ON DELETE CASCADE,
  workflow_key text NOT NULL REFERENCES builder.workflows(key) ON UPDATE CASCADE,
  title        text NOT NULL,
  subtitle     text,
  kind         text NOT NULL CHECK (kind IN ('kpi','bar','column','line','donut','table')),
  encoding     jsonb NOT NULL DEFAULT '{}'::jsonb,
  grid_x       integer NOT NULL DEFAULT 0,
  grid_y       integer NOT NULL DEFAULT 0,
  grid_w       integer NOT NULL DEFAULT 4 CHECK (grid_w BETWEEN 1 AND 12),
  grid_h       integer NOT NULL DEFAULT 1 CHECK (grid_h BETWEEN 1 AND 6),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS widgets_by_dashboard ON builder.widgets (dashboard_id, grid_y, grid_x);

-- ── the tutorial ────────────────────────────────────────────────────────────
-- Steps are data too, for the same reason workflows are: the guided tour drives
-- the real UI from this table, so a tour cannot show a screen the app no longer
-- has without failing loudly.
CREATE TABLE IF NOT EXISTS builder.tutorials (
  id          bigserial PRIMARY KEY,
  key         text UNIQUE NOT NULL,
  title       text NOT NULL,
  subtitle    text,
  est_seconds integer NOT NULL DEFAULT 90,
  steps       jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ── the audit trail ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS builder.events (
  id      bigserial PRIMARY KEY,
  kind    text NOT NULL,
  subject text,
  actor   text NOT NULL DEFAULT 'demo',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS events_recent ON builder.events (at DESC);
