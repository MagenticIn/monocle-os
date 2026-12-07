/* The seven roles, from 05-roles.md. A role is not a property of the person
   here — there is no login in a POC — it is a lens: pick one and every query
   in the app is issued under its scope. What each role may see per datasource
   lives in builder.datasources.row_scopes, not in this file. */
export const ROLES = [
  { key: 'credit',              label: 'Credit',            blurb: 'Sees every loan' },
  { key: 'admin',               label: 'Admin',             blurb: 'Sees every loan' },
  { key: 'management',          label: 'Management',        blurb: 'Sees every loan' },
  { key: 'loan_officer',        label: 'Loan Officer',      blurb: 'Own loans only' },
  { key: 'client_management',   label: 'Client Management', blurb: 'Own loans only' },
  { key: 'internal_underwrite', label: 'Internal UW',       blurb: 'The review queue only' },
  { key: 'closing',             label: 'Closing',           blurb: 'Approved loans only' },
] as const;

export const ROLE_KEYS = ROLES.map((r) => r.key) as readonly string[];

/** Anything unrecognised falls back to the narrowest sensible default. */
export function normaliseRole(value: unknown): string {
  const v = String(value ?? '');
  return ROLE_KEYS.includes(v) ? v : 'credit';
}
