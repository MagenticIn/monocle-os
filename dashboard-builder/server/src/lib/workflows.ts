/* Loading, mutating and running a workflow. Every route that touches one goes
   through here, so the rules about chain shape live in one place. */
import { sql, readOnlyQuery } from './db.ts';
import { columnsOf } from './introspect.ts';
import { compileWorkflow, type Compiled, type Datasource, type WorkflowNode, type WorkflowEdge } from '../engine/compile.ts';
import { NODE_TYPES } from '../engine/registry.ts';
import { CompileError } from '../engine/guard.ts';

export interface HydratedWorkflow {
  id: number;
  key: string;
  name: string;
  description: string | null;
  datasource_key: string;
  state: string;
  version: number;
  updated_at: string;
  datasource: Datasource & { description: string | null };
  columns: Awaited<ReturnType<typeof columnsOf>>;
  nodes: (WorkflowNode & { pos_x: number; pos_y: number })[];
  edges: WorkflowEdge[];
}

export async function loadWorkflow(key: string): Promise<HydratedWorkflow | null> {
  const [wf] = await sql<any[]>`
    select w.*, d.label as ds_label, d.schema_name, d.relation_name,
           d.description as ds_description, d.row_scopes
    from builder.workflows w
    join builder.datasources d on d.key = w.datasource_key
    where w.key = ${key}`;
  if (!wf) return null;

  const [nodes, edges, columns] = await Promise.all([
    sql<any[]>`select key, type, label, config, pos_x, pos_y
               from builder.workflow_nodes where workflow_id = ${wf.id} order by pos_x, id`,
    sql<any[]>`select from_key, to_key from builder.workflow_edges where workflow_id = ${wf.id}`,
    columnsOf(wf.schema_name, wf.relation_name),
  ]);

  return {
    id: wf.id, key: wf.key, name: wf.name, description: wf.description,
    datasource_key: wf.datasource_key, state: wf.state, version: wf.version,
    updated_at: wf.updated_at,
    datasource: {
      key: wf.datasource_key, label: wf.ds_label, schema_name: wf.schema_name,
      relation_name: wf.relation_name, description: wf.ds_description, row_scopes: wf.row_scopes,
    },
    columns, nodes, edges,
  };
}

export function compile(wf: HydratedWorkflow, role: string): Compiled {
  return compileWorkflow({
    datasource: wf.datasource, columns: wf.columns,
    nodes: wf.nodes, edges: wf.edges, role,
  });
}

export interface RunResult {
  ok: boolean;
  rows?: Record<string, unknown>[];
  columns?: { name: string; type: string }[];
  sql?: string;
  params?: unknown[];
  plan?: Compiled['plan'];
  scope?: Compiled['scope'];
  unreachable?: string[];
  ms?: number;
  error?: { message: string; nodeKey?: string };
}

export interface RunRecord {
  workflow_key: string; status: 'ok' | 'error'; role: string;
  compiled_sql: string | null; params: unknown[];
  row_count: number | null; duration_ms: number; error: string | null;
}

/**
 * Compile, run, and record the attempt either way.
 *
 * `collect` is for the dashboard: seven widgets firing seven separate log
 * inserts meant seven more connections on the write pool, contending for the
 * same pooler slots as the reads they were describing. Hand in an array and
 * the records come back to be written in one statement instead.
 */
export async function runWorkflow(
  wf: HydratedWorkflow, role: string, collect?: RunRecord[],
): Promise<RunResult> {
  const started = Date.now();
  let compiled: Compiled | null = null;
  try {
    compiled = compile(wf, role);
    const rows = await readOnlyQuery(compiled.sql, compiled.params);
    const ms = Date.now() - started;
    record(wf.key, role, 'ok', compiled, rows.length, ms, null, collect);
    return {
      ok: true, rows,
      columns: compiled.columns.map((c) => ({ name: c.name, type: c.type })),
      sql: compiled.sql, params: compiled.params, plan: compiled.plan,
      scope: compiled.scope, unreachable: compiled.unreachable, ms,
    };
  } catch (e: any) {
    const ms = Date.now() - started;
    const message = e instanceof CompileError ? e.message : String(e?.message ?? e);
    record(wf.key, role, 'error', compiled, null, ms, message, collect);
    return {
      ok: false,
      error: { message, nodeKey: e instanceof CompileError ? e.nodeKey : undefined },
      sql: compiled?.sql, params: compiled?.params,
      plan: compiled?.plan ?? (e instanceof CompileError ? (e.plan as any) : undefined),
      scope: compiled?.scope, ms,
    };
  }
}

function record(
  key: string, role: string, status: 'ok' | 'error',
  compiled: Compiled | null, rowCount: number | null, ms: number, error: string | null,
  collect?: RunRecord[],
) {
  const row: RunRecord = {
    workflow_key: key, status, role,
    compiled_sql: compiled?.sql ?? null,
    params: compiled?.params ?? [],
    row_count: rowCount, duration_ms: ms, error,
  };
  if (collect) { collect.push(row); return; }
  void writeRuns([row]);
}

/** One statement, however many runs. The log is an aid, never a reason to
    fail or delay the request it describes. */
export async function writeRuns(rows: RunRecord[]) {
  if (!rows.length) return;
  try {
    // params is a jsonb column; postgres.js needs to be told, or it serialises
    // the JS array as a Postgres array and the insert fails on type.
    const payload = rows.map((r) => ({ ...r, params: sql.json(r.params as never) }));
    await sql`insert into builder.workflow_runs ${sql(payload,
      'workflow_key', 'status', 'role', 'compiled_sql', 'params', 'row_count', 'duration_ms', 'error')}`;
  } catch {
    // Deliberately swallowed.
  }
}

/* ── structural edits ─────────────────────────────────────────────────── */

/** Walk the chain from the source, so an insert knows where the end is. */
export function chainOrder(nodes: HydratedWorkflow['nodes'], edges: WorkflowEdge[]): string[] {
  const next = new Map(edges.map((e) => [e.from_key, e.to_key]));
  const source = nodes.find((n) => n.type === 'source');
  if (!source) return nodes.map((n) => n.key);
  const order: string[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined = source.key;
  while (cursor && !seen.has(cursor)) { seen.add(cursor); order.push(cursor); cursor = next.get(cursor); }
  for (const n of nodes) if (!seen.has(n.key)) order.push(n.key);
  return order;
}

/**
 * Append a step to the chain — before the Output if there is one, so clicking
 * a palette entry does the thing you meant rather than orphaning the terminal.
 */
export async function addNode(wf: HydratedWorkflow, type: string, config?: Record<string, unknown>, label?: string) {
  const def = NODE_TYPES.find((t) => t.type === type);
  if (!def) throw new CompileError(`"${type}" is not a node type`);
  if (type === 'source') throw new CompileError('a workflow reads from one relation, and it already has a Source');

  const order = chainOrder(wf.nodes, wf.edges);
  const byKey = new Map(wf.nodes.map((n) => [n.key, n]));
  const outputAt = order.findIndex((k) => byKey.get(k)?.type === 'output');
  const insertAfter = outputAt > 0 ? order[outputAt - 1] : order[order.length - 1];
  const insertBefore = outputAt > 0 ? order[outputAt] : null;

  const used = new Set(wf.nodes.map((n) => n.key));
  let i = wf.nodes.length + 1;
  while (used.has(`n${i}`)) i++;
  const key = `n${i}`;

  const anchor = byKey.get(insertAfter);
  const pos_x = (anchor?.pos_x ?? 60) + 250;
  const pos_y = anchor?.pos_y ?? 140;

  await sql.begin(async (tx) => {
    await tx`insert into builder.workflow_nodes ${tx({
      workflow_id: wf.id, key, type, label: label ?? def.label,
      config: (config ?? def.defaultConfig) as never, pos_x, pos_y,
    }, 'workflow_id', 'key', 'type', 'label', 'config', 'pos_x', 'pos_y')}`;

    if (insertBefore) {
      await tx`delete from builder.workflow_edges
               where workflow_id = ${wf.id} and from_key = ${insertAfter} and to_key = ${insertBefore}`;
      await tx`insert into builder.workflow_edges ${tx({ workflow_id: wf.id, from_key: key, to_key: insertBefore },
        'workflow_id', 'from_key', 'to_key')}`;
      // Shift the Output (and anything past it) right, so nothing overlaps.
      await tx`update builder.workflow_nodes set pos_x = pos_x + 250
               where workflow_id = ${wf.id} and pos_x >= ${pos_x} and key <> ${key}`;
    }
    if (insertAfter) {
      await tx`insert into builder.workflow_edges ${tx({ workflow_id: wf.id, from_key: insertAfter, to_key: key },
        'workflow_id', 'from_key', 'to_key')} on conflict do nothing`;
    }
    await tx`update builder.workflows set updated_at = now(), version = version + 1 where id = ${wf.id}`;
  });

  return key;
}

/** Remove a step and heal the chain around it. */
export async function removeNode(wf: HydratedWorkflow, key: string) {
  const node = wf.nodes.find((n) => n.key === key);
  if (!node) throw new CompileError(`no step called "${key}"`);
  if (node.type === 'source') throw new CompileError('the Source cannot be removed — every chain starts at the data');

  const before = wf.edges.find((e) => e.to_key === key)?.from_key;
  const after = wf.edges.find((e) => e.from_key === key)?.to_key;

  await sql.begin(async (tx) => {
    await tx`delete from builder.workflow_nodes where workflow_id = ${wf.id} and key = ${key}`;
    if (before && after) {
      await tx`insert into builder.workflow_edges ${tx({ workflow_id: wf.id, from_key: before, to_key: after },
        'workflow_id', 'from_key', 'to_key')} on conflict do nothing`;
    }
    await tx`update builder.workflows set updated_at = now(), version = version + 1 where id = ${wf.id}`;
  });
}

/* ── batched loading ──────────────────────────────────────────────────────
   A dashboard with seven widgets over seven workflows was issuing three
   queries per widget just to find out what the workflows were. This fetches
   all of them in three queries total, whatever the widget count. */
export async function loadWorkflowsByKeys(keys: string[]): Promise<Map<string, HydratedWorkflow>> {
  const out = new Map<string, HydratedWorkflow>();
  const unique = [...new Set(keys)];
  if (!unique.length) return out;

  const wfs = await sql<any[]>`
    select w.*, d.label as ds_label, d.schema_name, d.relation_name,
           d.description as ds_description, d.row_scopes
    from builder.workflows w
    join builder.datasources d on d.key = w.datasource_key
    where w.key = any(${unique})`;
  if (!wfs.length) return out;

  const ids = wfs.map((w) => w.id);
  const [nodes, edges] = await Promise.all([
    sql<any[]>`select workflow_id, key, type, label, config, pos_x, pos_y
               from builder.workflow_nodes where workflow_id = any(${ids}) order by pos_x, id`,
    sql<any[]>`select workflow_id, from_key, to_key
               from builder.workflow_edges where workflow_id = any(${ids})`,
  ]);

  // Distinct relations only — and columnsOf caches, so a second dashboard on
  // the same datasource costs nothing.
  const relations = [...new Map(wfs.map((w) => [`${w.schema_name}.${w.relation_name}`, w])).values()];
  const columnsBy = new Map<string, Awaited<ReturnType<typeof columnsOf>>>();
  await Promise.all(relations.map(async (w) => {
    columnsBy.set(`${w.schema_name}.${w.relation_name}`, await columnsOf(w.schema_name, w.relation_name));
  }));

  for (const wf of wfs) {
    out.set(wf.key, {
      id: wf.id, key: wf.key, name: wf.name, description: wf.description,
      datasource_key: wf.datasource_key, state: wf.state, version: wf.version,
      updated_at: wf.updated_at,
      datasource: {
        key: wf.datasource_key, label: wf.ds_label, schema_name: wf.schema_name,
        relation_name: wf.relation_name, description: wf.ds_description, row_scopes: wf.row_scopes,
      },
      columns: columnsBy.get(`${wf.schema_name}.${wf.relation_name}`)!,
      nodes: nodes.filter((n) => n.workflow_id === wf.id),
      edges: edges.filter((e) => e.workflow_id === wf.id),
    });
  }
  return out;
}

/* ── loading a whole dashboard in one round trip ──────────────────────────
   Fetching the widgets, then the workflows they name, then those workflows'
   nodes and edges is three round trips that wait on each other — and at
   ~280ms each that was most of what a dashboard took to draw, before a single
   widget had run.

   None of the three actually depends on the previous one's *result*, only on
   its keys, and a subquery expresses that as well as a round trip does. So
   all four statements go at once and the whole load costs one round trip
   instead of three. */
export async function loadDashboardWorkflows(dashboardKey: string) {
  const inDashboard = sql`(
    select w.workflow_key from builder.widgets w
    join builder.dashboards d on d.id = w.dashboard_id
    where d.key = ${dashboardKey})`;

  const [wfs, nodes, edges] = await Promise.all([
    sql<any[]>`
      select w.*, d.label as ds_label, d.schema_name, d.relation_name,
             d.description as ds_description, d.row_scopes
      from builder.workflows w
      join builder.datasources d on d.key = w.datasource_key
      where w.key in ${inDashboard}`,
    sql<any[]>`
      select n.workflow_id, n.key, n.type, n.label, n.config, n.pos_x, n.pos_y
      from builder.workflow_nodes n
      join builder.workflows w on w.id = n.workflow_id
      where w.key in ${inDashboard}
      order by n.pos_x, n.id`,
    sql<any[]>`
      select e.workflow_id, e.from_key, e.to_key
      from builder.workflow_edges e
      join builder.workflows w on w.id = e.workflow_id
      where w.key in ${inDashboard}`,
  ]);

  const out = new Map<string, HydratedWorkflow>();
  // Columns are primed at boot and cached, so this resolves without a query.
  await Promise.all(wfs.map(async (wf) => {
    out.set(wf.key, {
      id: wf.id, key: wf.key, name: wf.name, description: wf.description,
      datasource_key: wf.datasource_key, state: wf.state, version: wf.version,
      updated_at: wf.updated_at,
      datasource: {
        key: wf.datasource_key, label: wf.ds_label, schema_name: wf.schema_name,
        relation_name: wf.relation_name, description: wf.ds_description, row_scopes: wf.row_scopes,
      },
      columns: await columnsOf(wf.schema_name, wf.relation_name),
      nodes: nodes.filter((n) => n.workflow_id === wf.id),
      edges: edges.filter((e) => e.workflow_id === wf.id),
    });
  }));
  return out;
}
