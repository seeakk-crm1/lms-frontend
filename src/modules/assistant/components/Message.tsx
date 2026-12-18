import { memo, useEffect, useState } from 'react'
import { listReferences, removeSource } from '../text'
import type { Action, ChatMessage, FailedMessage } from '../types'
import { ActionCard } from './ActionCard'
import { AnswerText } from './AnswerText'
import { Icon } from './Icon'
import { ReportView, SavedReport } from './ReportView'

const LONG_ANSWER = 1500

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return copyWithSelection(text)
  }
}

// Some mobile WebViews don't allow the clipboard API.
function copyWithSelection(text: string) {
  const area = document.createElement('textarea')
  area.value = text
  area.readOnly = true
  area.style.cssText = 'position:fixed;top:0;opacity:0'
  document.body.append(area)
  area.select()

  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    area.remove()
  }
}

const COPY_LABELS = {
  idle: 'Copy',
  copied: 'Copied',
  failed: 'Could not copy',
}

function CopyButton({ text }: { text: string }) {
  const [status, setStatus] = useState<keyof typeof COPY_LABELS>('idle')

  useEffect(() => {
    if (status === 'idle') return
    const timer = window.setTimeout(() => setStatus('idle'), 2000)
    return () => window.clearTimeout(timer)
  }, [status])

  return (
    <button
      type="button"
      className="copy-button"
      onClick={async () =>
        setStatus((await copyText(text)) ? 'copied' : 'failed')
      }
    >
      <Icon name={status === 'copied' ? 'check' : 'copy'} size={14} />
      {COPY_LABELS[status]}
    </button>
  )
}

// Memoised so typing in the input box doesn't redraw the whole chat.
export const Message = memo(function Message({
  message: { role, content, isNew, sources, action, report, reportDays },
  onActionChange,
}: {
  message: ChatMessage
  onActionChange: (action: Action) => void
}) {
  // A new answer is about to be read; long answers in old chats start short.
  const [expanded, setExpanded] = useState(Boolean(isNew))

  if (role === 'user') {
    return <div className="chat-message user-message">{content}</div>
  }

  const text = removeSource(content)
  const isLong = text.length > LONG_ANSWER
  const references = listReferences(sources)

  return (
    <>
      <div className="chat-message ai-message">
        <div className={isLong && !expanded ? 'answer-collapsed' : undefined}>
          <AnswerText text={text} />
        </div>

        {references.length > 0 && (
          <ul className="message-references" aria-label="From your documents">
            {references.map((reference) => (
              <li key={reference}>
                <Icon name="report" size={13} />
                {reference}
              </li>
            ))}
          </ul>
        )}

        <div className="message-actions">
          {isLong && (
            <button
              type="button"
              className="show-more"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? 'Show less' : 'Show more'}
            </button>
          )}
          <CopyButton text={text} />
        </div>
      </div>

      {action && <ActionCard action={action} onChange={onActionChange} />}
      {report && <ReportView report={report} />}
      {!report && reportDays && <SavedReport days={reportDays} />}
    </>
  )
})

interface FailedMessageItemProps {
  failed: FailedMessage
  disabled: boolean
  onRetry: () => void
}

export function FailedMessageItem({
  failed,
  disabled,
  onRetry,
}: FailedMessageItemProps) {
  return (
    <>
      <div className="chat-message user-message failed-message">
        {failed.content}
      </div>
      <div className="failed-details" role="alert">
        <span>{failed.error}</span>
        <button
          type="button"
          className="retry-button"
          onClick={onRetry}
          disabled={disabled}
        >
          <Icon name="retry" size={14} />
          Retry
        </button>
      </div>
    </>
  )
}
