/* Boot: create the kernel, seed it, restore anything saved, and hold the one
   piece of React state P0 needs — a counter the kernel bumps on every commit. */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createDb, type Db } from '../db/kernel.ts';
import { autosave, load, wipe } from '../db/persist.ts';
import { fingerprint, seed, type SeedResult } from '../seed/build.ts';
import { AppCtx, type App, type UserKey } from './context.ts';
import type { Refusal } from '../db/types.ts';
import { loadDetail, saveDetail, type DetailLevel } from './nav.ts';

export function AppProvider({ children }: { children: ReactNode }) {
  const [booted, setBooted] = useState<
    { db: Db; seeded: SeedResult; restored: boolean; staleFrom: string | null } | null
  >(null);
  const [version, setVersion] = useState(0);
  const [user, setUser] = useState<UserKey>('priya');
  const [refusals, setRefusals] = useState<Refusal[]>([]);
  const [versionId, setVersionId] = useState('');
  const [detail, setDetailState] = useState<DetailLevel>(loadDetail);
  const persist = useRef<(() => void) | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      const db = createDb(undefined, {
        onCommit: () => { setVersion(v => v + 1); persist.current?.(); },
      });
      /* Seed first, always: the seed is what makes the store legal, and a
         restore then replaces it wholesale. Seeding twice costs 20ms. */
      const seeded = seed(db);
      /* Taken from the clean seed, before anything is restored over it. */
      const print = fingerprint(seeded, db);
      const saved = await load(print);
      let restored = false;
      if (saved.snapshot) restored = db.restore(saved.snapshot).ok;
      persist.current = autosave(() => db.snapshot(), print);
      if (!live) return;
      /* Open on the draft, as studio/ does — a copy of the published version,
         safe to break. A restore may have moved it, so it is resolved from the
         rows rather than from the seed's memory of them.

         Scoped to the default process. Publishing the last draft leaves that
         process with nothing editable, and an unscoped search then landed on
         another definition's draft — so the console opened on DSCR Refinance
         without saying so. Falling back to the published version of the right
         process is the honest answer: there is nothing to edit, and the screens
         say that themselves. */
      const fallback = db.rows('workflow_definitions').find(d => d.is_default === true);
      const mine = db.rows('workflow_versions', { workflow_definition_id: fallback?.id })
        .sort((a, b) => Number(b.version) - Number(a.version));
      const open = mine.find(v => v.status === 'draft')
        ?? mine.find(v => v.status === 'published')
        ?? db.rows('workflow_versions', { id: seeded.draftVersionId })[0];
      setVersionId(String(open?.id ?? seeded.draftVersionId));
      setBooted({ db, seeded, restored, staleFrom: saved.staleFrom });
    })();
    return () => { live = false; };
  }, []);

  const value = useMemo<App | null>(() => {
    if (!booted) return null;
    return {
      db: booted.db, seeded: booted.seeded, version, user, setUser,
      refusals, show: setRefusals, dismiss: () => setRefusals([]),
      restoredFromDisk: booted.restored, staleFrom: booted.staleFrom,
      versionId, setVersionId,
      detail,
      setDetail: (level: DetailLevel) => { setDetailState(level); saveDetail(level); },
      async reset() { await wipe(); location.reload(); },
    };
  }, [booted, version, user, refusals, versionId, detail]);

  if (!value) {
    return (
      <div className="boot">
        <strong>Monocle OS · Admin console</strong>
        <span className="muted small">Building 101 tables from the design document…</span>
      </div>
    );
  }
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
