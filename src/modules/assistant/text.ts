import type { ChatMessage, Source } from './types'

// Older saved answers end with: *Source: SEEAKK Knowledge Base – …*
const SOURCE_LINE = /\n+\*Sources?: [^\n]*\*\s*$/

/** Hides the reference in older answers without changing what is saved. */
export function removeSource(answer: string) {
  return answer.replace(SOURCE_LINE, '')
}

/**
 * One line per company document, such as "Handbook, pages 2, 5".
 * Answers from the built-in guide don't show where they come from.
 */
export function listReferences(sources: Source[] = []) {
  const pages = new Map<string, Set<number>>()

  for (const { document, page } of sources) {
    if (!document) continue
    const found = pages.get(document) ?? new Set()
    if (page) found.add(page)
    pages.set(document, found)
  }

  return [...pages].map(([document, found]) => {
    if (found.size === 0) return document
    const numbers = [...found].sort((a, b) => a - b).join(', ')
    return `${document}, ${found.size === 1 ? 'page' : 'pages'} ${numbers}`
  })
}

/** Removes sources and common Markdown markers before speaking. */
export function toSpokenText(answer: string) {
  return removeSource(answer)
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[([^\]]+)\]\(.*?\)/g, '$1')
    .replace(/[#*_>~|-]/g, ' ')
    .replace(/\s+(?=[.,!?;:])/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function toExportText(
  title: string,
  messages: ChatMessage[],
  assistantName: string
) {
  const lines = messages.map(({ role, content, createdAt, sources }) => {
    const name = role === 'user' ? 'You' : assistantName
    const references = listReferences(sources)
      .map((reference) => `\n[${reference}]`)
      .join('')
    return `${name} (${new Date(createdAt).toLocaleString()}):\n${
      role === 'user' ? content : removeSource(content)
    }${references}`
  })

  return [title, `Exported ${new Date().toLocaleString()}`, '', ...lines].join(
    '\n\n'
  )
}

export function toFileName(title: string) {
  const name = title
    .replace(/[\p{Cc}<>:"/\\|?*.]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
    .trim()

  return `${name || 'conversation'}.txt`
}
