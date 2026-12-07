/* ============================================================================
   What the builder starts with.

   Three datasources, seven workflows, one assembled dashboard and two guided
   tutorials. Everything here goes through the same tables the UI writes to —
   there is no privileged seed path, so a seeded workflow and one you build by
   hand are the same kind of object.
   ============================================================================ */

type Cond = { column: string; op: string; value?: unknown; values?: unknown[] };

/** Lay a list of steps out left to right and wire them into a chain. */
export function chain(steps: { type: string; label: string; config?: Record<string, unknown> }[]) {
  const nodes = steps.map((s, i) => ({
    key: `n${i + 1}`,
    type: s.type,
    label: s.label,
    config: s.config ?? {},
    pos_x: 60 + i * 250,
    pos_y: 44 + (i % 2 === 1 ? 24 : 0),
  }));
  const edges = nodes.slice(1).map((n, i) => ({ from_key: nodes[i].key, to_key: n.key }));
  return { nodes, edges };
}

/* ── datasources ──────────────────────────────────────────────────────────
   row_scopes is the whole of the access story: a role maps to a list of
   conditions, and those conditions compile through the same renderer the
   Filter node uses. A role never sees a row filtered out in the browser,
   because the row was never in the result set. */
export const DATASOURCES = [
  {
    key: 'loan_pipeline',
    label: 'Loan pipeline',
    schema_name: 'demo',
    relation_name: 'loan_pipeline',
    description: 'One row per loan — the same columns reporting.pulse returns. Where every loan is right now.',
    row_scopes: {
      credit:              { label: 'all loans', conditions: [] as Cond[] },
      admin:               { label: 'all loans', conditions: [] as Cond[] },
      management:          { label: 'all loans', conditions: [] as Cond[] },
      loan_officer:        { label: 'own loans — Ayala', conditions: [{ column: 'lo_last_name', op: 'eq', value: 'Ayala' }] },
      client_management:   { label: 'own loans — S. Brandt', conditions: [{ column: 'client_manager', op: 'eq', value: 'S. Brandt' }] },
      internal_underwrite: { label: 'queue only', conditions: [{ column: 'stage', op: 'in', value: ['Internal Review', 'Investor Review'] }] },
      closing:             { label: 'approved only', conditions: [{ column: 'stage', op: 'eq', value: 'Approved / Closing' }] },
    },
  },
  {
    key: 'loan_events',
    label: 'Stage movements',
    schema_name: 'demo',
    relation_name: 'loan_events',
    description: 'One row every time a loan moved up a stage. The pipeline table says where things are; this one says what happened.',
    row_scopes: {
      credit:              { label: 'all movements', conditions: [] as Cond[] },
      admin:               { label: 'all movements', conditions: [] as Cond[] },
      management:          { label: 'all movements', conditions: [] as Cond[] },
      loan_officer:        { label: 'own loans — Ayala', conditions: [{ column: 'lo_last_name', op: 'eq', value: 'Ayala' }] },
      client_management:   { label: 'all movements', conditions: [] as Cond[] },
      internal_underwrite: { label: 'the two review stages', conditions: [{ column: 'to_stage', op: 'in', value: ['Internal Review', 'Investor Review'] }] },
      closing:             { label: 'movements into closing', conditions: [{ column: 'to_stage', op: 'eq', value: 'Approved / Closing' }] },
    },
  },
  {
    key: 'vendor_orders',
    label: 'Vendor orders',
    schema_name: 'demo',
    relation_name: 'vendor_orders',
    description: 'Appraisals and budget reviews — ordered, promised, delivered. Carries no owner column, so every role sees every row.',
    row_scopes: {
      credit:              { label: 'all orders', conditions: [] as Cond[] },
      admin:               { label: 'all orders', conditions: [] as Cond[] },
      management:          { label: 'all orders', conditions: [] as Cond[] },
      loan_officer:        { label: 'all orders — no owner column to scope by', conditions: [] as Cond[] },
      client_management:   { label: 'all orders — no owner column to scope by', conditions: [] as Cond[] },
      internal_underwrite: { label: 'all orders', conditions: [] as Cond[] },
      closing:             { label: 'all orders', conditions: [] as Cond[] },
    },
  },
];

/* ── workflows ──────────────────────────────────────────────────────────── */
export const WORKFLOWS = [
  {
    key: 'committed-capital',
    name: 'Committed capital',
    description: 'Every dollar on a loan that is not on hold. One row, one column — a stat tile, not a chart.',
    datasource_key: 'loan_pipeline',
    ...chain([
      { type: 'source',    label: 'Loan pipeline' },
      { type: 'filter',    label: 'Not on hold', config: { combinator: 'and', conditions: [{ column: 'on_hold', op: 'is_false' }] } },
      { type: 'aggregate', label: 'Sum the book', config: { groupBy: [], measures: [
        { fn: 'sum', column: 'total_loan_amount', as: 'committed' },
        { fn: 'count', column: null, as: 'loans' },
      ] } },
      { type: 'output',    label: 'Output', config: { preview: 'kpi' } },
    ]),
  },
  {
    key: 'loans-on-hold',
    name: 'Loans on hold',
    description: 'How many loans are parked, and what they are worth.',
    datasource_key: 'loan_pipeline',
    ...chain([
      { type: 'source',    label: 'Loan pipeline' },
      { type: 'filter',    label: 'On hold', config: { combinator: 'and', conditions: [{ column: 'on_hold', op: 'is_true' }] } },
      { type: 'aggregate', label: 'Count them', config: { groupBy: [], measures: [
        { fn: 'count', column: null, as: 'on_hold' },
        { fn: 'sum', column: 'total_loan_amount', as: 'value' },
      ] } },
      { type: 'output',    label: 'Output', config: { preview: 'kpi' } },
    ]),
  },
  {
    key: 'pipeline-by-stage',
    name: 'Pipeline by stage',
    description: 'Loan count and committed value per stage, in the order the process runs. Grouping by stage_ordinal as well as stage is what lets the sort be the real order rather than the alphabet.',
    datasource_key: 'loan_pipeline',
    ...chain([
      { type: 'source',    label: 'Loan pipeline' },
      { type: 'filter',    label: 'Not on hold', config: { combinator: 'and', conditions: [{ column: 'on_hold', op: 'is_false' }] } },
      { type: 'aggregate', label: 'Per stage', config: { groupBy: ['stage_ordinal', 'stage'], measures: [
        { fn: 'count', column: null, as: 'loans' },
        { fn: 'sum', column: 'total_loan_amount', as: 'value' },
      ] } },
      { type: 'sort',      label: 'Process order', config: { by: [{ column: 'stage_ordinal', dir: 'asc' }] } },
      { type: 'output',    label: 'Output', config: { preview: 'column' } },
    ]),
  },
  {
    key: 'velocity-by-month',
    name: 'Movements per month',
    description: 'How many loans moved up a stage each month, split by capital source. Three series — the most a line chart should carry before it wants small multiples.',
    datasource_key: 'loan_events',
    ...chain([
      { type: 'source',    label: 'Stage movements' },
      { type: 'filter',    label: 'Last nine months', config: { combinator: 'and', conditions: [{ column: 'event_month', op: 'gte', value: monthsAgo(9) }] } },
      { type: 'aggregate', label: 'Per month, per source', config: { groupBy: ['event_month', 'capital_source'], measures: [
        { fn: 'count', column: null, as: 'movements' },
      ] } },
      { type: 'sort',      label: 'Oldest first', config: { by: [{ column: 'event_month', dir: 'asc' }] } },
      { type: 'output',    label: 'Output', config: { preview: 'line' } },
    ]),
  },
  {
    key: 'rate-by-source',
    name: 'Average note rate by capital source',
    description: 'What each capital source is pricing at, and how much of the book it holds.',
    datasource_key: 'loan_pipeline',
    ...chain([
      { type: 'source',    label: 'Loan pipeline' },
      { type: 'aggregate', label: 'Per source', config: { groupBy: ['capital_source'], measures: [
        { fn: 'avg', column: 'note_rate', as: 'avg_rate' },
        { fn: 'count', column: null, as: 'loans' },
      ] } },
      { type: 'sort',      label: 'Priciest first', config: { by: [{ column: 'avg_rate', dir: 'desc' }] } },
      { type: 'output',    label: 'Output', config: { preview: 'column' } },
    ]),
  },
  {
    key: 'status-ageing',
    name: 'How long loans have sat',
    description: 'Days in the current status, sorted into four bands. The bands come from a Derive step, and the band order comes from a measure — min() of the underlying number — rather than from the label text, which would sort alphabetically and be wrong.',
    datasource_key: 'loan_pipeline',
    ...chain([
      { type: 'source', label: 'Loan pipeline' },
      { type: 'derive', label: 'Band the age', config: {
        as: 'age_band', kind: 'bucket', column: 'days_in_current_status',
        breaks: [8, 22, 46],
        labels: ['0–7 days', '8–21 days', '22–45 days', '46+ days'],
      } },
      { type: 'aggregate', label: 'Per band', config: { groupBy: ['age_band'], measures: [
        { fn: 'count', column: null, as: 'loans' },
        { fn: 'min', column: 'days_in_current_status', as: 'band_floor' },
      ] } },
      { type: 'sort',   label: 'Youngest band first', config: { by: [{ column: 'band_floor', dir: 'asc' }] } },
      { type: 'output', label: 'Output', config: { preview: 'column' } },
    ]),
  },
  {
    key: 'largest-loans',
    name: 'Ten largest live loans',
    description: 'The top of the book. A table, because there is no single number and no comparison — just the rows.',
    datasource_key: 'loan_pipeline',
    ...chain([
      { type: 'source', label: 'Loan pipeline' },
      { type: 'filter', label: 'Live and not on hold', config: { combinator: 'and', conditions: [
        { column: 'on_hold', op: 'is_false' },
        { column: 'status', op: 'neq', value: 'Funded' },
      ] } },
      { type: 'aggregate', label: 'One row per loan', config: { groupBy: ['loan_number', 'property_city', 'stage', 'capital_source'], measures: [
        { fn: 'max', column: 'total_loan_amount', as: 'amount' },
        { fn: 'max', column: 'days_in_current_status', as: 'days' },
      ] } },
      { type: 'sort',   label: 'Biggest first', config: { by: [{ column: 'amount', dir: 'desc' }] } },
      { type: 'limit',  label: 'Top ten', config: { count: 10 } },
      { type: 'output', label: 'Output', config: { preview: 'table' } },
    ]),
  },
];

function monthsAgo(n: number): string {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)).toISOString().slice(0, 10);
}

/* ── the assembled dashboard ─────────────────────────────────────────────
   Twelve-column grid. The two stat tiles lead, then the shape of the
   pipeline, then the trend, then the two cuts, then the table underneath. */
export const DASHBOARDS = [
  {
    key: 'pipeline-health',
    name: 'Pipeline health',
    description: 'Where the book is, what it is worth, and what is moving. Seven widgets over seven workflows, all of them compiled to SQL and run on the database.',
    widgets: [
      { workflow_key: 'committed-capital', title: 'Committed capital',  subtitle: 'Loans not on hold', kind: 'kpi',    encoding: { value: 'committed', format: 'compactCurrency', secondary: 'loans', secondaryLabel: 'loans, not on hold' }, grid_x: 0, grid_y: 0, grid_w: 3, grid_h: 1 },
      { workflow_key: 'loans-on-hold',     title: 'On hold',            subtitle: 'Parked across every stage', kind: 'kpi', encoding: { value: 'on_hold', format: 'integer', secondary: 'value', secondaryLabel: 'held value', secondaryFormat: 'compactCurrency' }, grid_x: 3, grid_y: 0, grid_w: 3, grid_h: 1 },
      { workflow_key: 'pipeline-by-stage', title: 'Loans by stage',     subtitle: 'In process order, on-hold excluded', kind: 'column', encoding: { x: 'stage', y: 'loans', valueFormat: 'integer' }, grid_x: 6, grid_y: 0, grid_w: 6, grid_h: 2 },
      { workflow_key: 'velocity-by-month', title: 'Movements per month', subtitle: 'Stage advances, by capital source', kind: 'line', encoding: { x: 'event_month', y: 'movements', series: 'capital_source' }, grid_x: 0, grid_y: 1, grid_w: 6, grid_h: 2 },
      { workflow_key: 'status-ageing',     title: 'Time in current status', subtitle: 'Every live loan, banded', kind: 'column', encoding: { x: 'age_band', y: 'loans', valueFormat: 'integer' }, grid_x: 0, grid_y: 3, grid_w: 4, grid_h: 2 },
      { workflow_key: 'rate-by-source',    title: 'Average note rate',  subtitle: 'By capital source', kind: 'bar', encoding: { x: 'capital_source', y: 'avg_rate', valueFormat: 'percent' }, grid_x: 4, grid_y: 3, grid_w: 4, grid_h: 2 },
      { workflow_key: 'largest-loans',     title: 'Ten largest live loans', subtitle: 'Excludes funded and on-hold', kind: 'table', encoding: { columns: ['loan_number', 'property_city', 'stage', 'capital_source', 'amount', 'days'], formats: { amount: 'currency', days: 'integer' } }, grid_x: 8, grid_y: 3, grid_w: 4, grid_h: 2 },
    ],
  },
];
