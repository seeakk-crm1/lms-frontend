// A pretend CRM backend with made-up data, and a web server for the built app.
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'

const TODAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'short',
}).format()

const usageTotals = {
  questions: 12,
  aiCalls: 15,
  failures: 1,
  inputTokens: 40_000,
  outputTokens: 5_000,
  costUsd: 0.0245,
}

interface Chat {
  id: string
  title: string
  messages: {
    id: string
    role: string
    content: string
    createdAt: string
    action?: object
    reportDays?: object
  }[]
}

async function listen(server: Server) {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

function stop(server: Server) {
  server.closeAllConnections()
  server.close()
}

export const USER = {
  id: 'user-1',
  name: 'Anu Thomas',
  email: 'anu@example.test',
  role: { id: 'role-1', name: 'superadmin', status: 'ACTIVE' },
  permissions: ['SUPERADMIN'],
  isOnboarded: true,
  isActive: true,
  workspaceId: 'workspace-1',
  workspace: { id: 'workspace-1', companyName: 'Example Company' },
}

/** Signs in by filling the same browser storage the CRM's login fills. */
export function signInScript(user: object = USER) {
  const part = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url')
  const token = `${part({})}.${part({ exp: 4102444800 })}.x`
  return `if (!sessionStorage.signedIn) {
    sessionStorage.signedIn = 1
    localStorage.setItem('storeVersion', '4')
    localStorage.setItem('accessToken', ${JSON.stringify(token)})
    localStorage.setItem('refreshToken', ${JSON.stringify(token)})
    localStorage.setItem('user', ${JSON.stringify(JSON.stringify(user))})
  }`
}

type Reply = [status: number, body: object]

export async function startCrm() {
  const now = new Date().toISOString()
  let lastId = 0
  const message = (role: string, content: string) => ({
    id: `m${++lastId}`,
    role,
    content,
    createdAt: now,
  })
  const chat = (title: string, messages: Chat['messages'] = []): Chat => ({
    id: `chat${String(++lastId).padStart(6, '0')}`,
    title,
    messages,
  })

  const createAction = (status = 'PENDING', result: string | null = null) => ({
    id: 'action0001',
    status,
    result,
    card: {
      title: 'Reschedule meeting',
      lead: 'Asha Nair',
      about: 'Kochi Foods, Proposal',
      changes: [{ label: 'Planned now', from: 'Monday', to: 'Tuesday' }],
      fields: [
        {
          id: 'scheduledAt',
          label: 'New date and time',
          type: 'datetime',
          required: true,
          value: '2030-01-15T11:00',
        },
        { id: 'reason', label: 'Reason', type: 'textarea', required: true },
      ],
      warning: 'Please check the time.',
    },
  })
  const createReport = (from: string, to: string, canExport = true) => ({
    from,
    to,
    label: from === to ? `Day ${from}` : `${from} to ${to}`,
    scope: 'Your own records',
    preparedAt: 'Wed 16 Dec 2026, 6:00 PM',
    timeZone: 'Asia/Kolkata',
    canExport,
    sections: [
      {
        key: 'leads',
        title: 'Leads',
        figures: [{ label: 'New leads', value: 1234 }],
        tables: [
          {
            title: 'New leads',
            columns: ['Added', 'Lead', 'Company', 'Stage', 'Source', 'Person'],
            rows: [
              ['9:00', '<img src=x onerror=alert(1)>', 'A', 'New', 'Web', 'B'],
            ],
            total: 1234,
          },
          { title: 'Stage changes', columns: ['When'], rows: [], total: 0 },
        ],
        notes: ['A note.'],
      },
    ],
  })

  const state = {
    createAction,
    createReport,
    mode: 'ok' as 'ok' | 'fail' | 'down',
    delayMs: 20,
    answer: '',
    user: USER as object,
    /** Follow-ups that lock the user, as the CRM reports them */
    overdue: [] as object[],
    mandatory: [] as object[],
    lockCheckFails: false,
    requests: [] as string[],
    features: { actions: true, reports: true, documents: true },
    documents: [] as { id: string; [key: string]: unknown }[],
    /** The raw uploads */
    uploads: [] as string[],
    /** Added to the next answer */
    extra: {} as { action?: any; report?: any; sources?: object[] },
    /** What each card was confirmed with */
    confirmed: [] as object[],
    confirmReply: null as Reply | null,
    daily: {} as { enabled: boolean; hour: number; latest: string | null },
    authorized: true,
    chats: [] as Chat[],
    url: '',
    sent: () =>
      state.requests.filter((r) => r === 'POST /api/assistant/chat').length,
    reset() {
      state.mode = 'ok'
      state.delayMs = 20
      state.answer = 'Click **New Lead**, then save.'
      state.user = USER
      state.overdue = []
      state.mandatory = []
      state.lockCheckFails = false
      state.requests = []
      state.features = { actions: true, reports: true, documents: true }
      state.documents = []
      state.uploads = []
      state.extra = {}
      state.confirmed = []
      state.confirmReply = null
      state.daily = { enabled: false, hour: 18, latest: null }
      state.authorized = true
      state.chats = [
        chat('Lead assignment rules', [
          message('user', 'How do I assign a lead?'),
          message('model', 'Choose **Assign**.'),
        ]),
        chat('Attendance export', [
          message('user', 'Export attendance'),
          message('model', 'A long answer about exports. '.repeat(80)),
        ]),
        chat('പുതിയ ലീഡ് എങ്ങനെ?'),
      ]
    },
    stop: () => stop(server),
  }

  async function assistant(
    method: string,
    path: string,
    params: URLSearchParams,
    data: {
      message: string
      conversationId?: string
      title: string
      values: object
      enabled: boolean
      hour: number
    }
  ): Promise<Reply> {
    const ok = (value: object): Reply => [200, { success: true, data: value }]
    if (path === '/features') return ok(state.features)
    if (path === '/documents') {
      if (method === 'GET') return ok(state.documents)
      const upload = state.uploads.at(-1) ?? ''
      const fileName = /filename="([^"]+)"/.exec(upload)?.[1] ?? ''
      if (!/\.(pdf|txt|md)$/.test(fileName)) {
        return [400, { success: false, message: 'Only PDF, TXT and MD files.' }]
      }
      const document = {
        id: `document${++lastId}`,
        fileName,
        status: 'READY',
        pageCount: null,
        errorMessage: null,
        search: 'meaning',
      }
      state.documents.unshift(document)
      return [202, { success: true, data: document }]
    }
    if (path.startsWith('/documents/')) {
      const documentId = path.split('/')[2]
      state.documents = state.documents.filter(({ id }) => id !== documentId)
      return ok({})
    }
    if (path === '/usage') {
      return ok({
        days: 30,
        today: { ...usageTotals, questions: 2 },
        total: usageTotals,
        byUser: [{ name: 'Anu Thomas', ...usageTotals }],
        byProvider: [{ name: 'gemini', ...usageTotals }],
        byDay: [{ day: TODAY, ...usageTotals }],
        limits: {
          questionsPerMinute: 10,
          questionsPerUserPerDay: 100,
          questionsPerDay: 300,
        },
      })
    }
    if (path === '/reports/daily/settings') {
      if (method === 'PUT') {
        state.daily = { ...state.daily, enabled: data.enabled, hour: data.hour }
      }
      return ok({ ...state.daily, timeZone: 'Asia/Kolkata' })
    }
    if (path === '/reports/daily') return ok(createReport(TODAY, TODAY))
    if (path === '/reports') {
      return ok(createReport(params.get('from')!, params.get('to')!))
    }
    if (path === '/reports/export') {
      return [403, { success: false, message: 'You may not export reports.' }]
    }
    if (path.startsWith('/actions/')) {
      if (path.endsWith('/cancel')) return ok(createAction('CANCELLED'))
      state.confirmed.push(data.values)
      await new Promise((done) => setTimeout(done, state.delayMs))
      return (
        state.confirmReply ??
        ok(createAction('SUCCEEDED', 'Meeting with Asha Nair was moved.'))
      )
    }
    const search = params.get('q') ?? ''
    if (path === '/chat') {
      await new Promise((done) => setTimeout(done, state.delayMs))
      if (state.mode === 'fail') {
        return [503, { success: false, message: 'The assistant is busy.' }]
      }
      let target = state.chats.find(({ id }) => id === data.conversationId)
      if (!target) {
        target = chat(data.message.slice(0, 60))
        state.chats.unshift(target)
      }
      target.messages.push(
        message('user', data.message),
        message('model', state.answer)
      )
      return ok({
        conversationId: target.id,
        answer: state.answer,
        ...state.extra,
      })
    }

    const id = path.split('/')[2]
    if (!id) {
      const found = state.chats.filter(({ title }) =>
        title.toLowerCase().includes(search.toLowerCase())
      )
      return [200, { success: true, data: found }]
    }

    const conversation = state.chats.find((item) => item.id === id)
    if (!conversation) return [404, { success: false, message: 'Not found.' }]
    if (method === 'PATCH') conversation.title = data.title
    if (method === 'DELETE') {
      state.chats = state.chats.filter((item) => item !== conversation)
    }
    return [200, { success: true, data: conversation }]
  }

  // Just enough of the CRM for its pages to open without data
  function crm(path: string): Reply {
    const locks: Record<string, object[]> = {
      '/followups/overdue-mandatory': state.overdue,
      '/followups/mandatory-continuation': state.mandatory,
    }

    if (path === '/auth/me') return [200, { user: state.user, session: {} }]
    if (path in locks) {
      if (state.lockCheckFails) return [503, { success: false }]
      const items = locks[path]
      return [200, { success: true, data: { items, count: items.length } }]
    }
    if (path === '/workspace/config-meta') {
      return [200, { defaults: {}, workspace: USER.workspace }]
    }
    return [404, { success: false, message: 'Not part of the pretend CRM.' }]
  }

  const server = createServer(async (req, res) => {
    let body = ''
    for await (const part of req) body += part
    const { pathname, searchParams } = new URL(req.url ?? '/', 'http://x')
    const reply = ([status, data]: Reply) => {
      res.writeHead(status, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': req.headers.origin ?? '*',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers':
          'authorization, content-type, x-device-id',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
      })
      res.end(JSON.stringify(data))
    }

    if (req.method === 'OPTIONS') return reply([200, {}])
    if (pathname === '/healthz') return reply([200, { ok: true }])

    const method = req.method ?? 'GET'
    const path = pathname.replace(/^\/api/, '')
    state.requests.push(`${method} ${pathname}`)

    if (path.startsWith('/assistant/')) {
      if (state.mode === 'down') return req.socket.destroy()
      const isForm = /^multipart\/form-data; boundary=/.test(
        req.headers['content-type'] ?? ''
      )
      if (isForm) state.uploads.push(body)
      state.authorized &&= /^Bearer .+/.test(req.headers.authorization ?? '')
      return reply(
        await assistant(
          method,
          path.slice('/assistant'.length),
          searchParams,
          isForm ? {} : body ? JSON.parse(body) : {}
        )
      )
    }
    reply(crm(path))
  })

  state.reset()
  state.url = await listen(server)
  return state
}

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
}

export async function serveFolder(folder: string) {
  const server = createServer(async (req, res) => {
    const path = new URL(req.url ?? '/', 'http://x').pathname
    // Addresses without a file name are pages of the app
    const file = extname(path) ? path : '/index.html'
    try {
      const content = await readFile(join(folder, file))
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? '' })
      res.end(content)
    } catch {
      res.writeHead(404).end()
    }
  })
  return { url: await listen(server), stop: () => stop(server) }
}
