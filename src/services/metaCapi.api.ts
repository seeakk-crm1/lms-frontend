import api from './api';

/**
 * PO-71 Conversions API settings (backend phase D, `/api/integrations/meta/capi`, SYSTEM_CONFIG only).
 * The token is write-only: the backend never returns it, and this client never stores, logs or retries a request
 * that carries it. Errors are shown in the section itself, so the global error toast is switched off here.
 */

export type MetaCapiSendStatus = 'ACTIVE' | 'PAUSED_AUTH';

export interface MetaCapiStageView {
  id: string;
  name: string;
  isLOB: boolean;
  isClosed: boolean;
  status: string | null;
  /** Saved mapping: an event name, false ("don't send") or null (no mapping, the default applies). */
  mapping: string | false | null;
  /** What would be sent now; null = not sent. */
  effectiveEventName: string | null;
}

export interface MetaCapiSettingsView {
  enabled: boolean;
  enabledAt: string | null;
  datasetId: string | null;
  tokenSet: boolean;
  tokenUpdatedAt: string | null;
  stageEventMap: Record<string, string | false>;
  stages: MetaCapiStageView[];
  defaultLobEventName: string;
  sendStatus: MetaCapiSendStatus | string;
  pausedAt: string | null;
  rateLimitedUntil: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  tokenKeyConfigured: boolean;
  senderEnabled: boolean;
}

export interface MetaCapiStatusView {
  enabled: boolean;
  senderEnabled: boolean;
  tokenKeyConfigured: boolean;
  sendStatus: MetaCapiSendStatus | string;
  pausedAt: string | null;
  rateLimitedUntil: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  counts: Record<string, number>;
}

export interface MetaCapiTestResult {
  ok: boolean;
  /** `unverified`: the token may not read the dataset (normal for Events Manager tokens); `not_found`: wrong dataset ID. */
  kind: 'ok' | 'auth' | 'invalid' | 'not_found' | 'unverified' | 'rate_limit' | 'transient' | string;
  /** How the result was reached: by sending a test event (with a test code) or by reading the dataset. */
  verifiedBy?: 'test_event' | 'read';
  datasetName: string | null;
  error: string | null;
  traceId?: string | null;
  testEvent?: { sent: boolean; error: string | null; traceId?: string | null };
}

export interface MetaCapiSettingsUpdate {
  datasetId?: string | null;
  token?: string;
  clearToken?: true;
  stageEventMap?: Record<string, string | false>;
}

const quiet = { _suppressGlobalErrorToast: true } as any;
/** Writes are never repeated automatically: a repeat could send a second test event or the token twice. */
const quietOnce = { _suppressGlobalErrorToast: true, _skipRetry: true } as any;

export const META_CAPI_SETTINGS_KEY = ['meta-capi', 'settings'] as const;
export const META_CAPI_STATUS_KEY = ['meta-capi', 'status'] as const;

export const getMetaCapiSettings = async (): Promise<MetaCapiSettingsView> => {
  const response = await api.get('/integrations/meta/capi/settings', quiet);
  return response.data.data;
};

export const getMetaCapiStatus = async (): Promise<MetaCapiStatusView> => {
  const response = await api.get('/integrations/meta/capi/status', quiet);
  return response.data.data;
};

export const updateMetaCapiSettings = async (payload: MetaCapiSettingsUpdate): Promise<MetaCapiSettingsView> => {
  const response = await api.put('/integrations/meta/capi/settings', payload, quietOnce);
  return response.data.data;
};

export const enableMetaCapi = async (): Promise<MetaCapiSettingsView> => {
  const response = await api.post('/integrations/meta/capi/enable', {}, quietOnce);
  return response.data.data;
};

export const disableMetaCapi = async (): Promise<MetaCapiSettingsView> => {
  const response = await api.post('/integrations/meta/capi/disable', {}, quietOnce);
  return response.data.data;
};

export const resumeMetaCapi = async (): Promise<MetaCapiSettingsView> => {
  const response = await api.post('/integrations/meta/capi/resume', {}, quietOnce);
  return response.data.data;
};

export const testMetaCapiConnection = async (testEventCode?: string): Promise<MetaCapiTestResult> => {
  const response = await api.post('/integrations/meta/capi/test', testEventCode ? { testEventCode } : {}, quietOnce);
  return response.data.data;
};

// ------------------------------------------------------------------------------------------------
// PO-71 v2: professional funnel setup (multiple connections, funnel rules, event log).
// Same base path and envelope as above. Writes never retry automatically (a repeat could send a test event twice).
// ------------------------------------------------------------------------------------------------

const CAPI_BASE = '/integrations/meta/capi';

export type CapiRuleType = 'POSITIVE' | 'NEGATIVE';
export type CapiSendStatus = 'ACTIVE' | 'PAUSED_AUTH';
export type CapiTestKind = 'ok' | 'auth' | 'invalid' | 'not_found' | 'unverified' | 'rate_limit' | 'transient';
export type CapiEventStatus = 'PENDING' | 'SENDING' | 'SENT' | 'FAILED' | 'SKIPPED_TOO_OLD' | 'SKIPPED_NOT_MAPPED' | (string & {});

export interface CapiConnectionView {
  id: string;
  name: string;
  datasetId: string | null;
  tokenSet: boolean;
  tokenUpdatedAt: string | null;
  allPages: boolean;
  metaPageIds: string[];
  enabled: boolean;
  enabledAt: string | null;
  sendStatus: CapiSendStatus | string;
  pausedAt: string | null;
  rateLimitedUntil: string | null;
  lastSuccessAt: string | null;
  /** Sanitised by the server, at most 500 characters. */
  lastError: string | null;
  ruleCount: number;
  updatedAt: string;
}

export interface CapiRuleStage {
  stageId: string;
  stageName: string;
  substageId: string | null;
  substageName: string | null;
}

export interface CapiRuleFilters {
  metaPageIds: string[];
  metaFormIds: string[];
  leadSourceIds: string[];
}

export interface CapiRuleView {
  id: string;
  connectionId: string;
  eventName: string;
  type: CapiRuleType;
  stages: CapiRuleStage[];
  filters: CapiRuleFilters;
  updatedAt: string;
}

export interface CapiOverviewConnection {
  id: string;
  name: string;
  enabled: boolean;
  sendStatus: CapiSendStatus | string;
  allPages: boolean;
  pageCount: number;
  ruleCount: number;
  lastSuccessAt: string | null;
  lastError: string | null;
}

export interface CapiOverview {
  configured: boolean;
  liveConnections: number;
  pausedConnections: number;
  senderEnabled: boolean;
  tokenKeyConfigured: boolean;
  countsLast30Days: Record<string, number>;
  lastSuccessAt: string | null;
  lastError: string | null;
  connections: CapiOverviewConnection[];
}

export interface CapiOptionsStage {
  id: string;
  name: string;
  isLOB: boolean;
  isClosed: boolean;
  order: number;
  substages: { id: string; name: string }[];
}

export interface CapiOptions {
  initialEvent: 'initial_lead' | string;
  stages: CapiOptionsStage[];
  leadSources: { id: string; name: string }[];
  metaPages: { metaPageId: string; pageName: string }[];
  metaForms: { metaFormId: string; formName: string; metaPageId: string }[];
}

export interface CapiConnectionTestResult {
  ok: boolean;
  kind: CapiTestKind | string;
  verifiedBy: 'test_event' | 'read';
  datasetName: string | null;
  error: string | null;
  traceId: string | null;
  testEvent?: { sent: boolean; error: string | null; traceId?: string | null };
}

export interface CapiTestSendResult {
  ok: boolean;
  kind: CapiTestKind | string;
  eventName: string;
  eventsReceived: number | null;
  traceId: string | null;
  error: string | null;
  /** Which imported Meta lead was used for the test (a test lead ID only). */
  metaLeadId: string | null;
}

export interface CapiEventItem {
  id: string;
  connectionId: string;
  connectionName: string;
  metaLeadId: string;
  eventName: string;
  status: CapiEventStatus;
  attempts: number;
  eventTime: string;
  sentAt: string | null;
  traceId: string | null;
  eventsReceived: number | null;
  skipReason: string | null;
  lastError: string | null;
  leadVisible: boolean;
  lead: { id: string; name: string } | null;
}

export interface CapiEventPage {
  items: CapiEventItem[];
  page: number;
  pageSize: number;
  total: number;
}

export interface CapiEventQuery {
  connectionId?: string;
  status?: string;
  eventName?: string;
  /** ISO instants (start of the first day, end of the last day in the workspace time zone). */
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

/** Connection write body. The token is write-only: send it once, never store or log it. */
export interface CapiConnectionInput {
  name?: string;
  datasetId?: string;
  token?: string;
  clearToken?: true;
  allPages?: boolean;
  metaPageIds?: string[];
}

export interface CapiRuleInput {
  connectionId: string;
  eventName: string;
  type: CapiRuleType;
  stages: { stageId: string; substageId: string | null }[];
  filters: CapiRuleFilters;
}

export const META_CAPI_V2_KEYS = {
  overview: ['meta-capi-v2', 'overview'] as const,
  options: ['meta-capi-v2', 'options'] as const,
  connections: ['meta-capi-v2', 'connections'] as const,
  rules: (connectionId: string) => ['meta-capi-v2', 'rules', connectionId] as const,
  rulesAll: ['meta-capi-v2', 'rules'] as const,
  events: (query: CapiEventQuery) => ['meta-capi-v2', 'events', query] as const,
  eventsAll: ['meta-capi-v2', 'events'] as const,
};

export const getCapiOverview = async (): Promise<CapiOverview> => {
  const response = await api.get(`${CAPI_BASE}/overview`, quiet);
  return response.data.data;
};

export const getCapiOptions = async (): Promise<CapiOptions> => {
  const response = await api.get(`${CAPI_BASE}/options`, quiet);
  return response.data.data;
};

export const listCapiConnections = async (): Promise<CapiConnectionView[]> => {
  const response = await api.get(`${CAPI_BASE}/connections`, quiet);
  return response.data.data.connections;
};

export const createCapiConnection = async (payload: CapiConnectionInput): Promise<CapiConnectionView> => {
  const response = await api.post(`${CAPI_BASE}/connections`, payload, quietOnce);
  return response.data.data;
};

export const updateCapiConnection = async (id: string, payload: CapiConnectionInput): Promise<CapiConnectionView> => {
  const response = await api.put(`${CAPI_BASE}/connections/${encodeURIComponent(id)}`, payload, quietOnce);
  return response.data.data;
};

export const deleteCapiConnection = async (id: string): Promise<{ deleted: true }> => {
  const response = await api.delete(`${CAPI_BASE}/connections/${encodeURIComponent(id)}`, quietOnce);
  return response.data.data;
};

export const enableCapiConnection = async (id: string): Promise<CapiConnectionView> => {
  const response = await api.post(`${CAPI_BASE}/connections/${encodeURIComponent(id)}/enable`, {}, quietOnce);
  return response.data.data;
};

export const disableCapiConnection = async (id: string): Promise<CapiConnectionView> => {
  const response = await api.post(`${CAPI_BASE}/connections/${encodeURIComponent(id)}/disable`, {}, quietOnce);
  return response.data.data;
};

export const resumeCapiConnection = async (id: string): Promise<CapiConnectionView> => {
  const response = await api.post(`${CAPI_BASE}/connections/${encodeURIComponent(id)}/resume`, {}, quietOnce);
  return response.data.data;
};

export const testCapiConnection = async (id: string, testEventCode?: string): Promise<CapiConnectionTestResult> => {
  const response = await api.post(
    `${CAPI_BASE}/connections/${encodeURIComponent(id)}/test`,
    testEventCode ? { testEventCode } : {},
    quietOnce,
  );
  return response.data.data;
};

export const listCapiRules = async (connectionId: string): Promise<CapiRuleView[]> => {
  const response = await api.get(`${CAPI_BASE}/rules`, { ...quiet, params: { connectionId } });
  return response.data.data.rules;
};

export const createCapiRule = async (payload: CapiRuleInput): Promise<CapiRuleView> => {
  const response = await api.post(`${CAPI_BASE}/rules`, payload, quietOnce);
  return response.data.data;
};

export const updateCapiRule = async (id: string, payload: CapiRuleInput): Promise<CapiRuleView> => {
  const response = await api.put(`${CAPI_BASE}/rules/${encodeURIComponent(id)}`, payload, quietOnce);
  return response.data.data;
};

export const deleteCapiRule = async (id: string): Promise<{ deleted: true }> => {
  const response = await api.delete(`${CAPI_BASE}/rules/${encodeURIComponent(id)}`, quietOnce);
  return response.data.data;
};

/** Sends one real-format event to Meta's test pipeline. `testEventCode` is required by the server. */
export const testSendCapi = async (payload: {
  connectionId: string;
  eventName: string;
  testEventCode: string;
}): Promise<CapiTestSendResult> => {
  const response = await api.post(`${CAPI_BASE}/test-send`, payload, quietOnce);
  return response.data.data;
};

export const listCapiEvents = async (query: CapiEventQuery): Promise<CapiEventPage> => {
  const params: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params[key] = value as string | number;
  }
  const response = await api.get(`${CAPI_BASE}/events`, { ...quiet, params });
  return response.data.data;
};

export const retryFailedCapiEvents = async (connectionId?: string): Promise<{ requeued: number }> => {
  const response = await api.post(`${CAPI_BASE}/events/retry-failed`, connectionId ? { connectionId } : {}, quietOnce);
  return response.data.data;
};
