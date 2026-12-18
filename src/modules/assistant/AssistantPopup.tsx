import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import * as api from './assistant.api'
import './assistant.css'
import { ConversationList } from './components/ConversationList'
import { DocumentsPanel } from './components/DocumentsPanel'
import { Icon } from './components/Icon'
import { FailedMessageItem, Message } from './components/Message'
import { MessageInput } from './components/MessageInput'
import { ReportsPanel } from './components/ReportsPanel'
import { Settings } from './components/Settings'
import { UsagePanel } from './components/UsagePanel'
import { readableTextColor } from './assistant.config'
import type { AssistantConfig } from './assistant.config'
import { saveFile } from './saveFile'
import { toExportText, toFileName } from './text'
import type { Action, Features } from './types'
import { useChat } from './useChat'
import { useDraggableRobot } from './useDraggableRobot'
import { useSettings } from './useSettings'
import { useSpeech } from './useSpeech'

const MAX_MESSAGE_LENGTH = 5000
const SLOW_REPLY_MS = 10_000

const REPORT_SUGGESTION = 'Give me my complete report for today'
const ACTION_SUGGESTION = 'Schedule a meeting with a lead for tomorrow at 11 AM'

// All answered by the knowledge base
const SUGGESTIONS = [
  'How do I create a new lead?',
  'How do I handle overdue follow-ups?',
  'How do I assign many leads at once?',
  'What does LOB mean?',
]

function getBrandStyle(color: string | undefined) {
  return color
    ? ({
        '--brand': color,
        '--brand-text': readableTextColor(color),
      } as CSSProperties)
    : undefined
}

function downloadText(fileName: string, text: string) {
  // The mark at the start makes every Windows app read Malayalam correctly.
  saveFile(
    fileName,
    new Blob(['\uFEFF', text], { type: 'text/plain;charset=utf-8' })
  )
}

const PANELS = {
  reports: { title: 'Reports', Content: ReportsPanel },
  documents: { title: 'Company documents', Content: DocumentsPanel },
  usage: { title: 'AI usage', Content: UsagePanel },
}

function TypingIndicator() {
  const [isSlow, setIsSlow] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setIsSlow(true), SLOW_REPLY_MS)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div role="status" aria-label="Assistant is typing">
      <div className="typing-indicator">
        <span></span>
        <span></span>
        <span></span>
      </div>
      {isSlow && (
        <p className="slow-reply">This is taking longer than usual...</p>
      )}
    </div>
  )
}

interface AssistantPopupProps {
  config: AssistantConfig
  /** May see the company's AI usage and documents. The backend checks it again. */
  canManage: boolean
}

/** The floating robot and the chat popup it opens. */
function AssistantPopup({ config, canManage }: AssistantPopupProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [input, setInput] = useState('')
  const [panel, setPanel] = useState<keyof typeof PANELS | null>(null)
  const [features, setFeatures] = useState<Features | null>(null)
  const queryClient = useQueryClient()

  const widgetRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const settings = useSettings(config)
  const robot = useDraggableRobot(() => setIsOpen(true))
  const chat = useChat({
    isOpen,
    onSpokenReply: (answer) => {
      // The stop button is inside the popup, so stay silent once it's closed.
      if (isOpen) speech.speak(answer)
    },
  })
  const speech = useSpeech({
    language: settings.language,
    voiceResponses: settings.voiceResponses,
    onTranscript: setInput,
    onQuestion: (question) => send(question, true),
  })

  useEffect(() => {
    if (!isOpen || features) return
    // Without an answer these parts stay hidden. Asked again on the next open.
    api.getFeatures().then(setFeatures, () => {})
  }, [isOpen, features])

  const { updateAction } = chat
  const handleActionChange = useCallback(
    (action: Action) => {
      updateAction(action)
      // The CRM page behind the popup may show the changed record
      if (action.status === 'SUCCEEDED') void queryClient.invalidateQueries()
    },
    [updateAction, queryClient]
  )

  // Typed messages get a text reply only; microphone questions are also spoken.
  function send(message: string, speakReply: boolean) {
    if (!message.trim() || chat.loading || chat.opening) return
    speech.cancelListening()
    speech.stopSpeaking()
    speech.clearSpeechError()
    setInput('')
    void chat.sendMessage(message, speakReply)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    send(input, false)
  }

  function close() {
    setIsOpen(false)
    setSidebarOpen(false)
    // The controls for these disappear with the popup.
    speech.cancelListening()
    speech.stopSpeaking()
  }

  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })

  // Close popup when clicking outside.
  useEffect(() => {
    if (!isOpen) return

    function handleOutsideClick(event: MouseEvent) {
      if (!widgetRef.current?.contains(event.target as Node)) {
        closeRef.current()
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [isOpen])

  // Show the newest message; a long new answer is shown from its first line.
  useEffect(() => {
    const body = bodyRef.current
    if (!body) return

    const last = [...body.querySelectorAll('.chat-message')].at(-1)
    const isNewAnswer =
      !chat.loading &&
      chat.messages.at(-1)?.isNew &&
      last?.classList.contains('ai-message')

    const isTall =
      last !== undefined &&
      (last.clientHeight > body.clientHeight ||
        chat.messages.at(-1)?.report !== undefined)

    if (last && isNewAnswer && isTall) {
      const offset =
        last.getBoundingClientRect().top - body.getBoundingClientRect().top
      body.scrollBy({ top: offset - 12, behavior: 'smooth' })
    } else {
      body.scrollTo({ top: body.scrollHeight, behavior: 'smooth' })
    }
  }, [chat.messages, chat.loading, chat.failedMessages.length, isOpen])

  function openPanel(name: keyof typeof PANELS) {
    speech.cancelListening()
    speech.stopSpeaking()
    setPanel(name)
    setSidebarOpen(false)
  }

  function handleNewChat() {
    setPanel(null)
    speech.cancelListening()
    speech.stopSpeaking()
    chat.startConversation()
    setInput('')
    setSidebarOpen(false)
  }

  async function handleOpenConversation(id: string) {
    speech.cancelListening()
    speech.stopSpeaking()
    if (await chat.openConversation(id)) {
      setPanel(null)
      setSidebarOpen(false)
    }
  }

  function handleDeleteConversation(id: string) {
    if (id === chat.conversationId) {
      speech.cancelListening()
      speech.stopSpeaking()
    }
    void chat.removeConversation(id)
  }

  function handleExport() {
    const title =
      chat.conversations.find((item) => item.id === chat.conversationId)
        ?.title ||
      chat.messages[0]?.content.slice(0, 60) ||
      'Conversation'

    downloadText(
      toFileName(title),
      toExportText(title, chat.messages, config.assistantName)
    )
  }

  const suggestions = [
    ...(features?.reports ? [REPORT_SUGGESTION] : []),
    ...(features?.actions ? [ACTION_SUGGESTION] : []),
    ...SUGGESTIONS,
  ]
  const openedPanel = panel && PANELS[panel]
  const brandStyle = getBrandStyle(config.brandColor)
  const onlineLabel = chat.testMode ? 'Test mode' : 'Online'
  const isEmpty =
    chat.messages.length === 0 &&
    chat.failedMessages.length === 0 &&
    !chat.opening
  const micLabel = speech.isListening ? 'Stop listening' : 'Start voice input'

  return (
    <div
      className={`seeakk-assistant ${settings.theme}-theme${brandStyle ? ' custom-brand' : ''}`}
      style={brandStyle}
    >
      <div
        className="assistant-widget"
        ref={widgetRef}
        style={{
          position: 'fixed',
          left: robot.position.x,
          top: robot.position.y,
        }}
      >
        {isOpen && (
          <div
            className="chat-window"
            role="dialog"
            aria-label={config.assistantName}
            style={{ position: 'fixed', maxWidth: 'none', ...robot.popup }}
          >
            <div className="chat-header">
              <button
                className="menu-button"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                aria-label="Toggle conversation history"
                aria-expanded={sidebarOpen}
              >
                <Icon name="panel" />
              </button>

              <div className="assistant-avatar">
                <img src={config.logoUrl} alt="" />
              </div>

              <div className="header-info">
                <h3>{config.assistantName}</h3>
                <span className={chat.listStatus === 'error' ? 'offline' : ''}>
                  <i></i>
                  {chat.listStatus === 'error' ? 'Not connected' : onlineLabel}
                </span>
              </div>

              {chat.messages.length > 0 && (
                <button
                  className="export-button"
                  onClick={handleExport}
                  aria-label="Export conversation as text"
                  title="Export conversation as text"
                >
                  <Icon name="download" />
                </button>
              )}

              <button
                className="close-button"
                onClick={close}
                aria-label="Close assistant"
              >
                <Icon name="close" />
              </button>
            </div>

            {openedPanel && (
              <div className="chat-panel">
                <div className="panel-heading">
                  <h2>{openedPanel.title}</h2>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setPanel(null)}
                  >
                    Back to chat
                  </button>
                </div>
                <openedPanel.Content />
              </div>
            )}

            {/* Kept while a panel is open, so nothing typed or shown is lost */}
            <div className="chat-main" hidden={openedPanel !== null}>
              <div className="chat-body" ref={bodyRef}>
                {isEmpty && (
                  <>
                    <div className="welcome-message">
                      <h2>Hello, {config.userName}! 👋</h2>
                      <p>{config.welcomeMessage}</p>
                    </div>

                    <div className="suggestions">
                      <p className="section-label">Try asking</p>

                      {suggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          onClick={() => {
                            setInput(suggestion)
                            inputRef.current?.focus()
                          }}
                        >
                          {suggestion}
                          <Icon name="chevron" size={14} />
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {chat.opening && (
                  <p className="opening-chat" role="status">
                    Opening conversation...
                  </p>
                )}

                <div aria-live="polite">
                  {chat.messages.map((message) => (
                    <Message
                      key={message.id}
                      message={message}
                      onActionChange={handleActionChange}
                    />
                  ))}
                </div>

                {chat.failedMessages.map((failed) => (
                  <FailedMessageItem
                    key={failed.requestId}
                    failed={failed}
                    disabled={chat.loading}
                    onRetry={() => chat.retryMessage(failed)}
                  />
                ))}

                {chat.loading && <TypingIndicator />}
              </div>

              {chat.error && (
                <div className="chat-error" role="alert">
                  {chat.error}
                </div>
              )}

              {input.length > MAX_MESSAGE_LENGTH - 500 && (
                <div className="input-limit">
                  {input.length} / {MAX_MESSAGE_LENGTH} characters
                </div>
              )}

              <form className="chat-input" onSubmit={handleSubmit}>
                <MessageInput
                  inputRef={inputRef}
                  value={input}
                  onChange={setInput}
                  maxLength={MAX_MESSAGE_LENGTH}
                  placeholder={
                    speech.isListening
                      ? 'Listening to your voice...'
                      : 'Ask me anything...'
                  }
                />

                <button
                  type="button"
                  className={`mic-button ${speech.isListening ? 'listening' : ''}`}
                  onClick={
                    speech.isListening
                      ? speech.stopListening
                      : speech.startListening
                  }
                  disabled={chat.loading || chat.opening}
                  aria-label={micLabel}
                  title={micLabel}
                >
                  <Icon name={speech.isListening ? 'stop' : 'mic'} />
                </button>

                <button
                  type="submit"
                  className="send-button"
                  disabled={chat.loading || chat.opening || !input.trim()}
                  aria-label="Send message"
                >
                  <Icon name="send" />
                </button>
              </form>

              {speech.isSpeaking && (
                <div className="speech-playback-control">
                  <span className="speaking-label">
                    <Icon name="speaker" size={15} /> Speaking
                  </span>
                  <button type="button" onClick={speech.stopSpeaking}>
                    Stop speaking
                  </button>
                </div>
              )}

              {speech.isListening && (
                <div className="speech-status">
                  <span>Listening</span>
                  <div className="speech-dots">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>
              )}

              {speech.speechError && (
                <div className="speech-error" role="alert">
                  {speech.speechError}
                </div>
              )}
            </div>

            {sidebarOpen && (
              <div
                className="conversation-sidebar"
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setSidebarOpen(false)
                }}
              >
                <div className="sidebar-heading">
                  <button className="new-chat-button" onClick={handleNewChat}>
                    <Icon name="plus" size={16} /> New chat
                  </button>
                  <button
                    className="close-sidebar"
                    onClick={() => setSidebarOpen(false)}
                    aria-label="Close conversation history"
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>

                <ConversationList
                  conversations={chat.conversations}
                  status={chat.listStatus}
                  search={chat.search}
                  activeId={chat.conversationId}
                  onSearch={chat.changeSearch}
                  onRetry={chat.retryList}
                  onOpen={handleOpenConversation}
                  onRename={chat.renameConversation}
                  onDelete={handleDeleteConversation}
                />

                {(features?.reports || canManage) && (
                  <div className="sidebar-links">
                    {features?.reports && (
                      <button
                        type="button"
                        onClick={() => openPanel('reports')}
                      >
                        <Icon name="report" size={15} /> Reports
                      </button>
                    )}
                    {canManage && features?.documents && (
                      <button
                        type="button"
                        onClick={() => openPanel('documents')}
                      >
                        <Icon name="copy" size={15} /> Documents
                      </button>
                    )}
                    {canManage && (
                      <button type="button" onClick={() => openPanel('usage')}>
                        <Icon name="usage" size={15} /> AI usage
                      </button>
                    )}
                  </div>
                )}

                <Settings
                  themeMode={settings.themeMode}
                  voiceResponses={settings.voiceResponses}
                  language={settings.language}
                  languages={config.languages}
                  onThemeChange={settings.setThemeMode}
                  onVoiceResponsesChange={(enabled) => {
                    if (!enabled) speech.stopSpeaking()
                    settings.setVoiceResponses(enabled)
                  }}
                  onLanguageChange={settings.setLanguage}
                />
              </div>
            )}
          </div>
        )}

        {!isOpen && (
          <button
            className="robot-button"
            aria-label="Drag or open AI Assistant"
            {...robot.robotHandlers}
          >
            <img src="/assistant/robot-mascot.webp" alt="AI Robot" draggable={false} />
          </button>
        )}
      </div>
    </div>
  )
}

export default AssistantPopup
