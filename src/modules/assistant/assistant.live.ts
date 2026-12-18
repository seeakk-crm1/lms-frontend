import type { AxiosRequestConfig } from 'axios'
import api from '../../services/api'
import { AssistantError } from './assistant.api'
import type { AssistantApi } from './assistant.api'
import type { Conversation } from './types'

// The backend answers within 25 seconds, so its own message is shown first.
const REQUEST_TIMEOUT_MS = 15_000
const CHAT_TIMEOUT_MS = 30_000
const UPLOAD_TIMEOUT_MS = 120_000 // 10 MB on a slow connection

const TIMEOUT_ERROR =
  'The assistant took too long to respond. Please try again.'
const OFFLINE_ERROR =
  'Cannot reach the assistant. Please check your connection and try again.'

// Messages the backend writes for these are meant for users
const STATUSES_WITH_MESSAGE = [
  400, 403, 404, 409, 413, 422, 423, 429, 502, 503, 504,
]

interface Reply<T> {
  data: T
  testMode?: boolean
}

interface Failure {
  code?: string
  response?: { status: number; data?: { message?: unknown } | Blob }
  request?: unknown
}

/** When a file was asked for, the error arrives as a file too. */
async function readMessage(
  data: { message?: unknown } | Blob | undefined
): Promise<unknown> {
  if (!(data instanceof Blob)) return data?.message
  try {
    return JSON.parse(await data.text()).message
  } catch {
    return undefined
  }
}

// Uses the CRM's own client, so login and token refresh work as everywhere
// else. Errors appear in the popup instead of as CRM notifications.
async function send<T>(options: AxiosRequestConfig): Promise<T> {
  const config = {
    timeout: REQUEST_TIMEOUT_MS,
    ...options,
    url: `/assistant${options.url}`,
    _suppressGlobalErrorToast: true,
    // Sending a question twice could also charge for it twice
    'axios-retry': { retries: 0 },
  }

  try {
    return (await api.request<T>(config)).data
  } catch (error) {
    const { code, response, request: sent } = error as Failure
    const message = await readMessage(response?.data)

    if (code === 'ECONNABORTED') throw new AssistantError(TIMEOUT_ERROR)
    if (
      response &&
      STATUSES_WITH_MESSAGE.includes(response.status) &&
      typeof message === 'string'
    ) {
      throw new AssistantError(message)
    }
    if (!response && sent) throw new AssistantError(OFFLINE_ERROR)
    throw error
  }
}

const request = async <T>(options: AxiosRequestConfig) =>
  (await send<Reply<T>>(options)).data

const conversationUrl = (id: string) =>
  `/conversations/${encodeURIComponent(id)}`

const documentUrl = (id: string) => `/documents/${encodeURIComponent(id)}`

export const liveApi: AssistantApi = {
  async listConversations(search) {
    const { data, testMode } = await send<Reply<Conversation[]>>({
      url: '/conversations',
      params: search ? { q: search } : {},
    })
    return { conversations: data, testMode: testMode === true }
  },

  getConversation: (id) => request({ url: conversationUrl(id) }),

  renameConversation: (id, title) =>
    request({ url: conversationUrl(id), method: 'PATCH', data: { title } }),

  deleteConversation: (id) =>
    request({ url: conversationUrl(id), method: 'DELETE' }),

  sendChat: (message, conversationId, requestId) =>
    request({
      url: '/chat',
      method: 'POST',
      timeout: CHAT_TIMEOUT_MS,
      data: {
        message,
        requestId,
        ...(conversationId ? { conversationId } : {}),
      },
    }),

  getFeatures: () => request({ url: '/features' }),

  confirmAction: (id, values) =>
    request({
      url: `/actions/${encodeURIComponent(id)}/confirm`,
      method: 'POST',
      timeout: CHAT_TIMEOUT_MS,
      data: { values },
    }),

  cancelAction: (id) =>
    request({
      url: `/actions/${encodeURIComponent(id)}/cancel`,
      method: 'POST',
    }),

  getReport: (from, to) =>
    request({
      url: '/reports',
      params: { from, to },
      timeout: CHAT_TIMEOUT_MS,
    }),

  async exportReport(from, to, format) {
    const file = await send<Blob>({
      url: '/reports/export',
      params: { from, to, format },
      responseType: 'blob',
      timeout: CHAT_TIMEOUT_MS,
    })
    const period = from === to ? from : `${from}-to-${to}`
    return { name: `crm-report-${period}.${format}`, file }
  },

  getDailySettings: () => request({ url: '/reports/daily/settings' }),

  updateDailySettings: (enabled, hour) =>
    request({
      url: '/reports/daily/settings',
      method: 'PUT',
      data: { enabled, hour },
    }),

  getDailyReport: () =>
    request({ url: '/reports/daily', timeout: CHAT_TIMEOUT_MS }),

  getUsage: (days) => request({ url: '/usage', params: { days } }),

  listDocuments: () => request({ url: '/documents' }),

  uploadDocument(file) {
    const data = new FormData()
    data.append('file', file)
    return request({
      url: '/documents',
      method: 'POST',
      // The CRM's client would otherwise turn the form into JSON
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: UPLOAD_TIMEOUT_MS,
      data,
    })
  },

  downloadDocument: (id) =>
    send<Blob>({
      url: `${documentUrl(id)}/file`,
      responseType: 'blob',
      timeout: UPLOAD_TIMEOUT_MS,
    }),

  deleteDocument: (id) => request({ url: documentUrl(id), method: 'DELETE' }),
}
