export interface ChatMessage {
  /** Identifies the message on screen; saved messages use their database ID */
  id: string
  role: 'user' | 'model'
  content: string
  createdAt: string
  /** True for answers received just now, false for loaded history */
  isNew?: boolean
  /** What an answer was based on. Empty or missing in questions. */
  sources?: Source[]
  action?: Action
  report?: Report
  /** A report in a loaded chat, which is fetched again when it is opened */
  reportDays?: ReportDays
}

export interface Source {
  title: string
  page: number | null
  /** For company documents only */
  document?: string
}

/** What the server has switched on */
export interface Features {
  actions: boolean
  reports: boolean
  documents: boolean
}

/** A company file the assistant can answer from */
export interface CompanyDocument {
  id: string
  fileName: string
  status: 'PROCESSING' | 'READY' | 'FAILED'
  /** Null for text files */
  pageCount: number | null
  errorMessage: string | null
  /** How it is found. Missing if the search by meaning is switched off. */
  search?: 'meaning' | 'preparing' | 'words'
}

export interface ActionField {
  id: string
  label: string
  type: 'text' | 'textarea' | 'select' | 'datetime'
  required: boolean
  value?: string
  options?: { value: string; label: string }[]
  minLength?: number
}

/** A change to the CRM that waits for confirmation, or its result */
export interface Action {
  id: string
  status:
    | 'PENDING'
    | 'EXPIRED'
    | 'RUNNING'
    | 'UNKNOWN'
    | 'SUCCEEDED'
    | 'FAILED'
    | 'CANCELLED'
  card: {
    title: string
    lead: string
    about?: string
    /** fieldId: the value is chosen in this row, with the field of that ID */
    changes: { label: string; from?: string; to: string; fieldId?: string }[]
    fields: ActionField[]
    warning?: string
  }
  result: string | null
}

export type ReportCell = string | number

/** Days as YYYY-MM-DD, both included */
export interface ReportDays {
  from: string
  to: string
}

export interface ReportTable {
  title: string
  columns: string[]
  rows: ReportCell[][]
  total: number
}

export interface Report extends ReportDays {
  label: string
  scope: string
  preparedAt: string
  timeZone: string
  canExport: boolean
  sections: {
    key: string
    title: string
    figures: { label: string; value: ReportCell }[]
    tables: ReportTable[]
    notes: string[]
  }[]
}

export interface DailyReportSettings {
  enabled: boolean
  hour: number
  timeZone: string
  /** The day of the last automatic report */
  latest: string | null
}

export interface UsageTotals {
  questions: number
  aiCalls: number
  failures: number
  inputTokens: number
  outputTokens: number
  costUsd: number
}

export interface UsageSummary {
  days: number
  today: UsageTotals
  total: UsageTotals
  byUser: (UsageTotals & { name: string })[]
  byProvider: (UsageTotals & { name: string })[]
  byDay: (UsageTotals & { day: string })[]
  limits: {
    questionsPerMinute: number
    questionsPerUserPerDay: number
    questionsPerDay: number
  }
}

export interface Conversation {
  id: string
  title: string | null
}

export interface ConversationList {
  conversations: Conversation[]
  /** True while the assistant gives made-up answers */
  testMode: boolean
}

export interface FailedMessage {
  /** Sent again on retry, so the server can recognise a repeated request */
  requestId: string
  conversationId: string | null
  content: string
  speakReply: boolean
  error: string
}
