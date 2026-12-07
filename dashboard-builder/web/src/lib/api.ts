/* The API client. One place that knows the shape of a response, so a route
   change is a compile error rather than a blank panel. */

export interface Column { name: string; type: 'number' | 'text' | 'date' | 'boolean'; sqlType?: string }
export interface PlanStep {
  nodeKey: string; type: string; label: string; cte: string;
  sql: string; note: string; columnsAfter: Column[];
}
export interface Scope { role: string; label: string; conditions: any[] }
export interface RunResult {
  ok: boolean;
  rows?: Record<string, any>[];
  columns?: Column[];
  sql?: string; params?: any[];
  plan?: PlanStep[]; scope?: Scope; unreachable?: string[];
  ms?: number;
  error?: { message: string; nodeKey?: string };
}
export interface WorkflowNode {
  key: string; type: string; label: string | null;
  config: Record<string, any>; pos_x: number; pos_y: number;
}
export interface Workflow {
  id: number; key: string; name: string; description: string | null;
  datasource_key: string; state: string; version: number; updated_at: string;
  datasource: { key: string; label: string; schema_name: string; relation_name: string;
                description: string | null; row_scopes: Record<string, { label: string; conditions: any[] }> };
  columns: Column[];
  nodes: WorkflowNode[];
  edges: { from_key: string; to_key: string }[];
  order?: string[];
}
export interface Widget {
  id: number; workflow_key: string; title: string; subtitle: string | null;
  kind: 'kpi' | 'bar' | 'column' | 'line' | 'donut' | 'table';
  encoding: Record<string, any>;
  grid_x: number; grid_y: number; grid_w: number; grid_h: number;
  workflow_name: string; workflow_description: string | null;
}
export interface Dashboard {
  id: number; key: string; name: string; description: string | null;
  updated_at: string; widgets: Widget[];
}
export interface DashboardData {
  dashboard: { key: string; name: string; description: string | null };
  widgets: Widget[];
  results: (RunResult & { widget_id: number })[];
  role: string; ms: number; generated_at: string;
}
export interface TourStep {
  id: string; title: string; body: string;
  target?: string; placement?: string; waitFor?: string; settle?: number;
  action?: { do: 'click' | 'command'; target?: string; name?: string; args?: any };
}
export interface Tutorial { key: string; title: string; subtitle: string; est_seconds: number; steps: TourStep[] }

class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly body: any) { super(message); }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(body?.error ?? res.statusText, res.status, body);
  return body as T;
}

const get  = <T,>(p: string) => request<T>(p);
const post = <T,>(p: string, body?: any) => request<T>(p, { method: 'POST', body: JSON.stringify(body ?? {}) });
const patch = <T,>(p: string, body: any) => request<T>(p, { method: 'PATCH', body: JSON.stringify(body) });
const del  = <T,>(p: string) => request<T>(p, { method: 'DELETE' });

export const api = {
  health:   () => get<{ ok: boolean; postgres: string }>('/health'),
  registry: () => get<any>('/registry'),

  datasources: () => get<{ datasources: any[] }>('/datasources'),
  preview: (key: string, role: string, limit = 25) =>
    get<any>(`/datasources/${key}/preview?role=${role}&limit=${limit}`),

  workflows:    () => get<{ workflows: any[] }>('/workflows'),
  workflow:     (key: string) => get<Workflow>(`/workflows/${key}`),
  createWorkflow: (body: any) => post<Workflow>('/workflows', body),
  patchWorkflow:  (key: string, body: any) => patch<Workflow>(`/workflows/${key}`, body),
  deleteWorkflow: (key: string) => del<{ ok: true }>(`/workflows/${key}`),
  addNode:      (key: string, body: any) => post<Workflow & { added: string }>(`/workflows/${key}/nodes`, body),
  patchNode:    (key: string, nodeKey: string, body: any) => patch<Workflow>(`/workflows/${key}/nodes/${nodeKey}`, body),
  deleteNode:   (key: string, nodeKey: string) => del<Workflow>(`/workflows/${key}/nodes/${nodeKey}`),
  tidy:         (key: string) => post<Workflow>(`/workflows/${key}/tidy`),
  compile:      (key: string, role: string) => post<RunResult>(`/workflows/${key}/compile?role=${role}`),
  run:          (key: string, role: string) => post<RunResult>(`/workflows/${key}/run?role=${role}`),

  dashboards:   () => get<{ dashboards: any[] }>('/dashboards'),
  dashboard:    (key: string) => get<Dashboard>(`/dashboards/${key}`),
  createDashboard: (body: any) => post<Dashboard>('/dashboards', body),
  deleteDashboard: (key: string) => del<{ ok: true }>(`/dashboards/${key}`),
  dashboardData: (key: string, role: string) => get<DashboardData>(`/dashboards/${key}/data?role=${role}`),
  addWidget:    (key: string, body: any) => post<Dashboard>(`/dashboards/${key}/widgets`, body),
  patchWidget:  (key: string, id: number, body: any) => patch<Dashboard>(`/dashboards/${key}/widgets/${id}`, body),
  deleteWidget: (key: string, id: number) => del<Dashboard>(`/dashboards/${key}/widgets/${id}`),
  snapshot:     (key: string, role: string) => post<any>(`/dashboards/${key}/snapshot?role=${role}`),

  tutorials:    () => get<{ tutorials: any[] }>('/tutorials'),
  tutorial:     (key: string) => get<Tutorial>(`/tutorials/${key}`),
  resetTour:    () => post<any>('/tutorials/reset'),

  activity:     () => get<{ runs: any[]; events: any[] }>('/activity'),
};
