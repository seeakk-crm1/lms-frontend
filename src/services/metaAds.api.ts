import api from './api';

export interface MetaStatusData {
  status: 'NOT_CONNECTED' | 'CONNECTED' | 'REAUTH_REQUIRED' | 'PAUSED' | 'ERROR';
  accountName: string | null;
  connectedPagesCount: number;
  activeFormsCount: number;
  importedToday: number;
  importedMonth: number;
  failedImports: number;
  lastSync: string | null;
}

export interface MetaFieldMappingItem {
  metaFieldName: string;
  metaFieldLabel?: string;
  seeakkFieldKey: string;
}

export interface MetaFormConfigInput {
  enabled: boolean;
  defaultLeadStageId?: string | null;
  leadSourceId?: string | null;
  assignmentType: 'UNASSIGNED' | 'SPECIFIC_USER' | 'ROUND_ROBIN';
  assignmentUserId?: string | null;
  roundRobinUserIds?: string[];
  fieldMappings: MetaFieldMappingItem[];
}

export interface MetaAutomationInput {
  name: string;
  metaConnectionId?: string | null;
  metaPageConnectionId: string;
  metaFormId: string;
  formName?: string;
  enabled?: boolean;
  defaultLeadStageId?: string | null;
  leadSourceId?: string | null;
  assignmentType: 'UNASSIGNED' | 'SPECIFIC_USER' | 'ROUND_ROBIN';
  assignmentUserId?: string | null;
  roundRobinUserIds?: string[];
  fieldMappings: MetaFieldMappingItem[];
}

export const getMetaAuthUrl = async (): Promise<{ url: string }> => {
  const response = await api.get('/integrations/meta/auth-url');
  return response.data.data;
};

export const getMetaStatus = async (): Promise<MetaStatusData> => {
  const response = await api.get('/integrations/meta/status');
  return response.data.data;
};

export const getMetaPagesAndForms = async (): Promise<any[]> => {
  const response = await api.get('/integrations/meta/pages');
  return response.data.data;
};

export const saveMetaFormConfig = async (formId: string, payload: MetaFormConfigInput): Promise<any> => {
  const response = await api.put(`/integrations/meta/forms/${formId}`, payload);
  return response.data;
};

export const getMetaSyncActivity = async (): Promise<any[]> => {
  const response = await api.get('/integrations/meta/sync-activity');
  return response.data.data;
};

export const retryMetaFailedImport = async (importId: string): Promise<any> => {
  const response = await api.post(`/integrations/meta/sync-activity/${importId}/retry`);
  return response.data;
};

export const disconnectMeta = async (): Promise<any> => {
  const response = await api.post('/integrations/meta/disconnect');
  return response.data;
};

// Multi-Automation System API Clients
export const getMetaConnections = async (): Promise<any[]> => {
  const response = await api.get('/integrations/meta/connections');
  return response.data.data;
};

export const getMetaPagesForConnection = async (
  connectionId: string,
  options?: { signal?: AbortSignal; forceRefresh?: boolean },
): Promise<any[]> => {
  const response = await api.get(`/integrations/meta/connections/${connectionId}/pages`, {
    params: options?.forceRefresh ? { refresh: 'true', _t: Date.now() } : undefined,
    signal: options?.signal,
    _suppressGlobalErrorToast: true,
    _skipRetry: true,
  } as any);
  return Array.isArray(response.data?.data) ? response.data.data : [];
};

export type MetaPagesDiagnosticReason =
  | 'MISSING_PAGES_PERMISSION'
  | 'NO_GRANTED_PAGES'
  | 'PAGES_WITHOUT_USABLE_TOKEN'
  | 'META_ERROR';

/** Optional, non-sensitive explanation the backend adds when a Page sync saved 0 Pages. */
export interface MetaPagesDiagnostics {
  reason: MetaPagesDiagnosticReason;
  tokenType: string;
  pagesShowListGranted: boolean | null;
  counts: { discovered: number; tokenless: number; saved: number; pathA: number; pathB: number; pathC: number; pathD: number };
  metaErrorCode?: number;
  metaErrorSubcode?: number;
  identityLookupFailed: boolean;
  identityMetaErrorCode?: number;
  identityMetaErrorSubcode?: number;
}

/** Same request as getMetaPagesForConnection, also returning the optional `diagnostics` field. */
export const getMetaPagesForConnectionWithDiagnostics = async (
  connectionId: string,
  options?: { signal?: AbortSignal; forceRefresh?: boolean },
): Promise<{ pages: any[]; diagnostics: MetaPagesDiagnostics | null }> => {
  const response = await api.get(`/integrations/meta/connections/${connectionId}/pages`, {
    params: options?.forceRefresh ? { refresh: 'true', _t: Date.now() } : undefined,
    signal: options?.signal,
    _suppressGlobalErrorToast: true,
    _skipRetry: true,
  } as any);
  const diagnostics = response.data?.diagnostics;
  return {
    pages: Array.isArray(response.data?.data) ? response.data.data : [],
    diagnostics: diagnostics && typeof diagnostics === 'object' && typeof diagnostics.reason === 'string' ? diagnostics : null,
  };
};

/** Short, plain-language reason for 0 saved Pages (no IDs or names are ever included). */
export const describeMetaPagesDiagnostics = (d: MetaPagesDiagnostics | null | undefined): string => {
  if (!d) return '';
  const code = d.metaErrorCode ? ` (Meta code ${d.metaErrorCode}${d.metaErrorSubcode ? `/${d.metaErrorSubcode}` : ''})` : '';
  switch (d.reason) {
    case 'MISSING_PAGES_PERMISSION':
      return 'Meta did not grant the "Show a list of Pages" (pages_show_list) permission. Reconnect and allow access to your Pages.';
    case 'NO_GRANTED_PAGES':
      return 'Meta returned no Pages for this account. Reconnect and select at least one Page.';
    case 'PAGES_WITHOUT_USABLE_TOKEN':
      return `Meta returned ${d.counts?.tokenless || 'some'} Page(s) but no Page access token${code}. Check that this Facebook user has a task on the Page in Business settings, then Reconnect.`;
    case 'META_ERROR':
    default:
      return `Meta returned an error while listing Pages${code}. Retry, or Reconnect.`;
  }
};

export const getMetaPageForms = async (
  pageConnectionId: string,
  options?: { signal?: AbortSignal; forceRefresh?: boolean },
): Promise<any[]> => {
  const response = await api.get(`/integrations/meta/pages/${pageConnectionId}/forms`, {
    params: options?.forceRefresh ? { _t: Date.now() } : undefined,
    signal: options?.signal,
    _suppressGlobalErrorToast: true,
    _skipRetry: true,
  } as any);
  return Array.isArray(response.data?.data) ? response.data.data : [];
};

export const getMetaFormFields = async (
  pageConnectionId: string,
  metaFormId: string,
  options?: { signal?: AbortSignal },
): Promise<any[]> => {
  const response = await api.get(`/integrations/meta/pages/${pageConnectionId}/forms/${metaFormId}/fields`, {
    signal: options?.signal,
    _suppressGlobalErrorToast: true,
    _skipRetry: true,
  } as any);
  return Array.isArray(response.data?.data) ? response.data.data : [];
};

export const subscribeMetaPage = async (pageConnectionId: string): Promise<any> => {
  const response = await api.post(`/integrations/meta/pages/${pageConnectionId}/subscribe`);
  return response.data;
};

export const getSeeakkLeadFields = async (): Promise<any[]> => {
  const response = await api.get('/integrations/meta/seeakk-lead-fields');
  return response.data.data;
};

export const getMetaAutomations = async (): Promise<any[]> => {
  const response = await api.get('/integrations/meta/automations');
  return response.data.data;
};

export const createMetaAutomation = async (payload: MetaAutomationInput): Promise<any> => {
  const response = await api.post('/integrations/meta/automations', payload);
  return response.data;
};

export const getMetaAutomationById = async (id: string): Promise<any> => {
  const response = await api.get(`/integrations/meta/automations/${id}`);
  return response.data.data;
};

export const updateMetaAutomation = async (id: string, payload: Partial<MetaAutomationInput>): Promise<any> => {
  const response = await api.put(`/integrations/meta/automations/${id}`, payload);
  return response.data;
};

export const toggleMetaAutomation = async (id: string, enabled: boolean): Promise<any> => {
  const response = await api.patch(`/integrations/meta/automations/${id}/toggle`, { enabled });
  return response.data;
};

export const duplicateMetaAutomation = async (id: string): Promise<any> => {
  const response = await api.post(`/integrations/meta/automations/${id}/duplicate`);
  return response.data;
};

export const deleteMetaAutomation = async (id: string): Promise<any> => {
  const response = await api.delete(`/integrations/meta/automations/${id}`);
  return response.data;
};
