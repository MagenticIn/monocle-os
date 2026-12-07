-- ============================================================================
-- Monocle OS · Dashboard Builder — the demo warehouse
--
-- Three relations shaped like the real thing. demo.loan_pipeline carries the
-- same columns reporting.pulse returns in database/reporting.sql, so pointing
-- a datasource at the real view is a row change in builder.datasources and
-- nothing else.
--
-- Every borrower, address and amount below is invented. The client's own
-- extract is deliberately kept out of this repository.
-- ============================================================================

DROP TABLE IF EXISTS demo.loan_events    CASCADE;
DROP TABLE IF EXISTS demo.vendor_orders  CASCADE;
DROP TABLE IF EXISTS demo.loan_pipeline  CASCADE;

-- One row per loan — the pipeline as Pulse reads it.
CREATE TABLE demo.loan_pipeline (
  loan_id                 integer PRIMARY KEY,
  loan_number             text UNIQUE NOT NULL,
  lo_last_name            text,
  client_manager          text,
  capital_source          text,
  property_street         text,
  property_city           text,
  property_state          text,
  stage                   text NOT NULL,
  stage_ordinal           integer NOT NULL,
  status                  text NOT NULL,
  days_in_current_status  integer NOT NULL,
  transaction_type        text,
  loan_type               text,
  property_type           text,
  channel                 text,
  total_loan_amount       numeric(14,2),
  initial_loan_amount     numeric(14,2),
  holdback                numeric(14,2),
  interest_reserve        numeric(14,2),
  note_rate               numeric(6,3),
  ltv                     numeric(6,3),
  credit_score            integer,
  target_submission_date  date,
  target_funding_date     date,
  loi_funding_date        date,
  opened_date             date NOT NULL,
  appraisal_status        text,
  appraisal_company       text,
  budget_status           text,
  authorization_status    text,
  on_hold                 boolean NOT NULL DEFAULT false,
  repeat_borrower         boolean NOT NULL DEFAULT false
);

-- Stage movements over time. A pipeline table answers "where is everything
-- now"; this one answers "what happened", which is what a trend needs.
CREATE TABLE demo.loan_events (
  event_id     bigserial PRIMARY KEY,
  loan_id      integer NOT NULL REFERENCES demo.loan_pipeline(loan_id) ON DELETE CASCADE,
  loan_number  text NOT NULL,
  event_date   date NOT NULL,
  event_week   date NOT NULL,
  event_month  date NOT NULL,
  from_stage   text,
  to_stage     text NOT NULL,
  stage_ordinal integer NOT NULL,
  capital_source text,
  lo_last_name text,
  loan_amount  numeric(14,2),
  days_in_from_stage integer
);
CREATE INDEX ON demo.loan_events (event_date);
CREATE INDEX ON demo.loan_events (to_stage);

-- The two vendor orders every loan carries, flattened — appraisal and budget
-- review. Turnaround is the number the operations dashboard is built on.
CREATE TABLE demo.vendor_orders (
  order_id      bigserial PRIMARY KEY,
  loan_id       integer NOT NULL REFERENCES demo.loan_pipeline(loan_id) ON DELETE CASCADE,
  loan_number   text NOT NULL,
  kind          text NOT NULL,
  vendor        text NOT NULL,
  status        text NOT NULL,
  ordered_date  date,
  promised_date date,
  delivered_date date,
  turnaround_days integer,
  days_late     integer,
  fee           numeric(10,2),
  capital_source text
);
CREATE INDEX ON demo.vendor_orders (kind, status);
