import { useCallback, useEffect, useRef, useState } from 'react'
import * as api from './assistant.api'
import type {
  Action,
  ChatMessage,
  Conversation,
  FailedMessage,
  Report,
  Source,
} from './types'

const SEARCH_DELAY_MS = 300

let lastLocalId = 0

function createMessage(
  role: ChatMessage['role'],
  content: string,
  extra: { sources?: Source[]; action?: Action; report?: Report } = {}
): ChatMessage {
  return {
    id: `local-${++lastLocalId}`,
    role,
    content,
    createdAt: new Date().toISOString(),
    isNew: true,
    ...extra,
  }
}

/** The same change can appear twice, such as after typing "yes". */
const withAction = (messages: ChatMessage[], action: Action) =>
  messages.map((message) =>
    message.action?.id === action.id ? { ...message, action } : message
  )

/** Asking for something else replaces a change that was still waiting. */
const withoutWaiting = (messages: ChatMessage[]): ChatMessage[] =>
  messages.map((message) =>
    message.action?.status === 'PENDING'
      ? { ...message, action: { ...message.action, status: 'CANCELLED' } }
      : message
  )

function createRequestId() {
  const random = crypto.getRandomValues(new Uint32Array(3))
  return Array.from(random, (part) => part.toString(36)).join('-') + '-req'
}

interface ChatOptions {
  isOpen: boolean
  /** Called with answers to microphone questions */
  onSpokenReply: (answer: string) => void
}

export function useChat({ isOpen, onSpokenReply }: ChatOptions) {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [listStatus, setListStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading'
  )
  const [testMode, setTestMode] = useState(false)
  const [search, setSearch] = useState('')
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [failedMessages, setFailedMessages] = useState<FailedMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState('')

  // Current values for async callbacks, which can outlive a render.
  const conversationIdRef = useRef<string | null>(null)
  const loadingRef = useRef(false)
  const viewRef = useRef(0) // Changes whenever a different chat is shown.
  const openRequestRef = useRef(0)
  const listRequestRef = useRef(0)
  const searchRef = useRef('')
  const searchTimerRef = useRef<number | undefined>(undefined)
  const onSpokenReplyRef = useRef(onSpokenReply)

  useEffect(() => {
    onSpokenReplyRef.current = onSpokenReply
  })

  function updateLoading(value: boolean) {
    loadingRef.current = value
    setLoading(value)
  }

  const loadConversations = useCallback(async () => {
    const request = ++listRequestRef.current

    try {
      const list = await api.listConversations(searchRef.current.trim())

      // A slower, older search must not replace a newer one.
      if (request !== listRequestRef.current) return
      setConversations(list.conversations)
      setTestMode(list.testMode)
      setListStatus('ready')
    } catch {
      if (request === listRequestRef.current) setListStatus('error')
    }
  }, [])

  useEffect(() => {
    if (isOpen) void loadConversations()
  }, [isOpen, loadConversations])

  // Search shortly after typing stops.
  function changeSearch(value: string) {
    searchRef.current = value
    setSearch(value)
    window.clearTimeout(searchTimerRef.current)
    searchTimerRef.current = window.setTimeout(
      () => void loadConversations(),
      SEARCH_DELAY_MS
    )
  }

  useEffect(() => () => window.clearTimeout(searchTimerRef.current), [])

  function retryList() {
    setListStatus('loading')
    void loadConversations()
  }

  // Show a different chat. Replies still pending for the old one won't be added.
  function showConversation(id: string | null, chatMessages: ChatMessage[]) {
    viewRef.current += 1
    conversationIdRef.current = id
    setConversationId(id)
    setMessages(chatMessages)
    updateLoading(false)

    // A request that timed out may have been saved after all.
    const questions = new Set(
      chatMessages.filter((m) => m.role === 'user').map((m) => m.content)
    )
    setFailedMessages((previous) =>
      previous.filter(
        (item) => item.conversationId !== id || !questions.has(item.content)
      )
    )
  }

  async function sendMessage(
    text: string,
    speakReply: boolean,
    requestId = createRequestId()
  ): Promise<boolean> {
    const content = text.trim()
    if (!content || loadingRef.current) return false

    const view = viewRef.current
    const currentId = conversationIdRef.current
    const question = createMessage('user', content)

    setError('')
    setMessages((previous) => [...previous, question])
    updateLoading(true)

    try {
      const {
        conversationId: id,
        answer,
        sources,
        action,
        report,
      } = await api.sendChat(content, currentId, requestId)

      if (view === viewRef.current) {
        conversationIdRef.current = id
        setConversationId(id)
        setMessages((previous) => {
          const isSame = previous.some(
            ({ action: old }) => old?.id === action?.id
          )
          const earlier = !action
            ? previous
            : isSame
              ? withAction(previous, action)
              : withoutWaiting(previous)
          return [
            ...earlier,
            createMessage('model', answer, { sources, action, report }),
          ]
        })
        if (speakReply) onSpokenReplyRef.current(answer)
      } else {
        void refreshReopenedConversation(id)
      }

      void loadConversations()
    } catch (failure) {
      const failed: FailedMessage = {
        requestId,
        conversationId: currentId,
        content,
        speakReply,
        error: api.getErrorMessage(failure),
      }

      if (view === viewRef.current) {
        setMessages((previous) =>
          previous.filter((message) => message !== question)
        )
        setFailedMessages((previous) => [...previous, failed])
      } else if (currentId) {
        setFailedMessages((previous) => [...previous, failed])
        setError('A message in another chat was not answered.')
      } else {
        // That chat was never created, so its message has nowhere to appear.
        setError(`No response in your other chat for: "${content}"`)
      }

      // Also shows whether the assistant can be reached at all.
      void loadConversations()
    } finally {
      if (view === viewRef.current) updateLoading(false)
    }

    return true
  }

  // Stable, so that the messages are not redrawn while typing
  const updateAction = useCallback(
    (action: Action) => setMessages((previous) => withAction(previous, action)),
    []
  )

  function removeFailedMessage(failed: FailedMessage) {
    setFailedMessages((previous) => previous.filter((item) => item !== failed))
  }

  function retryMessage(failed: FailedMessage) {
    if (loadingRef.current) return
    removeFailedMessage(failed)
    void sendMessage(failed.content, failed.speakReply, failed.requestId)
  }

  // If the user left a chat and came back before its reply arrived, reload it.
  async function refreshReopenedConversation(id: string) {
    const view = viewRef.current
    if (conversationIdRef.current !== id || loadingRef.current) return

    try {
      const conversation = await api.getConversation(id)

      if (view === viewRef.current && !loadingRef.current) {
        setMessages(conversation.messages)
      }
    } catch {
      // The reply is saved and appears the next time the chat is opened.
    }
  }

  // The conversation is saved with its first message, so opening a new chat
  // and changing your mind leaves nothing behind.
  function startConversation() {
    openRequestRef.current += 1
    setOpening(false)
    setFailedMessages((previous) =>
      previous.filter((item) => item.conversationId !== null)
    )
    showConversation(null, [])
    setError('')
    if (searchRef.current) changeSearch('')
  }

  async function openConversation(id: string) {
    const request = ++openRequestRef.current
    setOpening(true)

    try {
      const conversation = await api.getConversation(id)

      // Ignore this result if another chat was opened in the meantime.
      if (request !== openRequestRef.current) return false

      showConversation(conversation.id, conversation.messages)
      setError('')
      return true
    } catch {
      if (request === openRequestRef.current) {
        setError('Could not open this conversation.')
        void loadConversations()
      }
      return false
    } finally {
      if (request === openRequestRef.current) setOpening(false)
    }
  }

  async function renameConversation(id: string, title: string) {
    try {
      await api.renameConversation(id, title)
      setConversations((previous) =>
        previous.map((item) => (item.id === id ? { ...item, title } : item))
      )
      setError('')
    } catch {
      setError('Could not rename this conversation.')
    }
  }

  async function removeConversation(id: string) {
    try {
      await api.deleteConversation(id)

      setFailedMessages((previous) =>
        previous.filter((item) => item.conversationId !== id)
      )
      if (conversationIdRef.current === id) showConversation(null, [])
      await loadConversations()
    } catch {
      setError('Could not delete this conversation.')
      void loadConversations()
    }
  }

  return {
    conversations,
    listStatus,
    testMode,
    search,
    conversationId,
    messages,
    failedMessages: failedMessages.filter(
      (item) => item.conversationId === conversationId
    ),
    loading,
    opening,
    error,
    changeSearch,
    retryList,
    sendMessage,
    updateAction,
    retryMessage,
    startConversation,
    openConversation,
    renameConversation,
    removeConversation,
  }
}
