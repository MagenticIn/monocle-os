/* Label vocabulary — admin_surfaces.key = label_vocabulary.

   One state, two words. The client reads *Outstanding* and *Under Review*;
   staff read *Received — pending internal review*. Dan rejected "Received"
   outright — "why are you sending them a list if you're saying it's already
   been received?" — and the whole screen exists so that wording is a row
   instead of a branch in a template.

   The rows that are **not** shown to an audience matter as much as the ones
   that are: `CHECK (visible = true OR fallback_state_key IS NOT NULL)` means a
   state hidden from somebody has to say what they see instead. A document being
   sent back internally reads as *Under Review* to the borrower, because the
   alternative is telling them their document was rejected by a review they do
   not know exists. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { useCommit, useEditable, EditableText, SealedBanner } from '../lib/edit.tsx';
import { Stat } from './SchemaBrowser.tsx';
import type { Row } from '../db/types.ts';

const AUDIENCES = ['internal', 'borrower', 'broker', 'third_party', 'capital_partner'] as const;

export function LabelVocabulary() {
  const { db, version, versionId, user } = useApp();
  const commit = useCommit();
  const { editable, reason } = useEditable();
  const canEdit = editable && user !== 'dan';
  const [audience, setAudience] = useState<string>('borrower');

  const labels = useMemo(
    () => db.rows('document_state_labels', { workflow_version_id: versionId })
      .sort((a, b) => Number(a.ordinal) - Number(b.ordinal)),
    [db, version, versionId],
  );
  const layers = useMemo(
    () => new Map(db.rows('review_layers', { workflow_version_id: versionId }).map(l => [String(l.id), l])),
    [db, version, versionId],
  );

  /* One row per state, with the two vocabularies side by side. */
  const states = useMemo(() => {
    const keys = [...new Set(labels.map(l => `${String(l.state_scope)}·${String(l.state_key)}`))];
    return keys.map(k => {
      const [scope, key] = k.split('·');
      const internal = labels.find(l => String(l.audience) === 'internal' && String(l.state_key) === key);
      const theirs = labels.find(l => String(l.audience) === audience && String(l.state_key) === key);
      return { scope, key, internal, theirs };
    });
  }, [labels, audience]);

  const save = (row: Row, patch: Record<string, unknown>, what: string): void => {
    commit(what, t => { t.update('document_state_labels', db.keyOf('document_state_labels', row), patch); });
  };

  const hidden = labels.filter(l => l.visible === false).length;

  return (
    <div className="pane" style={{ maxWidth: 1080 }}>

      <div className="cards">
        <Stat n={labels.length} k="labels" sub={`${new Set(labels.map(l => l.audience)).size} audiences`} />
        <Stat n={states.length} k="states" />
        <Stat n={hidden} k="hidden from someone" sub={hidden ? 'each names a fallback' : undefined} />
        <Stat n={layers.size} k="review layers" />
      </div>

      {!editable && <SealedBanner reason={reason} />}

      <div className="row" style={{ marginBottom: 12 }}>
        <span className="small muted">Showing</span>
        {AUDIENCES.filter(a => a !== 'internal').map(a => (
          <button
            key={a} className={`btn ${audience === a ? 'primary' : ''}`}
            onClick={() => setAudience(a)}
          >
            {a.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      <table className="grid vocab">
        <thead>
          <tr>
            <th style={{ width: 130 }}>State</th>
            <th>What staff call it</th>
            <th>What {audience.replace(/_/g, ' ')} is shown</th>
            <th style={{ width: 210 }}>Where it came from</th>
          </tr>
        </thead>
        <tbody>
          {states.map(s => (
            <tr key={`${s.scope}-${s.key}`}>
              <td className="mono muted">
                {s.key}
                {s.scope === 'layer_outcome' && <div className="small">a review decision</div>}
              </td>
              <td className="staff">
                {s.internal
                  ? <EditableText
                      wide value={String(s.internal.label)} disabled={!canEdit}
                      onSave={label => save(s.internal!, { label }, `Reword ${s.key} for staff`)}
                    />
                  : <span className="muted">—</span>}
              </td>
              <td className={s.theirs ? (s.theirs.visible === false ? 'hidden' : 'client') : 'hidden'}>
                {s.theirs
                  ? s.theirs.visible === false
                    ? <>
                        not shown — they see <strong>{String(s.theirs.fallback_state_key)}</strong>
                      </>
                    : <EditableText
                        wide value={String(s.theirs.label)} disabled={!canEdit}
                        onSave={label => save(s.theirs!, { label }, `Reword ${s.key} for the ${audience}`)}
                      />
                  : <span className="muted">nothing written — the internal wording would leak</span>}
              </td>
              <td className="note">{String(s.theirs?.source_note ?? s.internal?.source_note ?? '')}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <hr className="rule" />
      <h2>The one Dan settled himself</h2>
      <p className="small dim">
        Staff see <strong>Received — pending internal review</strong>. The borrower sees{' '}
        <strong>Under Review</strong>, because Dan rejected "Received":{' '}
        <em>"why are you sending them a list if you're saying it's already been received?"</em>{' '}
        Two rows, one state, and no branch anywhere in a template.
      </p>

      <hr className="rule" />
      <h2>What a reviewer may decide</h2>
      <p className="small muted" style={{ margin: '2px 0 8px' }}>
        An outcome's <code>semantics</code> is what the engine acts on; its label is what the
        person reads. Changing the words never changes the behaviour.
      </p>
      <table className="grid">
        <thead><tr><th style={{ width: 190 }}>Layer</th><th>Outcome</th><th style={{ width: 150 }}>Semantics</th><th style={{ width: 110 }}>Needs a note</th></tr></thead>
        <tbody>
          {[...layers.values()]
            .sort((a, b) => Number(a.ordinal) - Number(b.ordinal))
            .flatMap(layer => db.rows('review_layer_outcomes', { review_layer_id: layer.id })
              .sort((a, b) => Number(a.ordinal) - Number(b.ordinal))
              .map(o => (
                <tr key={String(o.id)}>
                  <td>{String(layer.label)}{layer.assumed === true && <span className="tag assumed" style={{ marginLeft: 6 }}>proposed</span>}</td>
                  <td>
                    <EditableText
                      value={String(o.label)} disabled={!canEdit}
                      onSave={label => commit(`Reword ${String(o.key)}`, t => {
                        t.update('review_layer_outcomes', db.keyOf('review_layer_outcomes', o), { label });
                      })}
                    />
                  </td>
                  <td className="mono muted">{String(o.semantics)}</td>
                  <td className="note">{o.requires_note === true ? 'yes' : 'no'}</td>
                </tr>
              )))}
        </tbody>
      </table>
    </div>
  );
}
