/* A typed view over the verbatim transplant in design.gen.ts.
   The generated file is the design document's own source and carries @ts-nocheck;
   these are the shapes the seed relies on, declared once. */

import * as gen from './design.gen.ts';

export interface DStage { key: string; name: string; ord: number; owner: string; statuses: string[] }
export interface DRole { key: string; name: string; scope: string; scopeSql: string; added?: boolean }
export interface DTab { key: string; name: string; ord: number; added?: boolean }
export interface DGroup {
  key: string; tab: string; name: string; render: string; stage_from: number;
  cond?: string; gate?: string;
}
/** [key, label, tab, group, stage_from, type, extras?] */
export type DField = [
  string, string, string, string, number, string,
  {
    rep?: string; perm?: boolean; cond?: string; note?: string;
    /** The design's own key for an enum's value list. */
    values?: string[];
    /** An alias the seed also accepts, so a later edit to the design that
        renames it does not silently produce enums with no options. */
    opts?: string[];
    help?: string; formula?: string; inert?: boolean; post?: boolean;
  }?,
];
export interface DWorkflow {
  key: string; code: string; name: string; version: string;
  match: Record<string, unknown>; note: string;
}
export interface DGrant {
  r: string; t: 'all' | 'tab' | 'group' | 'field'; k: string;
  e: 'hidden' | 'read' | 'edit' | 'required'; s?: string; cond?: string;
  src: string; assumed?: boolean;
}
export interface DAction {
  key: string; label: string; roles: string[]; stages?: string[];
  gate?: string; src: string;
}
export interface DDim { key: string; name: string; values: string[] }
export interface DAddon { key: string; name: string; dim: string; inert: boolean }
export interface DNeedsRule {
  id: string; when: (p: Record<string, unknown>) => boolean; group: string;
  why: string | ((p: Record<string, unknown>) => string);
  add: { t: string; perGuarantor?: boolean; sig?: string; note?: string; internal?: boolean }[];
}
/** [stage, from, to, trigger, gate, note, owner] */
export type DTransition = [string, string, string, string, string | null, string, string];
export interface DGateClause { expr?: string; msg?: string; all?: DGateClause[]; any?: DGateClause[] }

export const STAGES = gen.STAGES as DStage[];
export const ROLES = gen.ROLES as DRole[];
export const TABS = gen.TABS as DTab[];
export const GROUPS = gen.GROUPS as DGroup[];
export const FIELDS_RAW = gen.FIELDS_RAW as DField[];
export const WORKFLOWS = gen.WORKFLOWS as DWorkflow[];
export const GRANTS = gen.GRANTS as DGrant[];
export const ACTIONS = gen.ACTIONS as DAction[];
export const DIMS = gen.DIMS as DDim[];
export const ADDONS = gen.ADDONS as DAddon[];
export const NEEDS_RULES = gen.NEEDS_RULES as DNeedsRule[];
export const TRANSITIONS = gen.TRANSITIONS as DTransition[];
export const GATES = gen.GATES as Record<string, DGateClause>;
export const SCENARIO = gen.SCENARIO as Record<string, unknown>;
