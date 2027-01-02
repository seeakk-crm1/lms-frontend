import api from './api';

/** Incoming WhatsApp messages (Cloud API). Not the wa.me links: those are in whatsappTemplates.api.ts. */

export type WhatsAppChatFilter = 'all' | 'matched' | 'unmatched' | 'ads';
/** mine: assigned to me. unassigned: in the central inbox, waiting for a salesperson. */
export type WhatsAppChatScope = 'all' | 'mine' | 'unassigned';

export interface WhatsAppChat {
  id: string;
  customerName: string | null;
  username: string | null;
  /** Null when the customer uses a WhatsApp username and Meta hides the number */
  customerPhone: string | null;
  lastMessageAt: string;
  lastMessage: { type: string; text: string | null } | null;
  /** Null = unmatched */
  lead: { id: string; name: string; stage: string | null; assignedTo: string | null } | null;
  isFromAd: boolean;
  /** Customer messages the signed-in user has not read. Each user has their own count. */
  unreadCount: number;
  /** When someone last used Clear Chat. The messages were removed from SEEAKK only. */
  clearedAt?: string | null;
  /** The salesperson responsible for the chat. Null = unassigned. */
  assignedTo?: { id: string; name: string | null } | null;
  assignedAt?: string | null;
  /** The customer gets no automatic messages. Staff can still reply. */
  optedOut?: boolean;
}

/** A salesperson a chat can be assigned to. Names only; staff numbers are never sent to the browser. */
export interface WhatsAppAssignee {
  id: string;
  name: string;
}

export interface WhatsAppAssignmentEntry {
  id: string;
  method: 'MANUAL' | 'LEAD_OWNER' | 'ROUND_ROBIN' | 'UNASSIGNED';
  createdAt: string;
  assignedTo: string | null;
  previous: string | null;
  assignedBy: string | null;
}

export interface WhatsAppAssignmentSettings {
  autoAssignMode: 'OFF' | 'ROUND_ROBIN';
  autoAssignUserIds: string[];
  introOnAssign: boolean;
  introTemplate: string | null;
  defaultIntroTemplate: string;
  introMetaTemplateName: string | null;
  introMetaTemplateLanguage: string | null;
  users: Array<WhatsAppAssignee & { hasStaffPhone: boolean }>;
}

/** Messages are kept in SEEAKK for this many days, then removed from SEEAKK (WhatsApp keeps them). */
export const WHATSAPP_RETENTION_DAYS = 7;

/** A saved reply for the @ menu, filled in for the chat's lead */
export interface WhatsAppChatTemplate {
  id: string;
  name: string;
  text: string;
}

export interface WhatsAppAutomationSettings {
  welcomeOnFirstMessage: boolean;
  welcomeOnLeadCreated: boolean;
  thankYouOnLeadClosed: boolean;
  thankYouTemplateId: string | null;
  hasActiveWelcomeTemplate: boolean;
  thankYouTemplates: Array<{ id: string; name: string }>;
}

export interface WhatsAppAd {
  sourceType: string | null;
  sourceId: string | null;
  sourceUrl: string | null;
  headline: string | null;
  body: string | null;
}

/** A photo, video, audio, voice message or document. The file itself is fetched only when it is shown. */
export interface WhatsAppMedia {
  /** PENDING: still being fetched from WhatsApp. FAILED: WhatsApp did not deliver it. */
  status: 'PENDING' | 'STORED' | 'FAILED';
  mimeType: string | null;
  fileName: string | null;
  size: number | null;
  durationSec: number | null;
  voice: boolean;
  /** False: the content is not a known file type, so it is offered only as a download */
  verified: boolean;
  typeMismatch: boolean;
}

export interface WhatsAppChatMessage {
  id: string;
  conversationId: string;
  type: string;
  text: string | null;
  fileName: string | null;
  mimeType: string | null;
  hasMedia: boolean;
  direction: 'INBOUND' | 'OUTBOUND';
  status: 'PENDING' | 'SENDING' | 'RECEIVED' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED' | 'MOCKED';
  statusAt: string | null;
  deliveryErrorCode: string | null;
  sentAt: string;
  referral: WhatsAppAd | null;
  media?: WhatsAppMedia | null;
  /** A failed message that WhatsApp certainly did not get, so sending it again is safe */
  canRetry?: boolean;
}

export interface WhatsAppLeadCandidate {
  id: string;
  name: string;
}

export interface WhatsAppMatchResult {
  chat: WhatsAppChat;
  candidates: WhatsAppLeadCandidate[];
  ambiguous: boolean;
}

export interface WhatsAppConnectionView {
  webhookUrl: string | null;
  serverReady: boolean;
  /** Meta's Embedded Signup. mock: local test mode, nothing is sent to Meta. */
  embeddedSignup?: { available: boolean; mock: boolean; appId: string | null; configurationId: string | null; graphApiVersion: string };
  connection: {
    connectionMethod?: 'MANUAL' | 'EMBEDDED_SIGNUP' | 'MOCK';
    coexistence?: boolean;
    /** TOKEN_INVALID: Meta refused the stored token; the company must reconnect. DISCONNECTED: unlinked in the Business app */
    status?: 'CONNECTED' | 'TOKEN_INVALID' | 'DISCONNECTED';
    /** Coexistence: Meta's one-time import of the phone's contacts and recent chats, possible for 24 hours */
    appSync?: 'DONE' | 'PENDING' | 'EXPIRED';
    businessAccountId: string;
    phoneNumberId: string;
    displayPhoneNumber: string | null;
    verifiedName: string | null;
    webhookSubscribed: boolean;
    connectedAt: string;
  } | null;
}

export interface ConnectWhatsAppPayload {
  businessAccountId: string;
  phoneNumberId: string;
  accessToken: string;
}

export const WHATSAPP_CHATS_KEY = ['whatsapp-chats'] as const;
export const WHATSAPP_CONNECTION_KEY = ['whatsapp-connection'] as const;

const BASE = '/integrations/whatsapp';
// The pages show errors themselves, and a connect request with a token is never repeated automatically
const quiet = { _suppressGlobalErrorToast: true } as any;
const quietOnce = { _suppressGlobalErrorToast: true, _skipRetry: true } as any;

export const getWhatsAppChats = async (params: {
  page: number;
  search: string;
  filter: WhatsAppChatFilter;
  scope?: WhatsAppChatScope;
  /** Managers: the chats of one salesperson */
  assignedToId?: string;
}): Promise<{ items: WhatsAppChat[]; pagination: { page: number; limit: number; total: number } }> =>
  (await api.get(`${BASE}/conversations`, { ...quiet, params })).data.data;

export const getWhatsAppChat = async (id: string): Promise<WhatsAppChat> =>
  (await api.get(`${BASE}/conversations/${encodeURIComponent(id)}`, quiet)).data.data;

/** Newest first */
export const getWhatsAppMessages = async (
  id: string,
  before?: string,
): Promise<{ items: WhatsAppChatMessage[]; hasMore: boolean }> =>
  (await api.get(`${BASE}/conversations/${encodeURIComponent(id)}/messages`, { ...quiet, params: { before } })).data.data;

/** Marks every customer message up to and including `throughMessageId` read, for the signed-in user only */
export const markWhatsAppConversationRead = async (id: string, throughMessageId: string): Promise<number> =>
  (await api.post(`${BASE}/conversations/${encodeURIComponent(id)}/read`, { throughMessageId }, quietOnce)).data.data;

export const matchWhatsAppChat = async (id: string, leadId?: string): Promise<WhatsAppMatchResult> =>
  (await api.post(`${BASE}/conversations/${encodeURIComponent(id)}/match`, leadId ? { leadId } : {}, quietOnce)).data.data;

export const sendWhatsAppMessage = async (id: string, text: string): Promise<WhatsAppChatMessage> =>
  (await api.post(`${BASE}/conversations/${encodeURIComponent(id)}/messages`, { text }, quietOnce)).data.data;

export const getWhatsAppMessageMedia = async (conversationId: string, messageId: string, download = false): Promise<Blob> =>
  (await api.get(`${BASE}/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}/media`, {
    ...quiet,
    params: download ? { download: 1 } : undefined,
    responseType: 'blob',
    timeout: 10 * 60_000,
  })).data;

export interface SendWhatsAppFileOptions {
  caption?: string;
  /** Recorded in the chat: sent as a voice note */
  voice?: boolean;
  durationSec?: number;
  onProgress?: (percent: number) => void;
}

export const sendWhatsAppFile = async (id: string, file: Blob, fileName: string, options: SendWhatsAppFileOptions = {}): Promise<WhatsAppChatMessage> => {
  const form = new FormData();
  if (options.caption) form.append('caption', options.caption);
  if (options.voice) form.append('voice', 'true');
  if (options.durationSec !== undefined) form.append('durationSec', String(Math.round(options.durationSec)));
  form.append('file', file, fileName);
  return (await api.post(`${BASE}/conversations/${encodeURIComponent(id)}/media`, form, {
    ...quietOnce,
    // As the CRM's other uploads: axios then sends the form with its boundary, not as JSON
    headers: { 'Content-Type': 'multipart/form-data' },
    // Files up to 100 MB on a slow connection
    timeout: 15 * 60_000,
    onUploadProgress: (event) => {
      if (event.total) options.onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    },
  })).data.data;
};

export const retryWhatsAppMessage = async (id: string, messageId: string): Promise<WhatsAppChatMessage> =>
  (await api.post(`${BASE}/conversations/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}/retry`, {}, quietOnce)).data.data;

export const getWhatsAppChatTemplates = async (id: string): Promise<WhatsAppChatTemplate[]> =>
  (await api.get(`${BASE}/conversations/${encodeURIComponent(id)}/templates`, { ...quiet, params: { category: 'Thank You' } })).data.data;

/** Removes the chat's messages from SEEAKK. WhatsApp itself is not changed. */
export const clearWhatsAppChat = async (id: string): Promise<{ removed: number; remaining: number; clearedAt: string }> =>
  (await api.post(`${BASE}/conversations/${encodeURIComponent(id)}/clear`, {}, quietOnce)).data.data;

export const WHATSAPP_AUTOMATION_KEY = ['whatsapp-automation'] as const;
export const getWhatsAppAutomation = async (): Promise<WhatsAppAutomationSettings> =>
  (await api.get(`${BASE}/automation`, quiet)).data.data;
export const updateWhatsAppAutomation = async (
  changes: Partial<Pick<WhatsAppAutomationSettings, 'welcomeOnFirstMessage' | 'welcomeOnLeadCreated' | 'thankYouOnLeadClosed' | 'thankYouTemplateId'>>,
): Promise<WhatsAppAutomationSettings> => (await api.put(`${BASE}/automation`, changes, quietOnce)).data.data;

export const getWhatsAppConnection = async (): Promise<WhatsAppConnectionView> =>
  (await api.get(`${BASE}/connection`, quiet)).data.data;

export const connectWhatsApp = async (payload: ConnectWhatsAppPayload): Promise<WhatsAppConnectionView> =>
  (await api.put(`${BASE}/connection`, payload, quietOnce)).data.data;

export const disconnectWhatsApp = async (): Promise<WhatsAppConnectionView> =>
  (await api.delete(`${BASE}/connection`, quietOnce)).data.data;

export interface EmbeddedSignupPayload {
  code: string;
  businessAccountId: string;
  /** Meta leaves it out after a Coexistence signup */
  phoneNumberId?: string;
  coexistence: boolean;
  pin?: string;
}
export const completeWhatsAppEmbeddedSignup = async (payload: EmbeddedSignupPayload): Promise<WhatsAppConnectionView> =>
  (await api.post(`${BASE}/connection/embedded-signup`, payload, quietOnce)).data.data;
export const retryWhatsAppAppSync = async (): Promise<WhatsAppConnectionView> =>
  (await api.post(`${BASE}/connection/app-sync`, {}, quietOnce)).data.data;

// ---- Team inbox ----
export const WHATSAPP_ASSIGNEES_KEY = ['whatsapp-assignees'] as const;
export const WHATSAPP_ASSIGNMENT_KEY = ['whatsapp-assignment'] as const;

export const getWhatsAppAssignees = async (): Promise<WhatsAppAssignee[]> =>
  (await api.get(`${BASE}/assignees`, quiet)).data.data;

export const assignWhatsAppChat = async (
  id: string,
  userId: string | null,
): Promise<{ changed: boolean; introduction: { status?: string; outcome?: string; reason?: string | null } | null }> =>
  (await api.put(`${BASE}/conversations/${encodeURIComponent(id)}/assignee`, { userId }, quietOnce)).data.data;

export const getWhatsAppAssignmentHistory = async (id: string): Promise<WhatsAppAssignmentEntry[]> =>
  (await api.get(`${BASE}/conversations/${encodeURIComponent(id)}/assignments`, quiet)).data.data;

export const getWhatsAppAssignmentSettings = async (): Promise<WhatsAppAssignmentSettings> =>
  (await api.get(`${BASE}/assignment`, quiet)).data.data;

export const updateWhatsAppAssignmentSettings = async (
  changes: Partial<Pick<WhatsAppAssignmentSettings, 'autoAssignMode' | 'autoAssignUserIds' | 'introOnAssign' | 'introTemplate' | 'introMetaTemplateName' | 'introMetaTemplateLanguage'>>,
): Promise<WhatsAppAssignmentSettings> => (await api.put(`${BASE}/assignment`, changes, quietOnce)).data.data;

export const getWhatsAppErrorText = (error: any): string => {
  const { status, data } = error?.response ?? {};
  if (!status) return 'SEEAKK could not be reached. Check the connection and try again.';
  return status < 500 && data?.message ? data.message : 'Something went wrong on our side. Try again in a moment.';
};
