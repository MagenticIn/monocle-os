/* ============================================================================
   The guided tutorials.

   A step is data: a sentence, something on screen to point at, and optionally
   an action to perform before it. The tour engine in the client executes the
   action, waits for the app to settle, then puts the callout on the target.

   Two kinds of action, and the split is deliberate:

     click    — a real DOM click on a real control. Used for navigation and the
                palette, where the point is to show you where the button is.

     command  — calls the same handler the button calls, through a command bus
                the pages register on mount. Used for the fiddly parts (typing
                into six inputs to configure an aggregate), where synthesising
                keystrokes would be slow to watch and fragile to maintain.

   Either way the tour is driving the actual application. Nothing is mocked and
   there is no recorded video: if a screen stops existing, its step fails
   loudly with the selector it could not find.
   ============================================================================ */

export const TUTORIALS = [
  {
    key: 'build-a-dashboard',
    title: 'Build a dashboard, end to end',
    subtitle: 'From an empty canvas to a live widget — the whole path, performed rather than described.',
    est_seconds: 165,
    steps: [
      {
        id: 'intro',
        title: 'What is about to happen',
        body: 'Nothing here is a recording. The tour clicks the real controls and calls the real endpoints, so what you watch is the application working. It takes about two and a half minutes. Pause at any point and take over.',
        placement: 'center',
        action: { do: 'command', name: 'app.resetTour' },
        settle: 300,
      },
      {
        id: 'to-studio',
        title: 'The Studio',
        body: 'A workflow is built here. The left rail holds the step types, the middle is the canvas, and the right panel shows whatever step is selected.',
        target: '[data-tour="nav-studio"]',
        action: { do: 'click', target: '[data-tour="nav-studio"]' },
        // The Studio opens on its gallery, which has no palette — that only
        // exists once a workflow is open. Waiting for the wrong thing here
        // stalls the tour on a screen that looks right.
        waitFor: '[data-tour="new-workflow"]',
        settle: 350,
      },
      {
        id: 'create',
        title: 'A new workflow',
        body: 'Every workflow names one relation to read from. This one reads the vendor orders — every appraisal and budget review that has been ordered, with the date it was promised and the date it actually landed.',
        target: '[data-tour="canvas"]',
        action: { do: 'command', name: 'studio.create', args: {
          key: 'tour-vendor-slip',
          name: 'Vendor slip by month',
          description: 'How late appraisals and budget reviews were delivered, month by month. Built live by the guided tour.',
          datasource_key: 'vendor_orders',
        } },
        waitFor: '[data-tour="node-n1"]',
        settle: 450,
      },
      {
        id: 'source',
        title: 'The Source step',
        body: 'It arrives with a Source already on the canvas, because there is nowhere else a chain can start. Notice the line underneath: it is not "select everything", it is every row <em>this role</em> may see. That scope is a WHERE clause, not a filter applied afterwards.',
        target: '[data-step="source"]',
        action: { do: 'command', name: 'studio.selectStep', args: { type: 'source' } },
        settle: 1400,
      },
      {
        id: 'add-filter',
        title: 'Keep the rows that matter',
        body: 'Only a delivered order has a delivery date, so only a delivered order can be late. Everything still outstanding has to come out first.',
        target: '[data-tour="palette-filter"]',
        action: { do: 'click', target: '[data-tour="palette-filter"]' },
        waitFor: '[data-step="filter"]',
        settle: 400,
      },
      {
        id: 'configure-filter',
        title: 'One condition',
        body: 'The column list only offers what the rows are carrying at this point in the chain. That list is tracked step by step, which is what lets a mistake be caught here rather than as a database error with no idea which box caused it.',
        target: '[data-tour="inspector"]',
        action: { do: 'command', name: 'studio.configureStep', args: { type: 'filter', config: {
          combinator: 'and',
          conditions: [{ column: 'status', op: 'eq', value: 'Delivered' }],
        } } },
        settle: 1500,
      },
      {
        id: 'first-run',
        title: 'Run it',
        body: 'Every run is a round trip to PostgreSQL. Nothing is computed in the browser — that is the whole point of compiling the graph instead of shipping rows to the client and filtering them there.',
        target: '[data-tour="run"]',
        action: { do: 'click', target: '[data-tour="run"]' },
        waitFor: '[data-tour="result-rows"]',
        settle: 700,
      },
      {
        id: 'see-sql',
        title: 'The statement it issued',
        body: 'One CTE per step, in the order the canvas reads. Every value is a bind parameter — there is no string interpolation of a value anywhere in the compiler, which is why a workflow assembled by clicking cannot become an injection.',
        target: '[data-tour="sql-panel"]',
        action: { do: 'command', name: 'studio.setTab', args: { tab: 'sql' } },
        settle: 2200,
      },
      {
        id: 'add-derive',
        title: 'Add a column that is not in the table',
        body: 'The table stores a delivery date. A chart by month needs a month, so we compute one — rounding each delivery date down to the first of its month.',
        target: '[data-tour="palette-derive"]',
        action: { do: 'click', target: '[data-tour="palette-derive"]' },
        waitFor: '[data-step="derive"]',
        settle: 400,
      },
      {
        id: 'configure-derive',
        title: 'A shape, not a free-text expression',
        body: 'Derive offers five kinds — truncate a date, age in days, band a number, arithmetic, relabel values. Deliberately not "type some SQL": each kind is something the compiler can reason about and type-check, rather than a string it passes through and hopes about.',
        target: '[data-tour="inspector"]',
        action: { do: 'command', name: 'studio.configureStep', args: { type: 'derive', config: {
          as: 'delivered_month', kind: 'date_trunc', column: 'delivered_date', unit: 'month',
        } } },
        settle: 1900,
      },
      {
        id: 'add-aggregate',
        title: 'Collapse it',
        body: 'One row per order becomes one row per month: how many landed, and how late they were on average.',
        target: '[data-tour="palette-aggregate"]',
        action: { do: 'click', target: '[data-tour="palette-aggregate"]' },
        waitFor: '[data-step="aggregate"]',
        settle: 400,
      },
      {
        id: 'configure-aggregate',
        title: 'Group, and measure',
        body: 'Two measures: a count, and the average days late. A negative average means the vendors were early, which most months they are.',
        target: '[data-tour="inspector"]',
        action: { do: 'command', name: 'studio.configureStep', args: { type: 'aggregate', config: {
          groupBy: ['delivered_month'],
          measures: [
            { fn: 'avg', column: 'days_late', as: 'avg_days_late' },
            { fn: 'count', column: null, as: 'delivered' },
          ],
        } } },
        settle: 1700,
      },
      {
        id: 'schema-changed',
        title: 'The columns changed underneath',
        body: 'After an Aggregate the rows no longer carry what they carried before — <code>vendor</code>, <code>fee</code> and <code>loan_number</code> are gone, and two measures have appeared. A Sort placed after this step can only name what survived. Try to name something else and the compiler refuses, pointing at the step that asked.',
        target: '[data-step="aggregate"]',
        settle: 2400,
      },
      {
        id: 'add-sort',
        title: 'Put the months in order',
        body: 'A line chart reads left to right in time, so the rows have to arrive that way. Sorting in the statement rather than in the browser means the order survives the row cap.',
        target: '[data-tour="palette-sort"]',
        action: { do: 'click', target: '[data-tour="palette-sort"]' },
        waitFor: '[data-step="sort"]',
        settle: 400,
      },
      {
        id: 'configure-sort',
        title: 'Oldest first',
        body: 'And that is the chain: read, filter, derive, aggregate, sort, out.',
        target: '[data-tour="inspector"]',
        action: { do: 'command', name: 'studio.configureStep', args: { type: 'sort', config: {
          by: [{ column: 'delivered_month', dir: 'asc' }],
        } } },
        settle: 1300,
      },
      {
        id: 'run-again',
        title: 'Run the finished chain',
        body: 'Six steps, one statement, one round trip. The preview underneath is the same renderer the dashboard uses, so what you see here is what a widget will show.',
        target: '[data-tour="run"]',
        action: { do: 'command', name: 'studio.runAndPreview', args: { tab: 'results' } },
        waitFor: '[data-tour="result-rows"]',
        settle: 1800,
      },
      {
        id: 'publish',
        title: 'Bind it to a dashboard',
        body: 'A widget holds no query of its own. It names a workflow, a chart type, and which column goes on which axis — so changing the workflow changes every widget bound to it, and there is one place to change it.',
        target: '[data-tour="add-to-dashboard"]',
        action: { do: 'command', name: 'studio.publish', args: {
          dashboard: { key: 'tour-vendor-watch', name: 'Vendor watch', description: 'Built live by the guided tour.' },
          widget: {
            title: 'Average days late', subtitle: 'Delivered orders, by month',
            kind: 'line', encoding: { x: 'delivered_month', y: 'avg_days_late', valueFormat: 'days' },
            grid_x: 0, grid_y: 0, grid_w: 7, grid_h: 2,
          },
        } },
        settle: 900,
      },
      {
        id: 'open-dashboard',
        title: 'The payoff',
        body: 'The dashboard asks the server for its widgets, the server runs each bound workflow, and every number on screen has a statement behind it you can read. No fixture, no cached extract.',
        target: '[data-tour="dashboard-grid"]',
        action: { do: 'command', name: 'app.navigate', args: { to: '/dashboards/tour-vendor-watch' } },
        waitFor: '[data-tour="dashboard-grid"]',
        settle: 2200,
      },
      {
        id: 'role',
        title: 'One last thing — the role',
        body: 'Change the role and every widget re-runs with a different WHERE clause. A loan officer does not get the whole book with the other rows hidden in the browser; those rows are never fetched. Switch it back and the numbers return.',
        target: '[data-tour="role-select"]',
        settle: 2600,
      },
      {
        id: 'done',
        title: 'That was the whole path',
        body: 'Datasource → workflow → compiled SQL → run → widget → dashboard. Everything you just watched is a row in a table: the steps, the edges, the widget binding, and this tutorial. Take the canvas from here.',
        placement: 'center',
      },
    ],
  },

  {
    key: 'graph-to-sql',
    title: 'How a graph becomes one statement',
    subtitle: 'Four minutes on the compiler — what each step emits, and why the column list is tracked through the chain.',
    est_seconds: 110,
    steps: [
      {
        id: 'open',
        title: 'A workflow already built',
        body: 'Pipeline by stage: read every loan, drop the ones on hold, group by stage, order by the process rather than the alphabet.',
        target: '[data-tour="canvas"]',
        action: { do: 'command', name: 'app.navigate', args: { to: '/studio/pipeline-by-stage' } },
        waitFor: '[data-tour="node-n1"]',
        settle: 1500,
      },
      {
        id: 'plan',
        title: 'The plan',
        body: 'Each step, what it did, and the columns the rows carry once it has run. This is the compiler explaining itself — the same structure it used to build the statement.',
        target: '[data-tour="sql-panel"]',
        action: { do: 'command', name: 'studio.setTab', args: { tab: 'plan' } },
        settle: 2400,
      },
      {
        id: 'cte-1',
        title: 'Step one becomes s1',
        body: 'The Source emits the relation and the role scope, and nothing else. The scope conditions compile through exactly the same renderer a Filter step uses, so "what a condition means" is written down once.',
        target: '[data-tour="plan-step-n1"]',
        action: { do: 'command', name: 'studio.selectNode', args: { key: 'n1' } },
        settle: 2200,
      },
      {
        id: 'cte-2',
        title: 'Every step after it reads the one before',
        body: 's2 selects from s1. That is the whole composition rule — which is why the statement reads top to bottom in the same order the canvas does.',
        target: '[data-tour="plan-step-n2"]',
        action: { do: 'command', name: 'studio.selectNode', args: { key: 'n2' } },
        settle: 2300,
      },
      {
        id: 'cte-3',
        title: 'Where the columns change',
        body: 'The Aggregate is the one step here that reshapes the rows. Look at the column list before and after: thirty-three columns become four. Everything downstream is type-checked against the four.',
        target: '[data-tour="plan-step-n3"]',
        action: { do: 'command', name: 'studio.selectNode', args: { key: 'n3' } },
        settle: 2600,
      },
      {
        id: 'ordinal',
        title: 'Why stage_ordinal is in the group',
        body: 'Sorting by <code>stage</code> would put "Approved / Closing" first and "Processing" in the middle — alphabetical, and wrong. Grouping by the ordinal as well carries the process order through the Aggregate so the Sort has something true to use.',
        target: '[data-tour="plan-step-n4"]',
        action: { do: 'command', name: 'studio.selectNode', args: { key: 'n4' } },
        settle: 2600,
      },
      {
        id: 'sql',
        title: 'All of it, as one statement',
        body: 'Five CTEs and a final select with a hard row cap. Every value is a bind parameter; every identifier was checked against the column list the compiler was carrying when it emitted that line.',
        target: '[data-tour="sql-panel"]',
        action: { do: 'command', name: 'studio.setTab', args: { tab: 'sql' } },
        settle: 2800,
      },
      {
        id: 'break-it',
        title: 'What happens when it is wrong',
        body: 'This asks the Sort to order by a column the Aggregate threw away. The compiler refuses before anything reaches the database, names the step, and lists what the rows actually carry there.',
        target: '[data-tour="error-banner"]',
        action: { do: 'command', name: 'studio.demoBadSort' },
        settle: 3200,
      },
      {
        id: 'restore',
        title: 'Put it back',
        body: 'Nothing was saved while it was broken — a workflow that does not compile cannot be published, so a dashboard can never be bound to one.',
        target: '[data-tour="canvas"]',
        action: { do: 'command', name: 'studio.undoBadSort' },
        settle: 1600,
      },
    ],
  },
];
