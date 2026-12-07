/* The referential-integrity audit, and what the seed could not resolve.

   Part 4 of the build plan schedules "foreign keys pointing at tables no design
   actually produced" as a one-time audit of all 1,435 columns. Extraction does
   it, so it is findings rather than a task. */

import { useApp } from '../lib/hooks.ts';
import { Stat } from './SchemaBrowser.tsx';

export function Audit() {
  const { db, seeded } = useApp();
  const { audit } = db.catalogue;

  return (
    <div className="pane">
      <p className="small muted" style={{ maxWidth: '76ch', marginBottom: 14 }}>
        None of this is a judgement about the design — every item is either a reference that
        does not resolve, a constraint the document abbreviates, or a number the record states
        twice and differently.
      </p>

      <div className="cards">
        <Stat n={audit.columnsAudited} k="columns audited" />
        <Stat n={audit.unresolvedRefs.length + audit.unresolvedColumnRefs.length} k="references that do not resolve" />
        <Stat n={audit.abbreviated.length} k="constraints abbreviated" />
        <Stat n={seeded.findings.length} k="numbers that disagree" />
      </div>

      <h2>Foreign keys pointing at a table no design produced</h2>
      <p className="small muted" style={{ margin: '2px 0 10px' }}>
        Neither among the 101 tables nor among the 59 in <code>database/schema.sql</code>.
        These cannot be enforced anywhere, not only here.
      </p>
      {audit.unresolvedRefs.length === 0 && <p className="small dim">None.</p>}
      {audit.unresolvedRefs.map(r => (
        <div className="finding" key={r.constraint}>
          <h3 className="mono">{r.table} → {r.refTable}</h3>
          <p className="small dim">
            {r.refTable === 'display_conditions'
              ? 'display_conditions is one of the four condition tables the design says it merged into conditions. This key is a leftover from before the consolidation.'
              : r.refTable === 'workflows'
                ? 'There is no workflows table. The design names it workflow_definitions everywhere else.'
                : 'The target does not exist in either schema.'}
          </p>
          <p className="small muted mono" style={{ marginTop: 4 }}>{r.constraint}</p>
        </div>
      ))}

      {audit.refsNotStated.length > 0 && (
        <>
          <hr className="rule" />
          <h2>Columns marked as a foreign key with no target stated</h2>
          <p className="small dim">
            {audit.refsNotStated.map(c => <code key={c} style={{ marginRight: 10 }}>{c}</code>)}
          </p>
        </>
      )}

      <hr className="rule" />
      <h2>Constraints the design abbreviates</h2>
      <p className="small muted" style={{ margin: '2px 0 10px' }}>
        Written with an ellipsis rather than in full. Not a limit of the parser — the rest of
        the predicate is not written down anywhere, so somebody has to be asked what it is.
      </p>
      {audit.abbreviated.map(a => (
        <div className="constraint off" key={a.name}>
          <span className="nm">{a.table} · {a.name}</span>
          <div className="sql">{a.sql}</div>
        </div>
      ))}

      <hr className="rule" />
      <h2>Where the record disagrees with itself</h2>
      <p className="small muted" style={{ margin: '2px 0 10px' }}>
        The seed records rather than resolves. A POC that quietly picks a number has thrown
        away the finding.
      </p>
      {seeded.findings.map(f => (
        <div className="finding" key={f.about}>
          <h3>{f.about}</h3>
          <ul>{f.says.map(s => <li key={s}>{s}</li>)}</ul>
          <p className="small"><strong>Seeded:</strong> {f.seeded}</p>
          {f.question && <p className="small muted" style={{ marginTop: 3 }}>Still open — {f.question}</p>}
        </div>
      ))}

      <hr className="rule" />
      <h2>Phase 1 tables the design's keys point at</h2>
      <p className="small dim">
        Stubbed here so those {audit.phase1Refs.length > 0 ? 'keys' : ''} can be enforced rather
        than skipped: {audit.phase1Refs.map(t => <code key={t} style={{ marginRight: 10 }}>{t}</code>)}
      </p>
    </div>
  );
}
