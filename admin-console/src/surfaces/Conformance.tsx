/* The conformance suite, in the browser.
   P0's done-when: "a scripted attempt to violate one of each constraint class is
   refused with the right name". A case passes only when the exact constraint it
   names refuses it — being refused for the wrong reason is not enforcement.

   The `allow` cases carry equal weight. Over-enforcement reads as rigour and is
   a bug: a warning must still be waivable, a stage must still be reorderable. */

import { useState } from 'react';
import { runConformance, type Report } from '../engine/conformance.ts';
import { Stat } from './SchemaBrowser.tsx';

export function Conformance() {
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const run = (): void => {
    setBusy(true);
    /* A fresh store, seeded from scratch, so the suite never touches the one on
       screen. Deferred a frame so the button can show it is working. */
    setTimeout(() => {
      setReport(runConformance());
      setBusy(false);
    }, 16);
  };

  return (
    <div className="pane">
      <p className="small muted" style={{ maxWidth: '76ch', marginBottom: 14 }}>
        One attempt per constraint class, against a throwaway copy of the store. Each names
        the constraint that should stop it, by the name PostgreSQL would use. The cases
        marked <em>allowed</em> are there because over-enforcement is as much a bug as
        under-enforcement.
      </p>

      <div className="row" style={{ marginBottom: 14 }}>
        <button className="btn primary" onClick={run} disabled={busy}>
          {busy ? 'Running…' : report ? 'Run again' : 'Run the suite'}
        </button>
        {report && (
          <span className="small muted">
            {report.results.length} cases · {report.ms.toFixed(0)}ms · the refused ones left{' '}
            {report.leaked === 0 ? 'nothing' : `${report.leaked} rows`} behind
          </span>
        )}
      </div>

      {report && (
        <>
          <div className="cards">
            <Stat n={report.passed} k="passed" />
            <Stat n={report.failed} k="failed" />
            <Stat n={report.results.filter(r => r.mode === 'allow').length} k="must be allowed" />
            <Stat n={report.leaked} k="rows leaked by a refusal" sub={report.leaked ? 'a refused transaction was half-applied' : 'every refusal was total'} />
          </div>

          {report.results.map(r => (
            <div key={r.id}>
              <button
                className="run" onClick={() => setOpen(open === r.id ? null : r.id)}
                style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--gridline)' }}
              >
                <span className={`mark ${r.passed ? 'ok' : 'no'}`}>{r.passed ? '✓' : '✗'}</span>
                <span className="klass">{r.klass}</span>
                <span className="what" style={{ textAlign: 'left' }}>{r.what}</span>
                <span className="got">{r.mode === 'allow' ? 'allowed' : r.got[0] ?? 'not refused'}</span>
              </button>
              {open === r.id && (
                <div style={{ padding: '10px 12px 14px 38px', background: 'var(--surface-1)', borderBottom: '1px solid var(--gridline)' }}>
                  <p className="small">
                    <strong>{r.mode === 'allow' ? 'Must be allowed' : `Must be refused by`}</strong>
                    {r.mode === 'refuse' && <code style={{ marginLeft: 6 }}>{r.expect}</code>}
                  </p>
                  {r.sentence && (
                    <p className="small" style={{ marginTop: 6 }}>
                      <strong>What it said:</strong> {r.sentence}
                    </p>
                  )}
                  {r.ddl && (
                    <pre className="mono small" style={{ marginTop: 6, whiteSpace: 'pre-wrap', color: 'var(--text-secondary)' }}>{r.ddl}</pre>
                  )}
                  {r.mode === 'refuse' && (
                    <p className="small" style={{ marginTop: 6 }}>
                      <strong>Rows left behind:</strong> {r.delta} — a refused transaction must
                      leave the store exactly as it found it.
                    </p>
                  )}
                  {!r.passed && (
                    <p className="small" style={{ color: 'var(--critical-ink)', marginTop: 6 }}>
                      Expected {r.expect}; got {r.got.join(', ') || 'no refusal at all'}.
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </>
      )}

      {!report && (
        <p className="small dim">
          Nothing has run yet. The suite seeds a fresh store, makes {26} attempts and throws it
          away — it cannot affect what the other screens show.
        </p>
      )}
    </div>
  );
}
