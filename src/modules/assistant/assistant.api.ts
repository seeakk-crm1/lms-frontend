import type {
  Action,
  ChatMessage,
  CompanyDocument,
  Conversation,
  ConversationList,
  DailyReportSettings,
  Features,
  Report,
  Source,
  UsageSummary,
} from './types'

export interface AssistantApi {
  listConversations(search: string): Promise<ConversationList>
  getConversation(
    id: string
  ): Promise<Conversation & { messages: ChatMessage[] }>
  renameConversation(id: string, title: string): Promise<void>
  deleteConversation(id: string): Promise<void>
  sendChat(
    message: string,
    conversationId: string | null,
    requestId: string
  ): Promise<{
    conversationId: string
    answer: string
    sources?: Source[]
    action?: Action
    report?: Report
  }>
  getFeatures(): Promise<Features>
  confirmAction(id: string, values: Record<string, string>): Promise<Action>
  cancelAction(id: string): Promise<Action>
  getReport(from: string, to: string): Promise<Report>
  exportReport(
    from: string,
    to: string,
    format: 'pdf' | 'xlsx'
  ): Promise<{ name: string; file: Blob }>
  getDailySettings(): Promise<DailyReportSettings>
  updateDailySettings(
    enabled: boolean,
    hour: number
  ): Promise<DailyReportSettings>
  getDailyReport(): Promise<Report>
  getUsage(days: number): Promise<UsageSummary>
  listDocuments(): Promise<CompanyDocument[]>
  uploadDocument(file: File): Promise<void>
  downloadDocument(id: string): Promise<Blob>
  deleteDocument(id: string): Promise<void>
}

/** An error whose message can be shown to the user. */
export class AssistantError extends Error {}

const GENERAL_ERROR = 'Unable to get a response. Please try again.'

export function getErrorMessage(error: unknown) {
  return error instanceof AssistantError ? error.message : GENERAL_ERROR
}

// Compared directly with the variable, so a build without mock mode does not
// contain the made-up answers at all.
async function connect(): Promise<AssistantApi> {
  if (import.meta.env.VITE_ASSISTANT_MODE === 'mock') {
    return (await import('./assistant.mock')).mockApi
  }
  return (await import('./assistant.live')).liveApi
}

export const listConversations: AssistantApi['listConversations'] = async (
  search
) => (await connect()).listConversations(search)

export const getConversation: AssistantApi['getConversation'] = async (id) =>
  (await connect()).getConversation(id)

export const renameConversation: AssistantApi['renameConversation'] = async (
  id,
  title
) => (await connect()).renameConversation(id, title)

export const deleteConversation: AssistantApi['deleteConversation'] = async (
  id
) => (await connect()).deleteConversation(id)

export const sendChat: AssistantApi['sendChat'] = async (
  message,
  conversationId,
  requestId
) => (await connect()).sendChat(message, conversationId, requestId)

export const getFeatures: AssistantApi['getFeatures'] = async () =>
  (await connect()).getFeatures()

export const confirmAction: AssistantApi['confirmAction'] = async (
  id,
  values
) => (await connect()).confirmAction(id, values)

export const cancelAction: AssistantApi['cancelAction'] = async (id) =>
  (await connect()).cancelAction(id)

export const getReport: AssistantApi['getReport'] = async (from, to) =>
  (await connect()).getReport(from, to)

export const exportReport: AssistantApi['exportReport'] = async (
  from,
  to,
  format
) => (await connect()).exportReport(from, to, format)

export const getDailySettings: AssistantApi['getDailySettings'] = async () =>
  (await connect()).getDailySettings()

export const updateDailySettings: AssistantApi['updateDailySettings'] = async (
  enabled,
  hour
) => (await connect()).updateDailySettings(enabled, hour)

export const getDailyReport: AssistantApi['getDailyReport'] = async () =>
  (await connect()).getDailyReport()

export const getUsage: AssistantApi['getUsage'] = async (days) =>
  (await connect()).getUsage(days)

export const listDocuments: AssistantApi['listDocuments'] = async () =>
  (await connect()).listDocuments()

export const uploadDocument: AssistantApi['uploadDocument'] = async (file) =>
  (await connect()).uploadDocument(file)

export const downloadDocument: AssistantApi['downloadDocument'] = async (id) =>
  (await connect()).downloadDocument(id)

export const deleteDocument: AssistantApi['deleteDocument'] = async (id) =>
  (await connect()).deleteDocument(id)
