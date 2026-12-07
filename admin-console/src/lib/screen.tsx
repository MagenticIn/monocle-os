/* Every screen opens the same way: what it is, what it is for, and what
   changes if you touch it.

   That last one is the part that was missing. A person looking at the
   permission matrix for the first time has no way to know whether they are
   about to change one loan or every loan in the business, and the screen owes
   them that sentence before they click anything. */

import { type ReactNode } from 'react';
import { useApp } from './hooks.ts';
import { type Screen } from './nav.ts';

export function ScreenIntro({ screen, detail, children }: {
  screen: Screen; detail: 'simple' | 'full'; children?: ReactNode;
}) {
  const { db, versionId } = useApp();
  const version = db.rows('workflow_versions', { id: versionId })[0];
  const draft = version?.status === 'draft';

  return (
    <div className="intro">
      <div className="intro-main">
        <h1>{screen.label}</h1>
        <p className="purpose">{screen.purpose}</p>
        {screen.effect && (
          <p className="effect">
            <strong>{draft ? 'When you publish this draft:' : 'On a published version:'}</strong>{' '}
            {screen.effect}
          </p>
        )}
        {screen.note && <p className="effect">{screen.note}</p>}
        {detail === 'full' && screen.technical && (
          <p className="technical">{screen.technical}</p>
        )}
      </div>
      {children && <div className="intro-aside">{children}</div>}
    </div>
  );
}

/** Two or three views of one thing, so they are not two entries in a menu. */
export function Segments<T extends string>({ value, options, onChange }: {
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange(v: T): void;
}) {
  return (
    <div className="segments" role="tablist">
      {options.map(o => (
        <button
          key={o.value} role="tab" aria-selected={o.value === value}
          className={o.value === value ? 'on' : ''}
          title={o.hint} onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
