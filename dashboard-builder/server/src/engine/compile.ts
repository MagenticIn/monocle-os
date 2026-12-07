/* ============================================================================
   The compiler — a graph of nodes becomes one SQL statement.

   Each step in the chain becomes a CTE that reads from the one before it, so
   the statement reads top to bottom in the same order the canvas does. Two
   properties this buys, and both of them are the point of the exercise:

   1. The database does the work. A dashboard is not a table pulled into the
      browser and filtered there; the filter, the grouping and the ordering are
      all in the statement, so a widget over a million rows returns the same
      handful of rows a widget over a thousand does.

   2. The columns are tracked through the chain. After an Aggregate the rows no
      longer carry what they carried before, so a Sort placed after it can only
      name a group or a measure. That is checked at compile time and reported
      against the node that got it wrong — not discovered as a database error
      with no idea which box on the canvas caused it.
   ============================================================================ */
import {
  CompileError, OPERATORS, AGGREGATES, MAX_ROWS,
  col, typeOf, classify, safeRelationPart, sortDirection, dateUnit,
  ARITHMETIC_OPS,
  type Column, type ColumnType, type Bind,
} from './guard.ts';
import type { NodeType } from './registry.ts';

export interface WorkflowNode {
  key: string;
  type: NodeType;
  label: string | null;
  config: Record<string, any>;
}
export interface WorkflowEdge { from_key: string; to_key: string }

export interface Datasource {
  key: string;
  label: string;
  schema_name: string;
  relation_name: string;
  row_scopes: Record<string, { label: string; conditions: Condition[] }>;
}

export interface Condition { column: string; op: string; values?: unknown[]; value?: unknown }

export interface PlanStep {
  nodeKey: string;
  type: NodeType;
  label: string;
  cte: string;
  sql: string;
  note: string;
  columnsAfter: Column[];
}

export interface Compiled {
  sql: string;
  params: unknown[];
  plan: PlanStep[];
  columns: Column[];
  unreachable: string[];
  scope: { role: string; label: string; conditions: Condition[] };
}

/* ── aliases ──────────────────────────────────────────────────────────────
   A user types the name of a derived column or a measure, so it is shaped
   into a legal identifier here rather than rejected. The sanitised name is
   what goes into the carried schema, so downstream steps and the compiled
   statement always agree on what the column is called. */
export function safeAlias(raw: unknown, fallback: string): string {
  const base = String(raw ?? '').trim().toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
  const ok = /^[a-z_][a-z0-9_]*$/.test(base) ? base : `_${base}`;
  return base ? ok : fallback;
}

/* ── conditions ───────────────────────────────────────────────────────────
   One renderer, used by the Filter node and by the role scope alike, so
   "what a condition means" is written down exactly once. */
function renderConditions(
  schema: Column[], conditions: Condition[], combinator: string, bind: Bind, nodeKey?: string,
): string | null {
  const parts: string[] = [];
  for (const c of conditions ?? []) {
    const def = OPERATORS[c.op];
    if (!def) throw new CompileError(`"${c.op}" is not an operator the builder knows`, nodeKey);
    const lhs = col(schema, c.column, nodeKey);
    const t = typeOf(schema, c.column);
    if (!def.types.includes(t)) {
      throw new CompileError(`"${def.label}" cannot be applied to ${t} column "${c.column}"`, nodeKey);
    }
    const values = c.values ?? (c.value === undefined ? [] : [c.value]);
    if (values.length < def.arity) {
      throw new CompileError(`"${def.label}" on "${c.column}" needs ${def.arity} value${def.arity === 1 ? '' : 's'}`, nodeKey);
    }
    parts.push(def.render(lhs, values, bind));
  }
  if (!parts.length) return null;
  const glue = combinator === 'or' ? ' or ' : ' and ';
  return parts.length === 1 ? parts[0] : `(${parts.join(glue)})`;
}

/* ── derived columns ──────────────────────────────────────────────────── */
function renderDerive(schema: Column[], cfg: any, bind: Bind, nodeKey: string): { expr: string; type: ColumnType; note: string } {
  const kind = String(cfg.kind ?? 'date_trunc');

  if (kind === 'date_trunc') {
    const c = col(schema, cfg.column, nodeKey);
    // `unit` is checked against a five-element list, so the literal in the
    // statement can only ever be one of those five strings.
    const u = dateUnit(cfg.unit);
    return { expr: `date_trunc('${u}', ${c})::date`, type: 'date', note: `rounds ${cfg.column} down to the ${u}` };
  }

  if (kind === 'age_days') {
    const c = col(schema, cfg.column, nodeKey);
    if (typeOf(schema, cfg.column) !== 'date') throw new CompileError(`"${cfg.column}" is not a date, so it has no age`, nodeKey);
    return { expr: `(current_date - ${c})::int`, type: 'number', note: `days between ${cfg.column} and today` };
  }

  if (kind === 'bucket') {
    const c = col(schema, cfg.column, nodeKey);
    if (typeOf(schema, cfg.column) !== 'number') throw new CompileError(`bucketing needs a number; "${cfg.column}" is not one`, nodeKey);
    const breaks: number[] = (cfg.breaks ?? []).map(Number).filter((n: number) => Number.isFinite(n));
    const labels: string[] = cfg.labels ?? [];
    if (!breaks.length) throw new CompileError('a bucket needs at least one break point', nodeKey);
    if (labels.length !== breaks.length + 1) {
      throw new CompileError(`${breaks.length} break points need ${breaks.length + 1} labels; got ${labels.length}`, nodeKey);
    }
    const whens = breaks.map((b, i) => `    when ${c} < ${bind(b)} then ${bind(labels[i])}`);
    return {
      expr: `case\n${whens.join('\n')}\n    else ${bind(labels[labels.length - 1])}\n  end`,
      type: 'text',
      note: `sorts ${cfg.column} into ${labels.length} bands`,
    };
  }

  if (kind === 'arithmetic') {
    const operand = (o: any): string => {
      if (o?.kind === 'value') {
        const n = Number(o.value);
        if (!Number.isFinite(n)) throw new CompileError('an arithmetic value must be a number', nodeKey);
        return bind(n);
      }
      const c = col(schema, o?.name, nodeKey);
      if (typeOf(schema, o.name) !== 'number') throw new CompileError(`"${o.name}" is not a number`, nodeKey);
      return c;
    };
    const symbol = ARITHMETIC_OPS[String(cfg.op)];
    if (!symbol) throw new CompileError(`"${cfg.op}" is not one of add, subtract, multiply, divide`, nodeKey);
    const l = operand(cfg.left);
    const r = operand(cfg.right);
    // Division guards itself: a zero denominator yields null, never an error.
    const expr = symbol === '/' ? `(${l}::numeric / nullif(${r}, 0))` : `(${l} ${symbol} ${r})`;
    return { expr, type: 'number', note: `${cfg.left?.name ?? cfg.left?.value} ${symbol} ${cfg.right?.name ?? cfg.right?.value}` };
  }

  if (kind === 'case_map') {
    const c = col(schema, cfg.column, nodeKey);
    const map: { when: unknown; then: string }[] = cfg.map ?? [];
    if (!map.length) throw new CompileError('a relabel needs at least one mapping', nodeKey);
    const whens = map.map((m) => `    when ${c} = ${bind(m.when)} then ${bind(m.then)}`);
    return {
      expr: `case\n${whens.join('\n')}\n    else ${bind(cfg.else ?? 'Other')}\n  end`,
      type: 'text',
      note: `relabels ${map.length} value${map.length === 1 ? '' : 's'} of ${cfg.column}`,
    };
  }

  throw new CompileError(`"${kind}" is not a derived-column kind the builder knows`, nodeKey);
}

/* ── the graph ────────────────────────────────────────────────────────────
   Every node takes at most one input and feeds at most one output, so a valid
   workflow is a chain. Anything else is rejected here with the reason, rather
   than producing a statement that silently drops a branch. */
function orderChain(nodes: WorkflowNode[], edges: WorkflowEdge[]): { chain: WorkflowNode[]; unreachable: string[] } {
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  for (const e of edges) {
    if (!byKey.has(e.from_key) || !byKey.has(e.to_key)) {
      throw new CompileError(`an edge points at a node that is not on the canvas (${e.from_key} → ${e.to_key})`);
    }
  }

  const sources = nodes.filter((n) => n.type === 'source');
  if (sources.length === 0) throw new CompileError('this workflow has no Source. Add one — every chain starts at the data');
  if (sources.length > 1) throw new CompileError(`this workflow has ${sources.length} Sources. A workflow reads from one relation`);

  const outgoing = new Map<string, string[]>();
  const incoming = new Map<string, string[]>();
  for (const e of edges) {
    outgoing.set(e.from_key, [...(outgoing.get(e.from_key) ?? []), e.to_key]);
    incoming.set(e.to_key, [...(incoming.get(e.to_key) ?? []), e.from_key]);
  }
  for (const [key, outs] of outgoing) {
    if (outs.length > 1) throw new CompileError(`"${byKey.get(key)?.label ?? key}" feeds ${outs.length} steps. A workflow is a single chain`, key);
  }
  for (const [key, ins] of incoming) {
    if (ins.length > 1) throw new CompileError(`"${byKey.get(key)?.label ?? key}" is fed by ${ins.length} steps. A workflow is a single chain`, key);
  }

  const chain: WorkflowNode[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined = sources[0].key;
  while (cursor) {
    if (seen.has(cursor)) throw new CompileError('these steps loop back on themselves', cursor);
    seen.add(cursor);
    chain.push(byKey.get(cursor)!);
    cursor = outgoing.get(cursor)?.[0];
  }

  const unreachable = nodes.filter((n) => !seen.has(n.key)).map((n) => n.key);
  const last = chain[chain.length - 1];
  if (last.type !== 'output') {
    throw new CompileError(
      unreachable.length
        ? `the chain stops at "${last.label ?? last.key}" and never reaches an Output — ${unreachable.length} step${unreachable.length === 1 ? ' is' : 's are'} not connected`
        : `the chain stops at "${last.label ?? last.key}". Add an Output so the rows have somewhere to go`,
      last.key,
    );
  }
  if (chain.filter((n) => n.type === 'output').length > 1) throw new CompileError('a workflow ends at one Output');

  return { chain, unreachable };
}

/* ── the compiler ─────────────────────────────────────────────────────── */
export function compileWorkflow(opts: {
  datasource: Datasource;
  columns: Column[];
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  role: string;
}): Compiled {
  const { datasource, columns, nodes, edges, role } = opts;
  const { chain, unreachable } = orderChain(nodes, edges);

  const params: unknown[] = [];
  const bind: Bind = (value) => { params.push(value); return `$${params.length}`; };

  const scopeDef = datasource.row_scopes?.[role] ?? datasource.row_scopes?.['credit'] ?? { label: 'all rows', conditions: [] };

  const ctes: string[] = [];
  const plan: PlanStep[] = [];
  let schema: Column[] = columns;
  let prev = '';

  const build = (node: WorkflowNode, i: number) => {
    const cte = `s${i + 1}`;
    const cfg = node.config ?? {};
    let body = '';
    let note = '';

    switch (node.type) {
      case 'source': {
        const rel = `${safeRelationPart(datasource.schema_name, 'schema')}.${safeRelationPart(datasource.relation_name, 'relation')}`;
        const where = renderConditions(schema, scopeDef.conditions ?? [], 'and', bind, node.key);
        body = where
          ? `select *\n  from ${rel}\n  where ${where}`
          : `select *\n  from ${rel}`;
        note = where
          ? `every row of ${datasource.schema_name}.${datasource.relation_name} the "${role}" role may see — ${scopeDef.label}`
          : `every row of ${datasource.schema_name}.${datasource.relation_name} — ${scopeDef.label}`;
        break;
      }

      case 'filter': {
        const where = renderConditions(schema, cfg.conditions ?? [], cfg.combinator ?? 'and', bind, node.key);
        body = where ? `select *\n  from ${prev}\n  where ${where}` : `select *\n  from ${prev}`;
        const n = (cfg.conditions ?? []).length;
        note = n ? `keeps rows matching ${n} condition${n === 1 ? '' : 's'}` : 'no conditions set — passes every row through';
        break;
      }

      case 'derive': {
        const alias = safeAlias(cfg.as, `derived_${i}`);
        if (schema.some((c) => c.name === alias)) throw new CompileError(`"${alias}" is already a column here. Give the derived column another name`, node.key);
        const d = renderDerive(schema, cfg, bind, node.key);
        body = `select *,\n    ${d.expr} as "${alias}"\n  from ${prev}`;
        schema = [...schema, { name: alias, type: d.type, sqlType: d.type }];
        note = `adds "${alias}" — ${d.note}`;
        break;
      }

      case 'aggregate': {
        const groupBy: string[] = cfg.groupBy ?? [];
        const measures: any[] = cfg.measures ?? [];
        if (!measures.length) throw new CompileError('an Aggregate needs at least one measure', node.key);

        const selects: string[] = [];
        const next: Column[] = [];
        const groupRefs: string[] = [];

        for (const g of groupBy) {
          const q = col(schema, g, node.key);
          selects.push(`    ${q}`);
          groupRefs.push(q);
          next.push({ name: g, type: typeOf(schema, g), sqlType: typeOf(schema, g) });
        }
        for (const [mi, m] of measures.entries()) {
          const def = AGGREGATES[m.fn];
          if (!def) throw new CompileError(`"${m.fn}" is not a measure the builder knows`, node.key);
          let quoted = '';
          if (def.needsColumn) {
            quoted = col(schema, m.column, node.key);
            const t = typeOf(schema, m.column);
            if (!def.types.includes(t)) throw new CompileError(`"${def.label}" cannot be taken over ${t} column "${m.column}"`, node.key);
          }
          const alias = safeAlias(m.as, `${m.fn}_${mi + 1}`);
          if (next.some((c) => c.name === alias)) throw new CompileError(`two columns here are both called "${alias}"`, node.key);
          selects.push(`    ${def.render(quoted)} as "${alias}"`);
          next.push({ name: alias, type: def.resultType, sqlType: def.resultType });
        }

        body = `select\n${selects.join(',\n')}\n  from ${prev}` + (groupRefs.length ? `\n  group by ${groupRefs.join(', ')}` : '');
        schema = next;
        note = groupBy.length
          ? `one row per ${groupBy.join(' × ')}, with ${measures.length} measure${measures.length === 1 ? '' : 's'}`
          : `collapses everything to one row with ${measures.length} measure${measures.length === 1 ? '' : 's'}`;
        break;
      }

      case 'sort': {
        const by: any[] = cfg.by ?? [];
        if (!by.length) { body = `select *\n  from ${prev}`; note = 'no sort set — leaves the order alone'; break; }
        const terms = by.map((s) => `${col(schema, s.column, node.key)} ${sortDirection(s.dir)} nulls last`);
        body = `select *\n  from ${prev}\n  order by ${terms.join(', ')}`;
        note = `orders by ${by.map((s) => `${s.column} ${s.dir}`).join(', ')}`;
        break;
      }

      case 'limit': {
        // A validated integer, so it can be written into the statement.
        const n = Math.min(Math.max(1, Math.floor(Number(cfg.count) || 10)), MAX_ROWS);
        body = `select *\n  from ${prev}\n  limit ${n}`;
        note = `takes the first ${n} row${n === 1 ? '' : 's'}`;
        break;
      }

      case 'output': {
        body = `select *\n  from ${prev}`;
        note = `hands ${schema.length} column${schema.length === 1 ? '' : 's'} to whatever is bound to this workflow`;
        break;
      }

      default:
        throw new CompileError(`"${node.type}" is not a node type the compiler knows`, node.key);
    }

    ctes.push(`${cte} as (\n  ${body}\n)`);
    plan.push({
      nodeKey: node.key, type: node.type, label: node.label ?? node.type,
      cte, sql: body, note, columnsAfter: schema.map((c) => ({ ...c })),
    });
    prev = cte;
  };

  for (const [i, node] of chain.entries()) {
    try {
      build(node, i);
    } catch (e) {
      if (e instanceof CompileError) e.plan = plan;
      throw e;
    }
  }

  const sql = `with ${ctes.join(',\n')}\nselect * from ${prev}\nlimit ${MAX_ROWS}`;
  return { sql, params, plan, columns: schema, unreachable, scope: { role, label: scopeDef.label, conditions: scopeDef.conditions ?? [] } };
}

export { classify };
