/* The Event log.
   Two readings of the same history. `events` is what production keeps — written
   by a per-table trigger for every configuration change, append-only. The
   journal is this kernel's own record, and it is the only place a *refused*
   transaction survives, because a refusal writes no row anywhere. */

import { useMemo, useState } from 'react';
import { useApp } from '../lib/hooks.ts';
import { Stat } from './SchemaBrowser.tsx';

export function EventLog() {
  const { db, version } = useApp();
  const [tab, setTab] = useState<'events' | 'journal'>('journal');
  const [q, setQ] = useState('');

  const events = useMemo(
    () => [...db.rows('events')].reverse().slice(0, 400),
    [db, version],
  );
  const journal = useMemo(() => [...db.journal].reverse(), [db, version]);
  const needle = q.trim().toLowerCase();
  const refused = journal.filter(c => c.refused?.length).length;

  return (
    <div className="pane">
      <p className="small muted" style={{ maxWidth: '76ch', marginBottom: 14 }}>
        Every configuration change, as a row. In production a per-table trigger writes
        these — not application code, "because a change made by a script is exactly the
        change you want recorded". The journal beside it is this kernel's own, and it is
        the only place a refused transaction leaves a trace.
      </p>

      <div className="cards">
        <Stat n={db.count('events')} k="events" sub="append-only" />
        <Stat n={journal.length} k="transactions" />
        <Stat n={refused} k="refused" sub={refused ? 'nothing was written' : 'none yet'} />
        <Stat n={journal.reduce((n, c) => n + c.changes.length, 0)} k="row changes" />
      </div>

      <div className="row" style={{ marginBottom: 10 }}>
        <button className={`btn ${tab === 'journal' ? 'primary' : ''}`} onClick={() => setTab('journal')}>
          Journal · {journal.length}
        </button>
        <button className={`btn ${tab === 'events' ? 'primary' : ''}`} onClick={() => setTab('events')}>
          events table · {db.count('events')}
        </button>
        <input
          className="control" placeholder="Filter…" style={{ marginLeft: 'auto', width: 220 }}
          value={q} onChange={e => setQ(e.target.value)}
        />
      </div>

      {tab === 'journal' ? (
        <table className="grid">
          <thead>
            <tr><th style={{ width: 44 }}>#</th><th>Transaction</th><th style={{ width: 100 }}>Actor</th><th style={{ width: 80 }}>Rows</th><th style={{ width: 70 }}>ms</th><th>Outcome</th></tr>
          </thead>
          <tbody>
            {journal.filter(c => !needle || c.label.toLowerCase().includes(needle)).map(c => (
              <tr key={c.seq}>
                <td className="tnum muted">{c.seq}</td>
                <td>{c.label}</td>
                <td className="mono muted">{c.actor}</td>
                <td className="tnum">{c.changes.length}</td>
                <td className="tnum muted">{c.ms.toFixed(1)}</td>
                <td>
                  {c.refused?.length
                    ? <span className="chip bad">refused · {c.refused[0].constraint}</span>
                    : <span className="chip good">committed</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <table className="grid">
          <thead>
            <tr><th style={{ width: 60 }}>id</th><th style={{ width: 90 }}>Action</th><th>Entity</th><th style={{ width: 110 }}>Actor</th><th>Transaction</th></tr>
          </thead>
          <tbody>
            {events.filter(e => !needle || String(e.entity_type).includes(needle) || String(e.note).toLowerCase().includes(needle)).map(e => (
              <tr key={String(e.id)}>
                <td className="tnum muted">{String(e.id)}</td>
                <td><span className={`chip ${e.action === 'insert' ? 'good' : e.action === 'delete' ? 'bad' : 'warn'}`}>{String(e.action)}</span></td>
                <td className="mono">{String(e.entity_type)}</td>
                <td className="mono muted">{e.actor_user_id ? String(e.actor_user_id) : String(e.actor_kind)}</td>
                <td className="note">{String(e.note)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {tab === 'events' && db.count('events') > 400 && (
        <p className="small muted" style={{ marginTop: 8 }}>
          Showing the most recent 400 of {db.count('events').toLocaleString()}.
        </p>
      )}
    </div>
  );
}
