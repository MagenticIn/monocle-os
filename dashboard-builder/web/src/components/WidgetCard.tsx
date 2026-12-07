/* One widget on a dashboard.

   Every chart here has a table view behind the same toggle, so no value is
   reachable only by hovering, and the statement that produced it is one click
   away. That last part is the rule the whole POC is built around: nothing is
   a number on a screen without the SQL behind it being readable. */
import { useState } from 'react';
import { Chart } from './charts/Charts';
import { DataTable } from './charts/Charts';
import type { RunResult, Widget } from '../lib/api';

export function WidgetCard(
  { widget, result, stale, onRemove }:
  { widget: Widget; result?: RunResult; stale?: boolean; onRemove?: () => void },
) {
  const [view, setView] = useState<'chart' | 'table' | 'sql'>('chart');
  const rows = result?.rows ?? [];

  return (
    <article
      className={`card widget ${stale ? 'stale' : ''}`}
      style={{ gridColumn: `${widget.grid_x + 1} / span ${widget.grid_w}`, gridRow: `span ${widget.grid_h}` }}
      data-tour={`widget-${widget.id}`}
    >
      <header className="widget-head">
        <div className="widget-titles">
          <h3>{widget.title}</h3>
          {widget.subtitle && <p className="muted">{widget.subtitle}</p>}
        </div>
        <div className="widget-tools">
          {widget.kind !== 'table' && (
            <button className={`tool ${view === 'chart' ? 'on' : ''}`} onClick={() => setView('chart')} title="Chart">◧</button>
          )}
          <button className={`tool ${view === 'table' ? 'on' : ''}`} onClick={() => setView('table')} title="Table view">▤</button>
          <button className={`tool ${view === 'sql' ? 'on' : ''}`} onClick={() => setView('sql')} title="The statement behind this">{'{ }'}</button>
          {onRemove && <button className="tool danger" onClick={onRemove} title="Remove widget">×</button>}
        </div>
      </header>

      <div className="widget-body">
        {result && !result.ok ? (
          <div className="widget-error">
            <strong>This widget did not run.</strong>
            <p>{result.error?.message}</p>
          </div>
        ) : view === 'sql' ? (
          <pre className="sql-block">{result?.sql ?? '—'}</pre>
        ) : view === 'table' || widget.kind === 'table' ? (
          <DataTable rows={rows} encoding={widget.encoding} />
        ) : (
          <Chart kind={widget.kind} rows={rows} encoding={widget.encoding} />
        )}
      </div>

      <footer className="widget-foot muted">
        <span>{widget.workflow_key}</span>
        {result?.ms != null && <span className="tnum">{rows.length} {rows.length === 1 ? 'row' : 'rows'} · {result.ms} ms</span>}
        {result?.params?.length ? <span className="tnum">{result.params.length} bound</span> : null}
      </footer>
    </article>
  );
}
