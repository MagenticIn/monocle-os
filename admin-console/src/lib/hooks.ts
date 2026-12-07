/* Reads. No components here either, for the reason in context.ts. */

import { useContext, useMemo } from 'react';
import { AppCtx, type App } from './context.ts';
import type { Row } from '../db/types.ts';
import { USERS } from '../seed/build.ts';

export function useApp(): App {
  const a = useContext(AppCtx);
  if (!a) throw new Error('useApp outside AppProvider');
  return a;
}

/** Rows, re-read whenever a commit lands. */
export function useRows(table: string, filter?: Record<string, unknown>): Row[] {
  const { db, version } = useApp();
  const key = filter ? JSON.stringify(filter) : '';
  return useMemo(
    () => db.rows(table, filter),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, table, key, version],
  );
}

/** Simple or Full detail. A screen that must change a *word* reads this; one
    that only has to hide a block uses the `tech` class instead. */
export function useDetail(): 'simple' | 'full' {
  return useApp().detail;
}

/** Whether the acting user holds the capability an `admin_surfaces` row names.
    The rail uses it to leave a screen out; a screen uses it to leave out a
    button that would send somebody to a screen they do not have. Both read the
    same rows, which is the only way the two answers can agree. */
export function useCanSee(): (surface?: string) => boolean {
  const { db, user, version } = useApp();
  return useMemo(() => {
    const surfaces = new Map(db.rows('admin_surfaces').map(s => [String(s.key), s]));
    const held = USERS[user].capabilities as readonly string[];
    return (surface?: string) => {
      const row = surface ? surfaces.get(surface) : undefined;
      return !row || held.includes(String(row.capability));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, user, version]);
}
