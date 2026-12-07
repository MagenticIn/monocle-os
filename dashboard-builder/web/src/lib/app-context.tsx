/* Two things every page needs: which role we are looking through, and the
   builder's vocabulary. The registry is fetched once — it is the server's
   list of node types, operators and measures, and the whole UI is rendered
   from it rather than from a copy kept here. */
import { createContext, useContext } from 'react';

export interface Registry {
  nodeTypes: any[]; deriveKinds: any[]; dateUnits: string[]; arithmeticOps: any[];
  operators: { key: string; label: string; arity: number; types: string[] }[];
  aggregates: { key: string; label: string; needsColumn: boolean; types: string[]; resultType: string }[];
  widgetKinds: { kind: string; label: string; blurb: string; needs: string[] }[];
  roles: { key: string; label: string; blurb: string }[];
}

export interface AppState {
  role: string;
  setRole: (r: string) => void;
  registry: Registry;
  toast: (message: string, tone?: 'ok' | 'error') => void;
}

export const AppContext = createContext<AppState | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp outside provider');
  return ctx;
}
