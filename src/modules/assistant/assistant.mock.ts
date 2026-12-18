import { AssistantError } from './assistant.api'
import type { AssistantApi } from './assistant.api'
import type {
  Action,
  ChatMessage,
  CompanyDocument,
  Conversation,
  Report,
} from './types'

// Made-up answers for development. Nothing is sent or saved: conversations
// last until the page is reloaded.
// "test error" and "test slow" show how the popup handles those cases.
// "test change" and "test report" show a change to confirm and a report.

type Chat = Conversation & { messages: ChatMessage[] }

const ANSWERS: [RegExp, string][] = [
  [
    /\p{Script=Malayalam}|\b(engane|enthanu|entha|evide|cheyyam)\b/iu,
    'ഇതൊരു പരീക്ഷണ മറുപടിയാണ്.\n\n1. **Leads** തുറക്കുക.\n2. **Add Lead** ക്ലിക്ക് ചെയ്യുക.\n3. വിവരങ്ങൾ നൽകി സേവ് ചെയ്യുക.',
  ],
  [
    /follow.?up/i,
    'This is a test reply.\n\n- **Complete** a follow-up when the work is done.\n- **Extend** it when you need more time.',
  ],
  [
    /\b(compare|difference|table)\b/i,
    'This is a test reply.\n\n| Area | Used for |\n|---|---|\n| Leads | Enquiries still in progress |\n| Closed Leads | Enquiries that are finished |',
  ],
  [
    /./s,
    'This is a test reply.\n\n1. Open **Leads**.\n2. Click **Add Lead**.\n3. Enter the details and save.',
  ],
]

const REPLY_MS = 700
const SLOW_REPLY_MS = 12_000

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const ACTION: Omit<Action, 'id'> = {
  status: 'PENDING',
  result: null,
  card: {
    title: 'Change lead stage',
    lead: 'Example Lead',
    about: 'Example Company, New',
    changes: [{ label: 'Stage', from: 'New', to: 'Proposal' }],
    fields: [
      { id: 'remarks', label: 'Remarks', type: 'textarea', required: false },
    ],
  },
}

const createReport = (from: string, to: string): Report => ({
  from,
  to,
  label: from === to ? from : `${from} to ${to}`,
  scope: 'Made-up records',
  preparedAt: new Date().toLocaleString(),
  timeZone: 'Asia/Kolkata',
  canExport: false,
  sections: [
    {
      key: 'leads',
      title: 'Leads',
      figures: [
        { label: 'New leads', value: 2 },
        { label: 'Converted', value: 1 },
      ],
      tables: [
        {
          title: 'New leads',
          columns: ['Lead', 'Stage'],
          rows: [
            ['Example Lead', 'New'],
            ['Another Lead', 'New'],
          ],
          total: 2,
        },
      ],
      notes: [],
    },
  ],
})

const today = () => new Date().toISOString().slice(0, 10)
const actions = new Map<string, Action>()
let daily = {
  enabled: false,
  hour: 18,
  timeZone: 'Asia/Kolkata',
  latest: null,
}

function closeAction(id: string, status: Action['status'], result: string) {
  const action = actions.get(id)
  if (!action) throw new AssistantError('This change was not found.')
  const closed = { ...action, status, result }
  actions.set(id, closed)
  return closed
}

let documents: CompanyDocument[] = []
let chats: Chat[] = []
let lastId = 0

const createMessage = (
  role: ChatMessage['role'],
  content: string
): ChatMessage => ({
  id: `mock-message-${++lastId}`,
  role,
  content,
  createdAt: new Date().toISOString(),
})

function findChat(id: string) {
  const chat = chats.find((item) => item.id === id)
  if (!chat) throw new AssistantError('Conversation not found.')
  return chat
}

export const mockApi: AssistantApi = {
  async listConversations(search) {
    const words = search.toLowerCase()
    const conversations = chats
      .filter(({ title }) => title?.toLowerCase().includes(words))
      .map(({ id, title }) => ({ id, title }))
    return { conversations, testMode: true }
  },

  async getConversation(id) {
    const chat = findChat(id)
    return { ...chat, messages: [...chat.messages] }
  },

  async renameConversation(id, title) {
    findChat(id).title = title
  },

  async deleteConversation(id) {
    chats = chats.filter((item) => item.id !== id)
  },

  async sendChat(message, conversationId) {
    await wait(/test slow/i.test(message) ? SLOW_REPLY_MS : REPLY_MS)

    if (/test error/i.test(message)) {
      throw new AssistantError(
        'The assistant is busy right now. Please try again in a minute.'
      )
    }

    const answer = ANSWERS.find(([pattern]) => pattern.test(message))![1]
    const chat = conversationId
      ? findChat(conversationId)
      : {
          id: `mock-chat-${++lastId}`,
          title: message.slice(0, 60),
          messages: [],
        }

    chat.messages.push(
      createMessage('user', message),
      createMessage('model', answer)
    )
    chats = [chat, ...chats.filter((item) => item !== chat)]

    if (/test report/i.test(message)) {
      const report = createReport(today(), today())
      return { conversationId: chat.id, answer, report }
    }
    if (/test change/i.test(message)) {
      const action = { ...ACTION, id: `mock-action-${++lastId}` }
      actions.set(action.id, action)
      return { conversationId: chat.id, answer, action }
    }
    return { conversationId: chat.id, answer }
  },

  getFeatures: async () => ({
    actions: true,
    reports: true,
    documents: true,
  }),

  async confirmAction(id) {
    await wait(REPLY_MS)
    return closeAction(id, 'SUCCEEDED', 'Example Lead is now in Proposal.')
  },

  cancelAction: async (id) => closeAction(id, 'CANCELLED', ''),

  getReport: async (from, to) => createReport(from, to),

  async exportReport() {
    throw new AssistantError('Files are not made in test mode.')
  },

  getDailySettings: async () => daily,

  async updateDailySettings(enabled, hour) {
    daily = { ...daily, enabled, hour }
    return daily
  },

  getDailyReport: async () => createReport(today(), today()),

  listDocuments: async () => documents,

  async uploadDocument(file) {
    await wait(REPLY_MS)
    const document: CompanyDocument = {
      id: `mock-document-${++lastId}`,
      fileName: file.name,
      status: 'READY',
      pageCount: 1,
      errorMessage: null,
    }
    documents = [document, ...documents]
  },

  async downloadDocument() {
    throw new AssistantError('Files are not kept in test mode.')
  },

  async deleteDocument(id) {
    documents = documents.filter((item) => item.id !== id)
  },

  async getUsage(days) {
    const totals = {
      questions: 3,
      aiCalls: 4,
      failures: 0,
      inputTokens: 4000,
      outputTokens: 600,
      costUsd: 0.0027,
    }
    return {
      days,
      today: totals,
      total: totals,
      byUser: [{ name: 'Example Person', ...totals }],
      byProvider: [{ name: 'gemini', ...totals }],
      byDay: [{ day: today(), ...totals }],
      limits: {
        questionsPerMinute: 10,
        questionsPerUserPerDay: 100,
        questionsPerDay: 300,
      },
    }
  },
}
