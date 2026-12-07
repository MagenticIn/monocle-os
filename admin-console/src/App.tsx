/* The shell.

   Six groups named after the question somebody arrives with, rather than
   thirteen screens named after areas of the schema. Two views of one thing —
   the matrix and the explainer, the tabs and the field list — are one entry
   with a switch at the top, because they were never two destinations.

   Every screen opens with what it is, what it is for, and what changes if you
   touch it (`ScreenIntro`), which is the sentence the old console never said.
   The design's own names are still here, at Full detail, where the people who
   want them can find them and everybody else is not made to read them.

   A surface the acting user has no capability for is not rendered at all,
   which is how `permission_grants` naming a screen is supposed to work. */

import { useEffect, useMemo, useState } from 'react';
import { useApp, useCanSee } from './lib/hooks.ts';
import { USERS } from './seed/build.ts';
import type { UserKey } from './lib/context.ts';
import { SECTIONS, ALIASES, screenFor } from './lib/nav.ts';
import { ScreenIntro, Segments } from './lib/screen.tsx';
import { TourLauncher, useTourCommands } from './lib/tour.tsx';
import { Home } from './surfaces/Home.tsx';
import { Migrate } from './surfaces/Migrate.tsx';
import { SchemaBrowser } from './surfaces/SchemaBrowser.tsx';
import { Coverage } from './surfaces/Coverage.tsx';
import { Audit } from './surfaces/Audit.tsx';
import { EventLog } from './surfaces/EventLog.tsx';
import { Conformance } from './surfaces/Conformance.tsx';
import { Seeded } from './surfaces/Seeded.tsx';
import { Workflows } from './surfaces/Workflows.tsx';
import { Selector } from './surfaces/Selector.tsx';
import { PublishConsole } from './surfaces/PublishConsole.tsx';
import { StageMachine } from './surfaces/StageMachine.tsx';
import { FormBuilder } from './surfaces/FormBuilder.tsx';
import { FieldCatalogue } from './surfaces/FieldCatalogue.tsx';
import { PermissionMatrix } from './surfaces/PermissionMatrix.tsx';
import { PermissionExplorer } from './surfaces/PermissionExplorer.tsx';
import { RulesAndGates } from './surfaces/RulesAndGates.tsx';
import { NeedsDesigner } from './surfaces/NeedsDesigner.tsx';
import { Templates } from './surfaces/Templates.tsx';
import { LabelVocabulary } from './surfaces/LabelVocabulary.tsx';
import { LoanRunner } from './surfaces/LoanRunner.tsx';

/* The screens that manage their own scrolling. */
const TIGHT = new Set(['machine', 'forms', 'access', 'rules', 'needs', 'messages', 'loan', 'schema']);

/* Where one entry holds two views. The first is the default. */
const SEGMENTS: Record<string, { value: string; label: string; hint: string }[]> = {
  forms: [
    { value: 'tabs', label: 'Tabs & groups', hint: 'What appears where, and when' },
    { value: 'all', label: 'All 169 fields', hint: 'Every field, its type and where it is used' },
  ],
  access: [
    { value: 'grid', label: 'The grid', hint: 'Every role against every field' },
    { value: 'why', label: 'Explain one answer', hint: 'Why this role can or cannot do this' },
  ],
  messages: [
    { value: 'templates', label: 'Emails & the LOI', hint: 'Subjects, bodies, who gets them' },
    { value: 'wording', label: 'Wording', hint: 'What staff call a state, and what the client is told' },
  ],
  versions: [
    { value: 'list', label: 'Processes & versions', hint: 'What exists, and what is live' },
    { value: 'which', label: 'Which loan runs which', hint: 'Set the dials, see which process claims a loan' },
  ],
};

export function App() {
  const {
    db, user, setUser, refusals, dismiss, show, version, versionId, setVersionId,
    detail, setDetail,
  } = useApp();
  const resolve = (h: string): string => {
    const raw = h.slice(2) || 'home';
    return ALIASES[raw] ?? raw;
  };
  const [view, setView] = useState(() => resolve(location.hash));
  const [seg, setSeg] = useState<Record<string, string>>({});
  const [openUnder, setOpenUnder] = useState(false);

  useEffect(() => {
    const onHash = (): void => setView(resolve(location.hash));
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  /* The journal is the undo stack, which is why every screen action is exactly
     one commit. An undo that would break a constraint is refused like any other
     write — it goes through tx. */
  const undoable = db.undoable();
  const last = db.lastCommit();
  const blocked = !undoable && last?.recorded
    ? `"${last.label}" wrote to ${last.recorded.join(', ')}. A recorded decision is not reversed — the grant is deactivated and the history keeps both.`
    : null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.metaKey || e.ctrlKey) || e.key !== 'z') return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      const out = db.undo();
      if (!out.ok) show(out.refusals);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [db, show]);

  const go = (v: string): void => { location.hash = `#/${v}`; setView(resolve(`#/${v}`)); };

  /* Two views of one thing are a control in this shell rather than a route, so
     the command that switches them belongs here too. */
  useTourCommands({
    'app.go': (args) => { go(String(args)); },
    'access.mode': (args) => { setSeg(prev => ({ ...prev, access: String(args) })); },
    'forms.mode': (args) => { setSeg(prev => ({ ...prev, forms: String(args) })); },
  });

  const permitted = useCanSee();
  const can = USERS[user].capabilities as readonly string[];

  const definitions = useMemo(() => db.rows('workflow_definitions'), [db, version]);
  const current = db.rows('workflow_versions', { id: versionId })[0];
  const siblings = useMemo(
    () => (current
      ? db.rows('workflow_versions', { workflow_definition_id: current.workflow_definition_id })
        .sort((a, b) => Number(b.version) - Number(a.version))
      : []),
    [db, version, current],
  );
  const definition = definitions.find(d => String(d.id) === String(current?.workflow_definition_id));
  const isDraft = current?.status === 'draft';

  const screen = screenFor(view);
  const options = SEGMENTS[view];
  const active = options ? (seg[view] ?? options[0].value) : undefined;

  return (
    <div className="shell" data-detail={detail}>
      <nav className="rail">
        <div className="rail-head">
          <strong>{String(definition?.name ?? 'Monocle OS')}</strong>
          <span className="muted small">
            v{String(current?.version ?? '—')} · {isDraft ? 'draft — safe to change' : String(current?.status ?? '')}
          </span>
        </div>

        {SECTIONS.map(section => {
          const visible = section.screens.filter(s => permitted(s.surface));
          if (visible.length === 0) return null;

          if (section.advanced) {
            const open = openUnder || detail === 'full';
            return (
              <div key={section.key}>
                <button
                  className="rail-section fold" onClick={() => setOpenUnder(!open)}
                  title={section.hint}
                >
                  <strong>{section.label}</strong>
                  <em>{open ? '−' : `+${visible.length}`}</em>
                </button>
                {open && visible.map(s => (
                  <button
                    key={s.view} className={`nav ${view === s.view ? 'on' : ''}`}
                    title={s.purpose} onClick={() => go(s.view)}
                  >
                    {s.label}
                    {s.view === 'schema' && <span className="nav-count tnum">{db.catalogue.stats.tables}</span>}
                    {s.view === 'events' && <span className="nav-count tnum">{db.count('events')}</span>}
                  </button>
                ))}
              </div>
            );
          }

          return (
            <div key={section.key}>
              <div className="rail-section">
                <strong>{section.label}</strong>
                {section.hint && detail === 'full' && <span>{section.hint}</span>}
              </div>
              {visible.map(s => (
                <button
                  key={s.view} className={`nav2 ${view === s.view ? 'on' : ''}`}
                  onClick={() => go(s.view)}
                >
                  <strong>{s.label}</strong>
                  <span>{s.purpose}</span>
                </button>
              ))}
            </div>
          );
        })}

        {detail === 'full' && (
          <p className="small muted" style={{ padding: '14px 16px 0', lineHeight: 1.45 }}>
            This list is built from the <code>admin_surfaces</code> rows. {USERS[user].name} holds{' '}
            {can.join(', ')}
            {user === 'sam'
              ? ' — which is why there is no way to publish anywhere on this screen.'
              : '.'}
          </p>
        )}
      </nav>

      <div className="main">
        <div className="topbar">
          <select
            className="control" value={String(definition?.id ?? '')}
            onChange={e => {
              const next = db.rows('workflow_versions', { workflow_definition_id: e.target.value })
                .sort((a, b) => Number(b.version) - Number(a.version));
              const draft = next.find(v => v.status === 'draft') ?? next[0];
              if (draft) setVersionId(String(draft.id));
            }}
          >
            {definitions.map(d => <option key={String(d.id)} value={String(d.id)}>{String(d.name)}</option>)}
          </select>
          <select className="control" value={versionId} onChange={e => setVersionId(e.target.value)}>
            {siblings.map(v => (
              <option key={String(v.id)} value={String(v.id)}>
                v{String(v.version)} · {String(v.status)}
              </option>
            ))}
          </select>
          <span
            className={`chip ${isDraft ? 'config' : current?.status === 'published' ? 'good' : 'runtime'}`}
            title={isDraft
              ? 'A draft. Change anything — no loan sees it until you publish.'
              : 'Published or retired. Sealed, because loans are running on it.'}
          >
            {isDraft ? 'safe to change' : 'sealed'}
          </span>

          <span className="grow" />

          <button
            className="btn" disabled={!undoable}
            title={undoable ? `⌘Z · reverses "${undoable.label}"` : blocked ?? 'Nothing to undo'}
            onClick={() => { const out = db.undo(); if (!out.ok) show(out.refusals); }}
          >
            Undo
          </button>
          <select
            className="control" value={user} onChange={e => setUser(e.target.value as UserKey)}
            title="Every screen answers as this person. Switch, and what you can see changes."
          >
            {(Object.keys(USERS) as UserKey[]).map(k => (
              <option key={k} value={k}>
                Acting as {USERS[k].name} · {USERS[k].role}
              </option>
            ))}
          </select>
          <TourLauncher />
          <div className="detail-toggle" title="Full detail names the tables and constraints behind each screen.">
            <button className={detail === 'simple' ? 'on' : ''} onClick={() => setDetail('simple')}>Simple</button>
            <button className={detail === 'full' ? 'on' : ''} onClick={() => setDetail('full')}>Full detail</button>
          </div>
        </div>

        <div className="body">
          <div className="screen" key={view}>
            {screen && view !== 'home' && (
              <ScreenIntro screen={screen} detail={detail}>
                {options && active && (
                  <Segments
                    value={active} options={options}
                    onChange={v => setSeg({ ...seg, [view]: v })}
                  />
                )}
              </ScreenIntro>
            )}
            <div className={`screen-body ${TIGHT.has(view) ? 'tight' : ''}`}>
              {view === 'home' && <Home go={go} />}
              {view === 'loan' && <LoanRunner />}
              {view === 'machine' && <StageMachine />}
              {view === 'rules' && <RulesAndGates />}
              {view === 'forms' && (active === 'all' ? <FieldCatalogue /> : <FormBuilder />)}
              {view === 'access' && (active === 'why' ? <PermissionExplorer /> : <PermissionMatrix />)}
              {view === 'needs' && <NeedsDesigner />}
              {view === 'messages' && (active === 'wording' ? <LabelVocabulary /> : <Templates />)}
              {view === 'versions' && (active === 'which' ? <Selector /> : <Workflows go={go} />)}
              {view === 'publish' && <PublishConsole />}
              {view === 'migrate' && <Migrate />}
              {view === 'seeded' && <Seeded go={go} />}
              {view === 'schema' && <SchemaBrowser />}
              {view === 'coverage' && <Coverage />}
              {view === 'audit' && <Audit />}
              {view === 'events' && <EventLog />}
              {view === 'conformance' && <Conformance />}
            </div>
          </div>
        </div>
      </div>

      {refusals.length > 0 && (
        <div className="toast">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3>That is not allowed</h3>
            <button className="btn" onClick={dismiss}>Dismiss</button>
          </div>
          <p className="small" style={{ marginTop: 4 }}>{refusals[0].sentence}</p>
          {detail === 'full' && (
            <p className="technical" style={{ marginTop: 6 }}>{refusals[0].constraint}</p>
          )}
          {detail === 'full' && refusals[0].ddl && <pre className="sql">{refusals[0].ddl}</pre>}
          {refusals.length > 1 && (
            <p className="small muted" style={{ marginTop: 6 }}>and {refusals.length - 1} more</p>
          )}
        </div>
      )}
      <span hidden>{version}</span>
    </div>
  );
}
