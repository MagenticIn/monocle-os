export interface Stage {
  id: string; workflow_version_id: string; key: string; name: string; short_name: string | null;
  ordinal: number; owner_role_id: string | null; owner_role_key?: string; owner_role_name?: string;
  is_pipeline_visible: boolean; source_note: string | null;
}
export interface Status {
  id: string; workflow_version_id: string; stage_id: string; key: string; name: string;
  ordinal: number; is_entry: boolean; is_terminal: boolean; is_repeatable: boolean;
  owner_role_id: string | null; source_note: string | null;
}
export interface Transition {
  id: string; workflow_version_id: string; key: string;
  from_status_id: string | null; to_status_id: string;
  label: string; verb: string | null; trigger_kind: string; trigger_ref: string | null;
  is_loop_back: boolean; allows_override: boolean; gate_note: string | null;
  refusal_message: string | null; ordinal: number; active: boolean; source_note: string | null;
}
export interface Overlay {
  id: string; key: string; name: string; pipeline_position: string;
  blocks_transitions: boolean; requires_reason_to_set: boolean; requires_reason_to_clear: boolean;
  set_by_note: string | null; clear_by_note: string | null; active: boolean; source_note: string | null;
}
export interface Effect {
  id: string; transition_id: string | null; stage_id: string | null; anchor_kind: string;
  ordinal: number; effect_kind: string; target_key: string | null; run_mode: string;
  is_required: boolean; applies_when_note: string | null; params: any; active: boolean;
}
export interface Finding {
  id: string; severity: 'error' | 'warning'; code: string;
  entity_type: string | null; entity_id: string | null; entity_key: string | null;
  path: string | null; message: string; waived: boolean; waiver_reason: string | null;
}
export interface Validation {
  id: string; result: 'pass' | 'pass_with_warnings' | 'fail';
  error_count: number; warning_count: number; ran_at: string; trigger: string; findings: Finding[];
}
export interface Version {
  id: string; version: number; status: 'draft' | 'validating' | 'published' | 'retired';
  label: string | null; published_at: string | null; content_hash: string | null;
  definition_key: string; definition_name: string; definition_description: string | null;
  cloned_from_version_id: string | null;
}
export interface MachinePayload {
  version: Version; stages: Stage[]; statuses: Status[]; transitions: Transition[];
  overlays: Overlay[]; effects: Effect[]; validation: Validation | null; editable: boolean;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly body: any) { super(message); }
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, { ...init, headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) } });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(body?.error ?? res.statusText, res.status, body);
  return body as T;
}
const post = <T,>(p: string, b?: any) => req<T>(p, { method: 'POST', body: JSON.stringify(b ?? {}) });
const patch = <T,>(p: string, b: any) => req<T>(p, { method: 'PATCH', body: JSON.stringify(b) });
const del = <T,>(p: string) => req<T>(p, { method: 'DELETE' });

export const api = {
  workflows: () => req<{ workflows: any[] }>('/workflows'),
  roles: () => req<{ roles: any[] }>('/roles'),
  surfaces: () => req<{ surfaces: any[] }>('/surfaces'),
  version: (id: string) => req<MachinePayload>(`/versions/${id}`),
  validate: (id: string) => post<Validation>(`/versions/${id}/validate`),
  publish: (id: string) => post<any>(`/versions/${id}/publish`),
  clone: (id: string, label: string) => post<{ id: string; version: number }>(`/versions/${id}/clone`, { label }),
  snapshot: (id: string) => req<any>(`/versions/${id}/snapshot`),
  diff: (id: string, against?: string) => req<any>(`/versions/${id}/diff${against ? `?against=${against}` : ''}`),

  addStage: (v: string, b: any) => post<Stage>(`/versions/${v}/stages`, b),
  addStatus: (v: string, b: any) => post<Status>(`/versions/${v}/statuses`, b),
  addTransition: (v: string, b: any) => post<Transition>(`/versions/${v}/transitions`, b),
  addEffect: (v: string, b: any) => post<Effect>(`/versions/${v}/effects`, b),

  patchStage: (id: string, b: any) => patch<Stage>(`/stages/${id}`, b),
  patchStatus: (id: string, b: any) => patch<Status>(`/statuses/${id}`, b),
  patchTransition: (id: string, b: any) => patch<Transition>(`/transitions/${id}`, b),
  patchOverlay: (id: string, b: any) => patch<Overlay>(`/overlays/${id}`, b),
  patchEffect: (id: string, b: any) => patch<Effect>(`/effects/${id}`, b),

  delStage: (id: string) => del(`/stages/${id}`),
  delStatus: (id: string) => del(`/statuses/${id}`),
  delTransition: (id: string) => del(`/transitions/${id}`),
  delEffect: (id: string) => del(`/effects/${id}`),

  waive: (id: string, reason: string) => post(`/findings/${id}/waive`, { reason }),
};

export const TRIGGER_KINDS = ['manual', 'email_sent', 'reply_recorded', 'system', 'webhook', 'schedule', 'portal'] as const;
export const EFFECT_KINDS = ['send_email', 'generate_document', 'order_vendor', 'open_review', 'set_field', 'assign_seat', 'start_schedule', 'open_branch'] as const;
