import { memo } from 'react'
import ReactMarkdown from 'react-markdown'
import type { Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

const components: Components = {
  // Show an image's description instead of loading it: an image address in an
  // AI reply could send private data to another website.
  img: ({ alt }) => <>{alt}</>,
  // Open links in a new tab, without giving that site access to this page.
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="table-scroll">
      <table>{children}</table>
    </div>
  ),
}

/** Renders Markdown safely: raw HTML and unsafe links are never rendered. */
export const AnswerText = memo(function AnswerText({ text }: { text: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {text}
    </ReactMarkdown>
  )
})
