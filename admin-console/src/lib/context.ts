/* The context object lives on its own, with no component beside it.
   A module that exports both a component and a value is a Fast Refresh
   boundary: React remounts it, a second instance of createContext() is made,
   and every consumer suddenly reads a provider that is not the one above it.
   Splitting it costs one file and removes the failure mode. */

import { createContext } from 'react';
import type { Db } from '../db/kernel.ts';
import type { SeedResult, USERS } from '../seed/build.ts';
import type { Refusal } from '../db/types.ts';
import type { DetailLevel } from './nav.ts';

export type UserKey = keyof typeof USERS;

export interface App {
  db: Db;
  seeded: SeedResult;
  /** Bumped on every commit. */
  version: number;
  /** Who is acting. P0 shows what this changes; P4 makes it change more. */
  user: UserKey;
  setUser(u: UserKey): void;
  /** The last refusal, for the toast. */
  refusals: Refusal[];
  show(refusals: Refusal[]): void;
  dismiss(): void;
  reset(): Promise<void>;
  restoredFromDisk: boolean;
  /** Set when a saved store was from an earlier build and had to be dropped. */
  staleFrom: string | null;

  /* ── The version being looked at ──────────────────────────────────────────
     Every config screen from P1 on is scoped to one version, and whether that
     version is a draft decides whether anything on the screen can be touched.
     Holding it here rather than per screen is what makes the header's answer
     and the screens' behaviour the same answer. */
  versionId: string;
  setVersionId(id: string): void;

  /* ── How much of the machinery to show ────────────────────────────────────
     Simple is the default and says what a screen does. Full detail adds the
     design's own names — the table a row lives in, the constraint that refused
     a write. Both are true; only one of them is what somebody arrived for. */
  detail: DetailLevel;
  setDetail(level: DetailLevel): void;
}

export const AppCtx = createContext<App | null>(null);
