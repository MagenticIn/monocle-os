/* The inspector — one editor per node type, all of them rendered from the
   server's registry rather than from a list kept here.

   The column pickers offer what the rows carry *at that step*, which is the
   compiler's own answer read back off the plan. So a Sort placed after an
   Aggregate cannot even be pointed at a column the Aggregate discarded: the
   option is not in the list. The compiler still checks — the UI narrowing the
   choice is a convenience, never the enforcement. */
import { useMemo } from 'react';
import type { Column, Workflow, WorkflowNode } from '../lib/api';
import { useApp } from '../lib/app-context';
import { titleCase } from '../lib/format';

interface Props {
  workflow: Workflow;
  node: WorkflowNode;
  available: Column[];
  onChange: (config: Record<string, any>) => void;
  onRename: (label: string) => void;
}

export function Inspector(props: Props) {
  const { workflow, node, available, onRename } = props;
  return (
    <aside className="inspector" data-tour="inspector">
      <header className="inspector-head">
        <span className="pill">{node.type}</span>
        <input
          className="inspector-name"
          value={node.label ?? ''}
          onChange={(e) => onRename(e.target.value)}
          aria-label="Step name"
        />
      </header>

      <div className="inspector-body">
        {node.type === 'source'    && <SourceEditor workflow={workflow} available={available} />}
        {node.type === 'filter'    && <FilterEditor {...props} />}
        {node.type === 'derive'    && <DeriveEditor {...props} />}
        {node.type === 'aggregate' && <AggregateEditor {...props} />}
        {node.type === 'sort'      && <SortEditor {...props} />}
        {node.type === 'limit'     && <LimitEditor {...props} />}
        {node.type === 'output'    && <OutputEditor {...props} />}
      </div>

      <footer className="inspector-foot">
        <div className="muted">Columns available here</div>
        <div className="col-chips">
          {available.map((c) => (
            <span key={c.name} className={`col-chip t-${c.type}`} title={c.sqlType ?? c.type}>{c.name}</span>
          ))}
        </div>
      </footer>
    </aside>
  );
}

/* ── source ─────────────────────────────────────────────────────────────── */
function SourceEditor({ workflow, available }: { workflow: Workflow; available: Column[] }) {
  const { role, registry } = useApp();
  const scope = workflow.datasource.row_scopes?.[role];
  const roleLabel = registry.roles.find((r) => r.key === role)?.label ?? role;
  return (
    <>
      <Field label="Reads">
        <div className="readonly mono">{workflow.datasource.schema_name}.{workflow.datasource.relation_name}</div>
      </Field>
      <p className="hint">{workflow.datasource.description}</p>
      <Field label={`Row scope for ${roleLabel}`}>
        <div className="readonly">{scope?.label ?? 'all rows'}</div>
      </Field>
      {scope?.conditions?.length ? (
        <ul className="scope-conditions">
          {scope.conditions.map((c: any, i: number) => (
            <li key={i} className="mono">{c.column} {c.op} {JSON.stringify(c.value ?? c.values)}</li>
          ))}
        </ul>
      ) : (
        <p className="hint">No conditions — this role reads every row.</p>
      )}
      <p className="hint">
        The scope is a WHERE clause on the first step, so a row outside it is never fetched.
        Change the role in the top bar and watch the statement change.
      </p>
      <Field label={`${available.length} columns`}><span /></Field>
    </>
  );
}

/* ── filter ─────────────────────────────────────────────────────────────── */
function FilterEditor({ node, available, onChange }: Props) {
  const { registry } = useApp();
  const cfg = node.config ?? {};
  const conditions: any[] = cfg.conditions ?? [];

  const set = (i: number, patch: any) =>
    onChange({ ...cfg, conditions: conditions.map((c, j) => (j === i ? { ...c, ...patch } : c)) });

  const add = () => {
    const first = available[0];
    onChange({ ...cfg, conditions: [...conditions, { column: first?.name, op: 'eq', value: '' }] });
  };

  return (
    <>
      {conditions.length > 1 && (
        <Field label="Combine with">
          <select className="control" value={cfg.combinator ?? 'and'}
                  onChange={(e) => onChange({ ...cfg, combinator: e.target.value })}>
            <option value="and">all of these (AND)</option>
            <option value="or">any of these (OR)</option>
          </select>
        </Field>
      )}

      {conditions.map((c, i) => {
        const type = available.find((a) => a.name === c.column)?.type ?? 'text';
        const ops = registry.operators.filter((o) => o.types.includes(type));
        const op = registry.operators.find((o) => o.key === c.op);
        const values = c.values ?? (c.value === undefined ? [] : [c.value]);
        return (
          <div className="cond" key={i} data-tour={`condition-${i}`}>
            <select className="control" value={c.column ?? ''} onChange={(e) => set(i, { column: e.target.value, op: 'eq' })}>
              {available.map((a) => <option key={a.name} value={a.name}>{a.name}</option>)}
            </select>
            <select className="control" value={c.op} onChange={(e) => set(i, { op: e.target.value })}>
              {ops.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
            {/* The remove button sits on the first row beside the operator,
                so a two-value operator does not push it onto a line of its own. */}
            <button className="btn btn-ghost btn-sm cond-kill"
                    aria-label="Remove this condition"
                    onClick={() => onChange({ ...cfg, conditions: conditions.filter((_, j) => j !== i) })}>×</button>
            {op && op.arity > 0 && (
              <div className="cond-values">
                {Array.from({ length: op.arity }).map((_, vi) => (
                  <input key={vi} className="control" value={values[vi] ?? ''}
                         placeholder={c.op === 'in' || c.op === 'not_in' ? 'a, b, c' : 'value'}
                         onChange={(e) => {
                           const nv = [...values];
                           nv[vi] = type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value;
                           set(i, { values: nv, value: undefined });
                         }} />
                ))}
              </div>
            )}
          </div>
        );
      })}

      <button className="btn btn-sm" onClick={add} data-tour="add-condition">Add a condition</button>
      {!conditions.length && <p className="hint">With no conditions this step passes every row through.</p>}
    </>
  );
}

/* ── derive ─────────────────────────────────────────────────────────────── */
function DeriveEditor({ node, available, onChange }: Props) {
  const { registry } = useApp();
  const cfg = node.config ?? {};
  const kind = cfg.kind ?? 'date_trunc';
  const kindDef = registry.deriveKinds.find((k: any) => k.kind === kind);
  const dates = available.filter((a) => a.type === 'date');
  const numbers = available.filter((a) => a.type === 'number');

  return (
    <>
      <Field label="New column name">
        <input className="control" value={cfg.as ?? ''} onChange={(e) => onChange({ ...cfg, as: e.target.value })} />
      </Field>
      <Field label="How">
        <select className="control" value={kind} onChange={(e) => onChange({ ...cfg, kind: e.target.value })}>
          {registry.deriveKinds.map((k: any) => <option key={k.kind} value={k.kind}>{k.label}</option>)}
        </select>
      </Field>
      {kindDef && <p className="hint">{kindDef.blurb}</p>}

      {kind === 'date_trunc' && (
        <>
          <Field label="Date column">
            <ColumnSelect options={dates} value={cfg.column} onChange={(v) => onChange({ ...cfg, column: v })} />
          </Field>
          <Field label="Round down to">
            <select className="control" value={cfg.unit ?? 'month'} onChange={(e) => onChange({ ...cfg, unit: e.target.value })}>
              {registry.dateUnits.map((u: string) => <option key={u} value={u}>{u}</option>)}
            </select>
          </Field>
        </>
      )}

      {kind === 'age_days' && (
        <Field label="Date column">
          <ColumnSelect options={dates} value={cfg.column} onChange={(v) => onChange({ ...cfg, column: v })} />
        </Field>
      )}

      {kind === 'bucket' && (
        <>
          <Field label="Number column">
            <ColumnSelect options={numbers} value={cfg.column} onChange={(v) => onChange({ ...cfg, column: v })} />
          </Field>
          <Field label="Break points">
            <input className="control" value={(cfg.breaks ?? []).join(', ')}
                   placeholder="8, 22, 46"
                   onChange={(e) => onChange({ ...cfg, breaks: e.target.value.split(',').map((s) => Number(s.trim())).filter(Number.isFinite) })} />
          </Field>
          <Field label="Labels">
            <input className="control" value={(cfg.labels ?? []).join(', ')}
                   placeholder="low, middle, high, highest"
                   onChange={(e) => onChange({ ...cfg, labels: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })} />
          </Field>
          <p className="hint">
            {(cfg.breaks ?? []).length} break points need {(cfg.breaks ?? []).length + 1} labels.
            You have {(cfg.labels ?? []).length}.
          </p>
        </>
      )}

      {kind === 'arithmetic' && (
        <>
          <Operand label="Left" value={cfg.left} numbers={numbers} onChange={(v) => onChange({ ...cfg, left: v })} />
          <Field label="Operator">
            <select className="control" value={cfg.op ?? 'divide'} onChange={(e) => onChange({ ...cfg, op: e.target.value })}>
              {registry.arithmeticOps.map((o: any) => <option key={o.key} value={o.key}>{o.key} ({o.symbol})</option>)}
            </select>
          </Field>
          <Operand label="Right" value={cfg.right} numbers={numbers} onChange={(v) => onChange({ ...cfg, right: v })} />
          <p className="hint">Dividing by zero yields null rather than an error.</p>
        </>
      )}

      {kind === 'case_map' && (
        <>
          <Field label="Column">
            <ColumnSelect options={available} value={cfg.column} onChange={(v) => onChange({ ...cfg, column: v })} />
          </Field>
          {(cfg.map ?? []).map((m: any, i: number) => (
            <div className="cond" key={i}>
              <input className="control" placeholder="when" value={m.when ?? ''}
                     onChange={(e) => onChange({ ...cfg, map: cfg.map.map((x: any, j: number) => j === i ? { ...x, when: e.target.value } : x) })} />
              <input className="control" placeholder="show as" value={m.then ?? ''}
                     onChange={(e) => onChange({ ...cfg, map: cfg.map.map((x: any, j: number) => j === i ? { ...x, then: e.target.value } : x) })} />
              <button className="btn btn-ghost btn-sm"
                      onClick={() => onChange({ ...cfg, map: cfg.map.filter((_: any, j: number) => j !== i) })}>×</button>
            </div>
          ))}
          <button className="btn btn-sm" onClick={() => onChange({ ...cfg, map: [...(cfg.map ?? []), { when: '', then: '' }] })}>
            Add a mapping
          </button>
          <Field label="Everything else">
            <input className="control" value={cfg.else ?? 'Other'} onChange={(e) => onChange({ ...cfg, else: e.target.value })} />
          </Field>
        </>
      )}
    </>
  );
}

function Operand({ label, value, numbers, onChange }: { label: string; value: any; numbers: Column[]; onChange: (v: any) => void }) {
  const isValue = value?.kind === 'value';
  return (
    <Field label={label}>
      <div className="operand">
        <select className="control" value={isValue ? 'value' : 'column'}
                onChange={(e) => onChange(e.target.value === 'value' ? { kind: 'value', value: 0 } : { kind: 'column', name: numbers[0]?.name })}>
          <option value="column">a column</option>
          <option value="value">a number</option>
        </select>
        {isValue ? (
          <input className="control" type="number" value={value?.value ?? 0}
                 onChange={(e) => onChange({ kind: 'value', value: Number(e.target.value) })} />
        ) : (
          <ColumnSelect options={numbers} value={value?.name} onChange={(v) => onChange({ kind: 'column', name: v })} />
        )}
      </div>
    </Field>
  );
}

/* ── aggregate ──────────────────────────────────────────────────────────── */
function AggregateEditor({ node, available, onChange }: Props) {
  const { registry } = useApp();
  const cfg = node.config ?? {};
  const groupBy: string[] = cfg.groupBy ?? [];
  const measures: any[] = cfg.measures ?? [];

  const toggleGroup = (name: string) =>
    onChange({ ...cfg, groupBy: groupBy.includes(name) ? groupBy.filter((g) => g !== name) : [...groupBy, name] });

  const setMeasure = (i: number, patch: any) =>
    onChange({ ...cfg, measures: measures.map((m, j) => (j === i ? { ...m, ...patch } : m)) });

  return (
    <>
      <Field label="Group by" hint="No groups collapses everything to one row.">
        <div className="chip-picker" data-tour="agg-groupby">
          {available.map((a) => (
            <button key={a.name}
                    className={`chip ${groupBy.includes(a.name) ? 'on' : ''}`}
                    onClick={() => toggleGroup(a.name)}>{a.name}</button>
          ))}
        </div>
      </Field>

      <Field label="Measures">
        <span />
      </Field>
      {measures.map((m, i) => {
        const def = registry.aggregates.find((a) => a.key === m.fn);
        const candidates = available.filter((a) => def?.types.includes(a.type));
        return (
          <div className="measure" key={i}>
            <select className="control" value={m.fn} onChange={(e) => {
              const next = registry.aggregates.find((a) => a.key === e.target.value);
              setMeasure(i, { fn: e.target.value, column: next?.needsColumn ? (m.column ?? available.find((a) => next.types.includes(a.type))?.name) : null });
            }}>
              {registry.aggregates.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
            </select>
            {def?.needsColumn && (
              <ColumnSelect options={candidates} value={m.column} onChange={(v) => setMeasure(i, { column: v })} />
            )}
            <input className="control" value={m.as ?? ''} placeholder="called"
                   onChange={(e) => setMeasure(i, { as: e.target.value })} />
            {measures.length > 1 && (
              <button className="btn btn-ghost btn-sm"
                      onClick={() => onChange({ ...cfg, measures: measures.filter((_, j) => j !== i) })}>×</button>
            )}
          </div>
        );
      })}
      <button className="btn btn-sm"
              onClick={() => onChange({ ...cfg, measures: [...measures, { fn: 'count', column: null, as: `measure_${measures.length + 1}` }] })}>
        Add a measure
      </button>
      <p className="hint">
        After this step the rows carry the groups and the measures, and nothing else.
        Anything downstream can only name what is left.
      </p>
    </>
  );
}

/* ── sort · limit · output ──────────────────────────────────────────────── */
function SortEditor({ node, available, onChange }: Props) {
  const cfg = node.config ?? {};
  const by: any[] = cfg.by ?? [];
  return (
    <>
      {by.map((s, i) => (
        <div className="cond" key={i}>
          <ColumnSelect options={available} value={s.column}
                        onChange={(v) => onChange({ ...cfg, by: by.map((x, j) => j === i ? { ...x, column: v } : x) })} />
          <select className="control" value={s.dir ?? 'asc'}
                  onChange={(e) => onChange({ ...cfg, by: by.map((x, j) => j === i ? { ...x, dir: e.target.value } : x) })}>
            <option value="asc">ascending</option>
            <option value="desc">descending</option>
          </select>
          <button className="btn btn-ghost btn-sm" onClick={() => onChange({ ...cfg, by: by.filter((_, j) => j !== i) })}>×</button>
        </div>
      ))}
      <button className="btn btn-sm"
              onClick={() => onChange({ ...cfg, by: [...by, { column: available[0]?.name, dir: 'desc' }] })}>
        Add a sort
      </button>
      <p className="hint">Nulls always sort last, whichever direction.</p>
    </>
  );
}

function LimitEditor({ node, onChange }: Props) {
  const cfg = node.config ?? {};
  return (
    <>
      <Field label="Keep the first">
        <input className="control" type="number" min={1} max={5000} value={cfg.count ?? 10}
               onChange={(e) => onChange({ ...cfg, count: Number(e.target.value) })} />
      </Field>
      <p className="hint">Every compiled statement carries a hard cap of 5,000 rows regardless.</p>
    </>
  );
}

function OutputEditor({ node, available, onChange }: Props) {
  const { registry } = useApp();
  const cfg = node.config ?? {};
  return (
    <>
      <Field label="Preview as">
        <select className="control" value={cfg.preview ?? 'table'} onChange={(e) => onChange({ ...cfg, preview: e.target.value })}>
          {registry.widgetKinds.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}
        </select>
      </Field>
      <p className="hint">
        This only sets the preview in the Studio. A widget carries its own chart type and
        axes, so the same workflow can be drawn two ways on two dashboards.
      </p>
      <Field label={`Hands over ${available.length} columns`}><span /></Field>
    </>
  );
}

/* ── small pieces ───────────────────────────────────────────────────────── */
function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="ifield">
      <span className="ifield-label">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}

function ColumnSelect({ options, value, onChange }: { options: Column[]; value?: string | null; onChange: (v: string) => void }) {
  const missing = useMemo(() => value && !options.some((o) => o.name === value), [options, value]);
  return (
    <select className={`control ${missing ? 'bad' : ''}`} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
      {!value && <option value="">choose a column…</option>}
      {missing && <option value={value!}>{value} — not available here</option>}
      {options.map((o) => <option key={o.name} value={o.name}>{o.name}</option>)}
    </select>
  );
}

export { titleCase };
