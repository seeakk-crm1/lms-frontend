// A synthetic CRM API for the WhatsApp browser tests. No Meta, no real database, no real customer data.
// It mirrors the rules of the real backend that the UI depends on (Welcome templates start inactive, one active
// Welcome per workspace, a new lead with the chat's number matches the chat and the workspace gets 'whatsapp_updated').
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'

/** Synthetic files (made in a browser from a tone, a canvas and text): see ui-tests/whatsapp/fixtures */
const FIXTURES = join(process.cwd(), 'ui-tests', 'whatsapp', 'fixtures')
const fixture = (name: string) => readFileSync(join(FIXTURES, name))

export const USER = {
  id: 'whatsapp-user', name: 'Test Agent', email: 'agent@example.test',
  role: { id: 'whatsapp-role', name: 'superadmin', status: 'ACTIVE' },
  permissions: ['WHATSAPP_CHAT_VIEW', 'WHATSAPP_CHAT_REPLY', 'WHATSAPP_CHAT_VIEW_UNMATCHED', 'LEADS_CREATE', 'LEADS_VIEW_ALL', 'WHATSAPP_TEMPLATES_VIEW', 'SYSTEM_CONFIG', 'WHATSAPP_CHAT_CLEAR'],
  isOnboarded: true, isActive: true, workspaceId: 'whatsapp-workspace',
  workspace: { id: 'whatsapp-workspace', companyName: 'Synthetic Workspace' },
}

/** A salesperson: sees the chats assigned to them, cannot assign */
export const SALES_USER = {
  ...USER,
  id: 'whatsapp-sales', name: 'Ravi Sales', email: 'ravi@example.test',
  role: { id: 'whatsapp-sales-role', name: 'sales', status: 'ACTIVE' },
  permissions: ['WHATSAPP_CHAT_VIEW', 'WHATSAPP_CHAT_REPLY', 'LEADS_VIEW_OWN'],
}

// Socket.IO server from the backend's packages: the same library the real CRM uses
const { Server } = createRequire(join(process.cwd(), '..', 'backend', 'package.json'))('socket.io') as typeof import('socket.io')

const now = () => new Date().toISOString()

interface Template { id: string; name: string; category: string; message: string; status: 'ACTIVE' | 'INACTIVE'; createdAt: string; updatedAt: string; workspaceId: string; createdByUserId: string; createdBy: { id: string; name: string; email: string } }
interface Lead { id: string; name: string; phone: string }
interface Upload { fileName: string; contentType: string; size: number; head: Buffer; caption: string | null; voice: boolean; durationSec: string | null }

const media = (mimeType: string, fileName: string | null, size: number, extra: object = {}) =>
  ({ status: 'STORED', mimeType, fileName, size, durationSec: null, voice: false, verified: true, typeMismatch: false, ...extra })
const message = (id: string, conversationId: string, type: string, text: string | null, extra: object = {}) => ({
  id, conversationId, type, text, fileName: null, mimeType: null, hasMedia: false, direction: 'INBOUND', status: 'RECEIVED',
  statusAt: null, deliveryErrorCode: null, sentAt: new Date(Date.now() - 60_000).toISOString(), referral: null, media: null, canRetry: false, ...extra,
})

/** The second chat: a customer who sent a photo, a video, a voice message and documents */
const FILES: Record<string, { data: () => Buffer; type: string }> = {
  'wa-photo': { data: () => fixture('photo.jpg'), type: 'image/jpeg' },
  'wa-video': { data: () => fixture('video.mp4'), type: 'video/mp4' },
  'wa-voice': { data: () => fixture('voice.ogg'), type: 'audio/ogg' },
  'wa-pdf': { data: () => fixture('quotation.pdf'), type: 'application/pdf' },
  'wa-unknown': { data: () => Buffer.from('MZ synthetic unknown content'), type: 'application/octet-stream' },
}
const mediaMessages = () => [
  message('wa-photo', 'wa-chat-2', 'image', 'Our shop front', { hasMedia: true, mimeType: 'image/jpeg', media: media('image/jpeg', null, 8810) }),
  message('wa-video', 'wa-chat-2', 'video', null, { hasMedia: true, mimeType: 'video/mp4', media: media('video/mp4', null, 61262) }),
  message('wa-voice', 'wa-chat-2', 'audio', null, { hasMedia: true, mimeType: 'audio/ogg', media: media('audio/ogg', 'voice-message.ogg', 47311, { voice: true, durationSec: 3 }) }),
  message('wa-pdf', 'wa-chat-2', 'document', 'Price list', { hasMedia: true, fileName: 'Quotation December.pdf', mimeType: 'application/pdf', media: media('application/pdf', 'Quotation December.pdf', 671) }),
  message('wa-unknown', 'wa-chat-2', 'document', null, { hasMedia: true, fileName: 'invoice.pdf', mimeType: 'application/octet-stream', media: media('application/octet-stream', 'invoice.pdf', 28, { verified: false }) }),
]

/** Reads the parts of a multipart/form-data body */
const readForm = (raw: Buffer, contentType: string) => {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(contentType)
  const marker = Buffer.from(`--${boundary?.[1] ?? boundary?.[2]}`)
  const fields: Record<string, string> = {}
  let file: { name: string; type: string; data: Buffer } | null = null
  for (let at = raw.indexOf(marker); at >= 0;) {
    const next = raw.indexOf(marker, at + marker.length)
    if (next < 0) break
    const part = raw.subarray(at + marker.length + 2, next - 2)
    const split = part.indexOf('\r\n\r\n')
    const head = part.subarray(0, split).toString()
    const data = part.subarray(split + 4)
    const name = /name="([^"]+)"/.exec(head)?.[1] ?? ''
    const fileName = /filename="([^"]*)"/.exec(head)?.[1]
    if (fileName !== undefined) file = { name: fileName, type: /Content-Type: (.+)/i.exec(head)?.[1]?.trim() ?? '', data }
    else fields[name] = data.toString()
    at = next
  }
  return { fields, file }
}

export function startMockWhatsAppApi() {
  let fail = false
  let lastId = 0
  const replies: string[] = []
  const unknownRequests: string[] = []
  const templates: Template[] = []
  const leads: Lead[] = []
  const createdLeadPayloads: Array<Record<string, unknown>> = []
  // The chat's lead; null = unmatched
  let chatLead: Lead | null = null
  // Files: off unless a test turns them on, so the earlier tests see one chat as before
  let mediaChat = false
  const unread: Record<string, number> = { 'wa-chat-1': 0, 'wa-chat-2': 0 }
  const readCalls: Array<{ chatId: string; throughMessageId?: string }> = []
  const uploads: Upload[] = []
  const sentFiles: Array<Record<string, unknown>> = []
  let failNextUploads = 0
  let uploadDelayMs = 0
  // Clear Chat and the automatic-message settings
  let clearedAt: string | null = null
  const clearCalls: string[] = []
  const defaultAutomation = () => ({
    welcomeOnFirstMessage: false, welcomeOnLeadCreated: false, thankYouOnLeadClosed: false, thankYouTemplateId: null as string | null,
    hasActiveWelcomeTemplate: true,
    thankYouTemplates: [{ id: 'tpl-thanks-1', name: 'Thanks short' }, { id: 'tpl-thanks-2', name: 'Thanks long' }],
  })
  let automation = defaultAutomation()
  const automationUpdates: Array<Record<string, unknown>> = []
  // Team inbox
  const ASSIGNEES = [{ id: 'user-asha', name: 'Asha Sales' }, { id: 'whatsapp-sales', name: 'Ravi Sales' }]
  let assignedTo: { id: string; name: string } | null = null
  const assignCalls: Array<string | null> = []
  const listQueries: Array<Record<string, string>> = []
  const defaultAssignment = () => ({
    autoAssignMode: 'OFF', autoAssignUserIds: [] as string[], introOnAssign: false, introTemplate: null as string | null,
    defaultIntroTemplate: 'Hello! Your enquiry has been assigned to {{salesperson_name}} from our sales team at {{company_name}}.',
    introMetaTemplateName: null as string | null, introMetaTemplateLanguage: null as string | null,
    users: [{ ...ASSIGNEES[0], hasStaffPhone: true }, { ...ASSIGNEES[1], hasStaffPhone: false }],
  })
  let assignment = defaultAssignment()
  const assignmentUpdates: Array<Record<string, unknown>> = []
  let me: object = USER
  let connection: Record<string, unknown> | null = null
  const signups: Array<Record<string, unknown>> = []
  /** The @ menu: active Thank You templates, filled in for the chat's customer */
  const CHAT_TEMPLATES = [
    { id: 'tpl-thanks-1', name: 'Thanks short', text: 'Thank you Asha Nair!' },
    { id: 'tpl-thanks-2', name: 'Thanks long', text: 'Thanks for choosing us, Asha Nair. Call us any time.' },
    { id: 'tpl-thanks-3', name: 'Review request', text: 'Could you rate us, Asha Nair?' },
  ]

  const chat = () => ({
    id: 'wa-chat-1', customerName: 'Asha Nair', username: null, customerPhone: '+919000000001', lastMessageAt: now(),
    lastMessage: clearedAt ? null : { type: 'text', text: 'Hello from the customer' },
    lead: chatLead && { id: chatLead.id, name: chatLead.name, stage: 'New', assignedTo: 'Test Agent' },
    isFromAd: false,
    unreadCount: unread['wa-chat-1'],
    clearedAt,
    assignedTo,
    assignedAt: assignedTo ? now() : null,
  })
  const fileChat = () => ({
    id: 'wa-chat-2', customerName: 'Ravi Menon', username: null, customerPhone: '+919000000002', lastMessageAt: now(),
    lastMessage: { type: 'document', text: null }, lead: null, isFromAd: true, unreadCount: unread['wa-chat-2'],
  })
  const digits = (value: string) => value.replace(/\D/g, '')

  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = []
    for await (const part of req) chunks.push(part as Buffer)
    const bytes = Buffer.concat(chunks)
    const raw = bytes.toString()
    const url = new URL(req.url ?? '/', 'http://localhost')
    const path = url.pathname
    const method = req.method ?? 'GET'
    const json = (status: number, body: object) => {
      res.writeHead(status, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': req.headers.origin ?? '*',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': 'authorization, content-type, x-device-id, x-request-id, x-client-version',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
      })
      res.end(JSON.stringify(body))
    }
    if (path.startsWith('/socket.io')) return // Socket.IO answers these itself
    if (method === 'OPTIONS') return json(200, {})
    const body = () => (raw ? JSON.parse(raw) : {}) as Record<string, any>
    const success = (data: unknown) => json(200, { success: true, data })
    if (path === '/healthz') return json(200, { ok: true })
    if (path === '/api/auth/me') return json(200, { user: me, session: {} })

    // ---- WhatsApp chats
    const visibleForFilter = (filter: string | null) =>
      filter === 'unmatched' ? !chatLead : filter === 'matched' ? Boolean(chatLead) : filter === 'ads' ? false : true
    if (path === '/api/integrations/whatsapp/conversations' && method === 'GET') {
      const filter = url.searchParams.get('filter')
      listQueries.push(Object.fromEntries(url.searchParams))
      const scope = url.searchParams.get('scope') ?? 'all'
      const forScope = scope === 'mine' ? assignedTo?.id === (me as typeof USER).id : scope === 'unassigned' ? !assignedTo : true
      const forPerson = !url.searchParams.get('assignedToId') || assignedTo?.id === url.searchParams.get('assignedToId')
      const items = [
        ...(visibleForFilter(filter) && forScope && forPerson ? [chat()] : []),
        ...(mediaChat && filter !== 'matched' ? [fileChat()] : []),
      ]
      return success({ items, pagination: { page: 1, limit: 30, total: items.length } })
    }
    if (path === '/api/integrations/whatsapp/conversations/wa-chat-1' && method === 'GET') return success(chat())
    if (path === '/api/integrations/whatsapp/conversations/wa-chat-2' && method === 'GET' && mediaChat) return success(fileChat())
    if (path === '/api/integrations/whatsapp/conversations/wa-chat-2/messages' && method === 'GET' && mediaChat) {
      return success({ items: mediaMessages().reverse(), hasMore: false })
    }
    const readMatch = /^\/api\/integrations\/whatsapp\/conversations\/(wa-chat-[12])\/read$/.exec(path)
    if (readMatch && method === 'POST') {
      const count = unread[readMatch[1]]
      unread[readMatch[1]] = 0
      readCalls.push({ chatId: readMatch[1], throughMessageId: body().throughMessageId })
      return success(count)
    }
    const fileMatch = /^\/api\/integrations\/whatsapp\/conversations\/wa-chat-2\/messages\/([\w-]+)\/media$/.exec(path)
    if (fileMatch && method === 'GET') {
      const file = FILES[fileMatch[1]]
      if (!file) return json(404, { success: false, message: 'This file was not found.' })
      const data = file.data()
      res.writeHead(200, {
        'Content-Type': file.type,
        'Content-Length': String(data.length),
        'Access-Control-Allow-Origin': req.headers.origin ?? '*',
        'Access-Control-Allow-Credentials': 'true',
      })
      return res.end(data)
    }
    // Sending a file: like the real backend it answers with the stored message, here after a short wait
    if (path === '/api/integrations/whatsapp/conversations/wa-chat-1/media' && method === 'POST') {
      if (failNextUploads > 0) {
        failNextUploads -= 1
        // As the real backend when its file storage is not reachable
        return json(503, { success: false, errorCode: 'WHATSAPP_MEDIA_STORAGE_UNAVAILABLE', message: 'File storage is not available. Try again in a moment.' })
      }
      const { fields, file } = readForm(bytes, String(req.headers['content-type'] ?? ''))
      if (!file) return json(422, { success: false, message: 'Choose a file to send.' })
      uploads.push({ fileName: file.name, contentType: file.type, size: file.data.length, head: file.data.subarray(0, 16), caption: fields.caption ?? null, voice: fields.voice === 'true', durationSec: fields.durationSec ?? null })
      if (uploadDelayMs) await new Promise((resolve) => setTimeout(resolve, uploadDelayMs))
      const voice = fields.voice === 'true'
      const type = voice ? 'audio' : file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'document'
      const mimeType = voice ? 'audio/ogg' : file.type || 'application/octet-stream'
      const fileName = voice ? 'voice-message.ogg' : file.name
      const sent = message(`wa-file-${uploads.length}`, 'wa-chat-1', type, fields.caption ?? null, {
        direction: 'OUTBOUND', status: 'MOCKED', statusAt: now(), sentAt: now(), hasMedia: true, fileName, mimeType,
        media: media(mimeType, fileName, file.data.length, { voice, durationSec: fields.durationSec ? Number(fields.durationSec) : null }),
      })
      sentFiles.push(sent)
      return success(sent)
    }
    if (path === '/api/integrations/whatsapp/conversations/wa-chat-1/messages' && method === 'GET') {
      const items = [{ id: 'wa-in-1', conversationId: 'wa-chat-1', type: 'text', text: 'Hello from the customer', fileName: null, mimeType: null, hasMedia: false, direction: 'INBOUND', status: 'RECEIVED', statusAt: null, deliveryErrorCode: null, sentAt: now(), referral: null }]
      return success({ items: clearedAt ? [] : [...sentFiles].reverse().concat(items), hasMore: false })
    }
    if (path === '/api/integrations/whatsapp/conversations/wa-chat-1/templates' && method === 'GET') return success(CHAT_TEMPLATES)
    if (path === '/api/integrations/whatsapp/conversations/wa-chat-1/clear' && method === 'POST') {
      clearCalls.push('wa-chat-1')
      const removed = clearedAt ? 0 : 1 + sentFiles.length
      clearedAt = now()
      sentFiles.length = 0
      io.emit('whatsapp_updated', {})
      return success({ removed, remaining: 0, clearedAt })
    }
    const connectionView = () => ({
      webhookUrl: null, serverReady: true,
      embeddedSignup: { available: true, mock: true, appId: null, configurationId: null, graphApiVersion: 'v23.0' },
      connection,
    })
    if (path === '/api/integrations/whatsapp/connection' && method === 'GET') return success(connectionView())
    if (path === '/api/integrations/whatsapp/connection/embedded-signup' && method === 'POST') {
      const payload = body()
      signups.push(payload)
      connection = {
        connectionMethod: 'MOCK', coexistence: payload.coexistence, status: 'CONNECTED', businessAccountId: payload.businessAccountId,
        phoneNumberId: payload.phoneNumberId, displayPhoneNumber: '+1 555 0100', verifiedName: 'Mock WhatsApp number', webhookSubscribed: true, connectedAt: now(),
      }
      return success(connectionView())
    }
    // ---- Team inbox
    if (path === '/api/integrations/whatsapp/assignees' && method === 'GET') return success(ASSIGNEES)
    if (path === '/api/integrations/whatsapp/conversations/wa-chat-1/assignee' && method === 'PUT') {
      const { userId } = body()
      assignCalls.push(userId)
      const changed = (assignedTo?.id ?? null) !== userId
      assignedTo = ASSIGNEES.find(({ id }) => id === userId) ?? null
      const introduction = !changed || !userId ? null : userId === 'whatsapp-sales' ? { outcome: 'SKIPPED', reason: 'NO_STAFF_PHONE' } : { status: 'MOCKED' }
      io.emit('whatsapp_updated', {})
      return success({ changed, introduction })
    }
    if (path === '/api/integrations/whatsapp/assignment' && method === 'GET') return success(assignment)
    if (path === '/api/integrations/whatsapp/assignment' && method === 'PUT') {
      const changes = body()
      assignmentUpdates.push(changes)
      assignment = { ...assignment, ...changes }
      return success(assignment)
    }
    if (path === '/api/integrations/whatsapp/workflow-messages' && method === 'GET') {
      return success({ enabled: false, switchedOffOnServer: false, consent: null, dailyCap: 200, sentToday: 0, builtInKeywords: ['STOP', 'UNSUBSCRIBE'], optOutKeywords: [] })
    }
    if (path === '/api/integrations/whatsapp/message-templates' && method === 'GET') return success({ connected: Boolean(connection), syncedAt: null, items: [] })
    if (path === '/api/integrations/whatsapp/automation' && method === 'GET') return success(automation)
    if (path === '/api/integrations/whatsapp/automation' && method === 'PUT') {
      const changes = body()
      automationUpdates.push(changes)
      automation = { ...automation, ...changes }
      return success(automation)
    }
    if (path === '/api/integrations/whatsapp/conversations/wa-chat-1/match' && method === 'POST') {
      const { leadId } = body()
      const lead = leads.find(({ id }) => id === leadId)
      if (lead && !chatLead && digits(lead.phone) === '919000000001') chatLead = lead
      return success({ chat: chat(), candidates: [], ambiguous: false })
    }
    if (path === '/api/integrations/whatsapp/conversations/wa-chat-1/messages' && method === 'POST') {
      const input = body() as { text?: string }
      if (fail) return json(409, { success: false, message: 'The 24-hour customer service window is closed.' })
      replies.push(input.text ?? '')
      return success({ id: `wa-out-${replies.length}`, conversationId: 'wa-chat-1', type: 'text', text: input.text, fileName: null, mimeType: null, hasMedia: false, direction: 'OUTBOUND', status: 'SENT', statusAt: now(), deliveryErrorCode: null, sentAt: now(), referral: null })
    }

    // ---- WhatsApp templates (the real service's Welcome rules)
    if (path === '/api/whatsapp-templates' && method === 'GET') return success(templates)
    if (path === '/api/whatsapp-templates' && method === 'POST') {
      const input = body()
      const template: Template = {
        id: `tpl-${++lastId}`, name: input.name, category: input.category, message: input.message,
        status: input.category === 'Welcome' ? 'INACTIVE' : (input.status ?? 'ACTIVE'),
        createdAt: now(), updatedAt: now(), workspaceId: USER.workspaceId, createdByUserId: USER.id,
        createdBy: { id: USER.id, name: USER.name, email: USER.email },
      }
      templates.unshift(template)
      return success(template)
    }
    const templateMatch = /^\/api\/whatsapp-templates\/([\w-]+)$/.exec(path)
    if (templateMatch) {
      const template = templates.find(({ id }) => id === templateMatch[1])
      if (!template) return json(404, { success: false, message: 'Template not found' })
      if (method === 'GET') return success(template)
      if (method === 'DELETE') {
        templates.splice(templates.indexOf(template), 1)
        return success(template)
      }
      if (method === 'PUT') {
        const input = body()
        const category = input.category ?? template.category
        const becomesWelcome = category === 'Welcome' && template.category !== 'Welcome'
        const status = becomesWelcome ? 'INACTIVE' : (input.status ?? template.status)
        if (category === 'Welcome' && status === 'ACTIVE') {
          for (const other of templates) if (other !== template && other.category === 'Welcome') other.status = 'INACTIVE'
        }
        Object.assign(template, input, { category, status, updatedAt: now() })
        return success(template)
      }
    }

    // ---- Leads: only what the Add Lead form needs
    if (path === '/api/leads' && method === 'POST') {
      const input = body()
      createdLeadPayloads.push(input)
      const lead = { id: `lead-${++lastId}`, name: String(input.name), phone: String(input.phone ?? '') }
      leads.push(lead)
      // Like refreshUnmatchedWhatsAppMatches(): one lead with the chat's number links the chat
      if (!chatLead && digits(lead.phone) === '919000000001') chatLead = lead
      io.emit('lead_updated', { leadId: lead.id, action: 'created' })
      io.emit('whatsapp_updated', {})
      return json(201, { success: true, data: { ...lead, createdAt: now(), updatedAt: now() } })
    }
    // Same shape as GET /api/leads of the real backend (not wrapped in "data")
    if (path === '/api/leads' && method === 'GET') {
      return json(200, { success: true, message: '', leads: [], expectedRevenue: 0, pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } })
    }

    if (method === 'GET') {
      // Lists and settings the page shell loads; empty is enough for these tests
      unknownRequests.push(`${method} ${path}`)
      return success([])
    }
    unknownRequests.push(`${method} ${path}`)
    return json(404, { success: false, message: 'Not part of the WhatsApp UI test API.' })
  })

  const io = new Server(server, { path: '/socket.io', cors: { origin: true, credentials: true }, transports: ['polling', 'websocket'] })

  return new Promise<{
    url: string
    replies: string[]
    templates: Template[]
    createdLeadPayloads: Array<Record<string, unknown>>
    unknownRequests: string[]
    setFailure: (value: boolean) => void
    readCalls: typeof readCalls
    uploads: Upload[]
    /** Shows the second chat, with the customer's files */
    enableFiles: () => void
    /** Unread messages of a chat for the signed-in user; `notify` sends the realtime event */
    setUnread: (chatId: 'wa-chat-1' | 'wa-chat-2', count: number, notify?: boolean) => void
    failUploads: (count: number) => void
    delayUploads: (ms: number) => void
    /** Another user created a lead with the chat's number elsewhere in the CRM */
    matchFromElsewhere: (name: string) => void
    clearCalls: string[]
    automationUpdates: Array<Record<string, unknown>>
    assignCalls: Array<string | null>
    assignmentUpdates: Array<Record<string, unknown>>
    listQueries: Array<Record<string, string>>
    signups: Array<Record<string, unknown>>
    /** The chat's salesperson, as if a manager had assigned it elsewhere */
    assign: (userId: string | null) => void
    /** Who /api/auth/me answers for */
    signInAs: (user: object) => void
    reset: () => void
    connectedSockets: () => number
    stop: () => void
  }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address() as AddressInfo
      resolve({
        url: `http://127.0.0.1:${address.port}`,
        replies,
        templates,
        createdLeadPayloads,
        unknownRequests,
        setFailure: (value) => { fail = value },
        readCalls,
        uploads,
        enableFiles: () => { mediaChat = true },
        setUnread: (chatId, count, notify = false) => {
          unread[chatId] = count
          if (notify) io.emit('whatsapp_updated', {})
        },
        failUploads: (count) => { failNextUploads = count },
        delayUploads: (ms) => { uploadDelayMs = ms },
        matchFromElsewhere: (name) => {
          const lead = { id: `lead-${++lastId}`, name, phone: '+919000000001' }
          leads.push(lead)
          chatLead = lead
          io.emit('whatsapp_updated', {})
        },
        clearCalls,
        automationUpdates,
        assignCalls,
        assignmentUpdates,
        listQueries,
        signups,
        assign: (userId) => { assignedTo = ASSIGNEES.find(({ id }) => id === userId) ?? null },
        signInAs: (user) => { me = user },
        reset: () => {
          assignedTo = null
          assignCalls.length = 0
          assignment = defaultAssignment()
          assignmentUpdates.length = 0
          listQueries.length = 0
          signups.length = 0
          connection = null
          me = USER
          clearedAt = null
          clearCalls.length = 0
          automation = defaultAutomation()
          automationUpdates.length = 0
          fail = false
          chatLead = null
          replies.length = 0
          templates.length = 0
          leads.length = 0
          createdLeadPayloads.length = 0
          mediaChat = false
          unread['wa-chat-1'] = 0
          unread['wa-chat-2'] = 0
          readCalls.length = 0
          uploads.length = 0
          sentFiles.length = 0
          failNextUploads = 0
          uploadDelayMs = 0
        },
        connectedSockets: () => io.engine.clientsCount,
        stop: () => { void io.close(); server.closeAllConnections(); server.close() },
      })
    })
  })
}
