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
