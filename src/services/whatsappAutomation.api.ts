import api from './api';

/** WhatsApp templates sent by workflows, and customers who want no automatic messages (PO-78, phase 3) */

export interface WhatsAppMessageTemplate {
  name: string;
  language: string;
  category: string;
  status: string;
  header: string | null;
  body: string | null;
  footer: string | null;
  buttons: string[];
  /** "1", "2" or names such as "first_name" */
  variables: string[];
  selectable: boolean;
  /** Why it cannot be chosen */
  reason: string | null;
}

export interface WhatsAppMessageTemplates {
  connected: boolean;
  syncedAt: string | null;
  items: WhatsAppMessageTemplate[];
}

export interface WorkflowMessageSettings {
  enabled: boolean;
  /** The off switch for the whole server */
  switchedOffOnServer: boolean;
  consent: { at: string; by: string } | null;
  dailyCap: number;
  sentToday: number;
  builtInKeywords: string[];
  optOutKeywords: string[];
}

export interface LeadOptOut {
  /** False: the lead has no usable phone number */
  available: boolean;
  optedOut: boolean;
  source: 'KEYWORD' | 'MANUAL' | null;
  since: string | null;
}

export const WHATSAPP_MESSAGE_TEMPLATES_KEY = ['whatsapp-message-templates'] as const;
export const WORKFLOW_MESSAGES_KEY = ['whatsapp-workflow-messages'] as const;
export const LEAD_OPT_OUT_KEY = ['whatsapp-lead-opt-out'] as const;

const BASE = '/integrations/whatsapp';
// The pages show errors themselves
const quiet = { _suppressGlobalErrorToast: true } as any;
const quietOnce = { _suppressGlobalErrorToast: true, _skipRetry: true } as any;

export const getMessageTemplates = async (): Promise<WhatsAppMessageTemplates> =>
  (await api.get(`${BASE}/message-templates`, quiet)).data.data;
export const refreshMessageTemplates = async (): Promise<WhatsAppMessageTemplates> =>
  (await api.post(`${BASE}/message-templates/refresh`, {}, { ...quietOnce, timeout: 60_000 })).data.data;

export const getWorkflowMessageSettings = async (): Promise<WorkflowMessageSettings> =>
  (await api.get(`${BASE}/workflow-messages`, quiet)).data.data;
export const updateWorkflowMessageSettings = async (
  changes: { enabled?: boolean; consent?: boolean; dailyCap?: number; optOutKeywords?: string[] },
): Promise<WorkflowMessageSettings> => (await api.put(`${BASE}/workflow-messages`, changes, quietOnce)).data.data;

export const setChatOptOut = async (chatId: string, optedOut: boolean): Promise<unknown> =>
  (await api.put(`${BASE}/conversations/${encodeURIComponent(chatId)}/opt-out`, { optedOut }, quietOnce)).data.data;
export const getLeadOptOut = async (leadId: string): Promise<LeadOptOut> =>
  (await api.get(`${BASE}/leads/${encodeURIComponent(leadId)}/opt-out`, quiet)).data.data;
export const setLeadOptOut = async (leadId: string, optedOut: boolean): Promise<LeadOptOut> =>
  (await api.put(`${BASE}/leads/${encodeURIComponent(leadId)}/opt-out`, { optedOut }, quietOnce)).data.data;
