import { useLayoutEffect } from 'react'
import type { KeyboardEvent, RefObject } from 'react'

const MAX_HEIGHT = 120

interface MessageInputProps {
  inputRef: RefObject<HTMLTextAreaElement | null>
  value: string
  placeholder: string
  maxLength: number
  onChange: (value: string) => void
}

/** Grows with the text. Enter sends; Shift+Enter starts a new line. */
export function MessageInput({
  inputRef,
  value,
  placeholder,
  maxLength,
  onChange,
}: MessageInputProps) {
  useLayoutEffect(() => {
    const input = inputRef.current
    if (!input) return

    input.style.height = 'auto'
    const borders = input.offsetHeight - input.clientHeight
    const height = input.scrollHeight + borders
    input.style.height = `${Math.min(height, MAX_HEIGHT)}px`
    input.style.overflowY = height > MAX_HEIGHT ? 'auto' : 'hidden'
  }, [inputRef, value])

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter also confirms Malayalam keyboard suggestions
    if (event.key !== 'Enter' || event.shiftKey) return
    if (event.nativeEvent.isComposing) return

    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }

  return (
    <textarea
      ref={inputRef}
      rows={1}
      value={value}
      placeholder={placeholder}
      maxLength={maxLength}
      enterKeyHint="send"
      aria-label="Message"
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={handleKeyDown}
    />
  )
}
