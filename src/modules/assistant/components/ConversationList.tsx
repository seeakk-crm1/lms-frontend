import { useRef, useState } from 'react'
import type { Conversation } from '../types'
import { Icon } from './Icon'

const DEFAULT_TITLE = 'New conversation'
const MAX_TITLE_LENGTH = 100

interface ItemProps {
  conversation: Conversation
  isActive: boolean
  onOpen: () => void
  onRename: (title: string) => void
  onDelete: () => void
}

function ConversationItem({
  conversation,
  isActive,
  onOpen,
  onRename,
  onDelete,
}: ItemProps) {
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const cancelledRef = useRef(false)
  const title = conversation.title || DEFAULT_TITLE

  function finishEditing(value: string) {
    const newTitle = value.trim()
    setEditing(false)
    if (!cancelledRef.current && newTitle && newTitle !== title) {
      onRename(newTitle)
    }
  }

  function confirmDelete() {
    setConfirming(false) // If deleting fails, the chat is shown again
    onDelete()
  }

  if (editing) {
    return (
      <div className="conversation-item active">
        <input
          className="rename-input"
          defaultValue={title}
          maxLength={MAX_TITLE_LENGTH}
          aria-label="Conversation name"
          autoFocus
          onFocus={(event) => event.target.select()}
          onBlur={(event) => finishEditing(event.target.value)}
          onKeyDown={(event) => {
            // Enter also confirms Malayalam keyboard suggestions
            if (event.nativeEvent.isComposing) return
            if (event.key === 'Escape') {
              cancelledRef.current = true
              event.stopPropagation() // Keep the chat list open
            }
            if (event.key === 'Enter' || event.key === 'Escape') {
              event.currentTarget.blur()
            }
          }}
        />
      </div>
    )
  }

  if (confirming) {
    return (
      <div
        key="confirm" // New buttons, so the focus moves to Cancel
        className="conversation-item confirm-delete"
        role="alertdialog"
        aria-label={`Delete ${title}?`}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation() // Keep the chat list open
          setConfirming(false)
        }}
      >
        <span>Delete this chat?</span>
        <button type="button" autoFocus onClick={() => setConfirming(false)}>
          Cancel
        </button>
        <button type="button" className="confirm-button" onClick={confirmDelete}>
          Delete
        </button>
      </div>
    )
  }

  return (
    <div className={`conversation-item ${isActive ? 'active' : ''}`}>
      <button className="conversation-select" onClick={onOpen} title={title}>
        <Icon name="chat" size={15} />
        <span className="conversation-title">{title}</span>
      </button>

      <button
        className="rename-conversation"
        onClick={() => {
          cancelledRef.current = false
          setEditing(true)
        }}
        title="Rename conversation"
        aria-label={`Rename ${title}`}
      >
        <Icon name="pencil" size={14} />
      </button>

      <button
        className="delete-conversation"
        onClick={() => setConfirming(true)}
        title="Delete conversation"
        aria-label={`Delete ${title}`}
      >
        <Icon name="trash" size={14} />
      </button>
    </div>
  )
}

interface ConversationListProps {
  conversations: Conversation[]
  status: 'loading' | 'ready' | 'error'
  search: string
  activeId: string | null
  onSearch: (value: string) => void
  onRetry: () => void
  onOpen: (id: string) => void
  onRename: (id: string, title: string) => void
  onDelete: (id: string) => void
}

export function ConversationList({
  conversations,
  status,
  search,
  activeId,
  onSearch,
  onRetry,
  onOpen,
  onRename,
  onDelete,
}: ConversationListProps) {
  return (
    <>
      <div className="conversation-search">
        <Icon name="search" size={15} />
        <input
          type="search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Search chats..."
          aria-label="Search previous chats"
          maxLength={100}
        />
      </div>

      <p className="section-label">Previous chats</p>

      <div className="conversation-list">
        {status === 'error' && (
          <div className="empty-history" role="alert">
            Could not load conversation history.
            <button
              type="button"
              className="retry-button list-retry"
              onClick={onRetry}
            >
              <Icon name="retry" size={14} />
              Try again
            </button>
          </div>
        )}

        {status === 'loading' && conversations.length === 0 && (
          <p className="empty-history">Loading conversations...</p>
        )}

        {status === 'ready' && conversations.length === 0 && (
          <p className="empty-history">
            {search.trim()
              ? `No chats found for "${search.trim()}".`
              : 'No conversations yet. Ask a question to start one.'}
          </p>
        )}

        {conversations.map((conversation) => (
          <ConversationItem
            key={conversation.id}
            conversation={conversation}
            isActive={conversation.id === activeId}
            onOpen={() => onOpen(conversation.id)}
            onRename={(title) => onRename(conversation.id, title)}
            onDelete={() => onDelete(conversation.id)}
          />
        ))}
      </div>
    </>
  )
}
