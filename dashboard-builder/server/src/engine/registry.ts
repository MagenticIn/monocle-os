/* ============================================================================
   The node registry.

   Seven node types, described once. The server compiles from these definitions
   and the client renders its palette and its inspector from the same list,
   fetched at /api/node-types. Adding an eighth node type means adding an entry
   here and a case in the compiler — there is no third place, and in particular
   no copy of this list in the React app to fall out of step.
   ============================================================================ */
import { OPERATORS, AGGREGATES, DATE_UNITS, ARITHMETIC_OPS } from './guard.ts';

export type NodeType = 'source' | 'filter' | 'derive' | 'aggregate' | 'sort' | 'limit' | 'output';

export interface NodeTypeDef {
  type: NodeType;
  label: string;
  /** one line, shown under the name in the palette */
  blurb: string;
  /** what it does to the rows, in the tense the canvas reads in */
  effect: string;
  inputs: 0 | 1;
  outputs: 0 | 1;
  /** whether the step can change which columns exist downstream */
  reshapes: boolean;
  accent: 'source' | 'shape' | 'reduce' | 'order' | 'output';
  defaultConfig: Record<string, unknown>;
}

export const NODE_TYPES: NodeTypeDef[] = [
  {
    type: 'source',
    label: 'Source',
    blurb: 'The relation every other step reads from',
    effect: 'reads every row the role is allowed to see',
    inputs: 0, outputs: 1, reshapes: true, accent: 'source',
    defaultConfig: {},
  },
  {
    type: 'filter',
    label: 'Filter',
    blurb: 'Keep the rows that match',
    effect: 'drops rows',
    inputs: 1, outputs: 1, reshapes: false, accent: 'shape',
    defaultConfig: { combinator: 'and', conditions: [] },
  },
  {
    type: 'derive',
    label: 'Derive',
    blurb: 'Add a column computed from the others',
    effect: 'adds one column',
    inputs: 1, outputs: 1, reshapes: true, accent: 'shape',
    defaultConfig: { as: 'new_column', kind: 'date_trunc', column: null, unit: 'month' },
  },
  {
    type: 'aggregate',
    label: 'Aggregate',
    blurb: 'Group the rows and measure each group',
    effect: 'replaces the columns with the groups and the measures',
    inputs: 1, outputs: 1, reshapes: true, accent: 'reduce',
    defaultConfig: { groupBy: [], measures: [{ fn: 'count', column: null, as: 'rows' }] },
  },
  {
    type: 'sort',
    label: 'Sort',
    blurb: 'Put the rows in an order',
    effect: 'orders rows',
    inputs: 1, outputs: 1, reshapes: false, accent: 'order',
    defaultConfig: { by: [] },
  },
  {
    type: 'limit',
    label: 'Limit',
    blurb: 'Take the first N',
    effect: 'caps the row count',
    inputs: 1, outputs: 1, reshapes: false, accent: 'order',
    defaultConfig: { count: 10 },
  },
  {
    type: 'output',
    label: 'Output',
    blurb: 'Where the workflow ends and a widget begins',
    effect: 'hands the rows to whatever is bound to this workflow',
    inputs: 1, outputs: 0, reshapes: false, accent: 'output',
    defaultConfig: { preview: 'table' },
  },
];

export const DERIVE_KINDS = [
  { kind: 'date_trunc',  label: 'Truncate a date',       blurb: 'Round a date down to a day, week, month, quarter or year', resultType: 'date'   },
  { kind: 'age_days',    label: 'Age in days',           blurb: 'How many days ago a date was',                             resultType: 'number' },
  { kind: 'bucket',      label: 'Bucket a number',       blurb: 'Sort a number into named bands',                           resultType: 'text'   },
  { kind: 'arithmetic',  label: 'Arithmetic',            blurb: 'Combine two columns, or a column and a number',            resultType: 'number' },
  { kind: 'case_map',    label: 'Relabel values',        blurb: 'Map values to labels, with a fallback',                    resultType: 'text'   },
] as const;

/** Everything the client needs to render the builder, in one payload. */
export function registryPayload() {
  return {
    nodeTypes: NODE_TYPES,
    deriveKinds: DERIVE_KINDS,
    dateUnits: DATE_UNITS,
    arithmeticOps: Object.entries(ARITHMETIC_OPS).map(([key, symbol]) => ({ key, symbol })),
    operators: Object.entries(OPERATORS).map(([key, o]) => ({ key, label: o.label, arity: o.arity, types: o.types })),
    aggregates: Object.entries(AGGREGATES).map(([key, a]) => ({
      key, label: a.label, needsColumn: a.needsColumn, types: a.types, resultType: a.resultType,
    })),
    widgetKinds: [
      { kind: 'kpi',    label: 'Stat tile', blurb: 'One number. The right answer when the story is a single value', needs: ['value'] },
      { kind: 'column', label: 'Columns',   blurb: 'Magnitude across a handful of named categories',                needs: ['x','y'] },
      { kind: 'bar',    label: 'Bars',      blurb: 'The same, when the labels are long',                            needs: ['x','y'] },
      { kind: 'line',   label: 'Line',      blurb: 'Change over time. Needs a date on the x axis',                  needs: ['x','y'] },
      { kind: 'donut',  label: 'Donut',     blurb: 'Part-to-whole at a glance. Six segments at most',               needs: ['x','y'] },
      { kind: 'table',  label: 'Table',     blurb: 'Every column, every row. The twin every chart should have',     needs: [] },
    ],
  };
}
