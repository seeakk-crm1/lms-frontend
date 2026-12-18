import { useCallback, useEffect, useRef, useState } from 'react'
import * as api from '../assistant.api'
import { saveFile } from '../saveFile'
import type { CompanyDocument } from '../types'
import { Icon } from './Icon'

const REFRESH_MS = 4000

const isBusy = ({ status, search }: CompanyDocument) =>
  status === 'PROCESSING' || search === 'preparing'

function describe({ status, search, pageCount }: CompanyDocument) {
  if (status === 'PROCESSING') return 'Reading the file...'
  const pages = pageCount && `${pageCount} ${pageCount === 1 ? 'page' : 'pages'}`
  const state = {
    meaning: 'Ready',
    preparing: 'Ready, still improving the search',
    words: 'Ready, found by exact words only',
  }[search ?? 'meaning']
  return [pages, state].filter(Boolean).join(' · ')
}

function DocumentItem({
  document: item,
  onDownload,
  onDelete,
}: {
  document: CompanyDocument
  onDownload: () => void
  onDelete: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const { fileName, status, errorMessage } = item

  if (confirming) {
    return (
      <li
        key="confirm" // New buttons, so the focus moves to Cancel
        className="document-item confirm-delete"
        role="alertdialog"
        aria-label={`Delete ${fileName}?`}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setConfirming(false)
        }}
      >
        <span>Delete this file?</span>
        <button type="button" autoFocus onClick={() => setConfirming(false)}>
          Cancel
        </button>
        <button type="button" className="confirm-button" onClick={onDelete}>
          Delete
        </button>
      </li>
    )
  }

  return (
    <li className="document-item">
      <Icon name="report" size={16} />
      <div className="document-name" title={fileName}>
        <span>{fileName}</span>
        <small className={status === 'FAILED' ? 'failed' : ''}>
          {status === 'FAILED' ? errorMessage : describe(item)}
        </small>
      </div>
      <button
        type="button"
        className="rename-conversation"
        onClick={onDownload}
        aria-label={`Download ${fileName}`}
        title="Download"
      >
        <Icon name="download" size={15} />
      </button>
      <button
        type="button"
        className="delete-conversation"
        onClick={() => setConfirming(true)}
        aria-label={`Delete ${fileName}`}
        title="Delete"
      >
        <Icon name="trash" size={15} />
      </button>
    </li>
  )
}

/** Company files the assistant can answer from, for administrators. */
export function DocumentsPanel() {
  const [documents, setDocuments] = useState<CompanyDocument[] | null>(null)
  const [uploading, setUploading] = useState('')
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const requestRef = useRef(0)

  const load = useCallback(async () => {
    const request = ++requestRef.current
    try {
      const list = await api.listDocuments()
      // A slower, older reply must not bring back a deleted file
      if (request === requestRef.current) setDocuments(list)
    } catch (failure) {
      if (request === requestRef.current) setError(api.getErrorMessage(failure))
    }
  }, [])

  useEffect(() => {
    void load()
    return () => {
      requestRef.current += 1 // Ignores replies after the panel is closed
    }
  }, [load])

  const isWaiting = documents?.some(isBusy) ?? false
  useEffect(() => {
    if (!isWaiting) return
    const timer = window.setInterval(() => void load(), REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [isWaiting, load])

  async function upload(files: File[]) {
    const problems: string[] = []
    setError('')
    for (const file of files) {
      setUploading(file.name)
      try {
        await api.uploadDocument(file)
      } catch (failure) {
        problems.push(`${file.name}: ${api.getErrorMessage(failure)}`)
      }
    }
    setUploading('')
    await load()
    setError(problems.join('\n'))
  }

  async function attempt(work: () => Promise<void>) {
    setError('')
    try {
      await work()
    } catch (failure) {
      setError(api.getErrorMessage(failure))
    }
  }

  return (
    <section aria-label="Company documents">
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.txt,.md"
        multiple
        hidden
        aria-label="Choose files"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = '' // Allows choosing the same file again
          if (files.length > 0) void upload(files)
        }}
      />
      <button
        type="button"
        className="primary-button document-upload"
        disabled={uploading !== ''}
        onClick={() => inputRef.current?.click()}
      >
        <Icon name="plus" size={15} />
        <span>{uploading ? `Uploading ${uploading}` : 'Add PDF, TXT or MD'}</span>
      </button>

      {error && (
        <p className="action-result failed document-error" role="alert">
          {error}
        </p>
      )}

      {!documents && !error && <p role="status">Loading documents...</p>}
      {documents?.length === 0 && (
        <p>Add your company&apos;s policies or price lists, then ask about them.</p>
      )}
      <ul className="document-list">
        {documents?.map((item) => (
          <DocumentItem
            key={item.id}
            document={item}
            onDownload={() =>
              void attempt(async () =>
                saveFile(item.fileName, await api.downloadDocument(item.id))
              )
            }
            onDelete={() =>
              void attempt(async () => {
                await api.deleteDocument(item.id)
                await load()
              })
            }
          />
        ))}
      </ul>

      <p className="report-note">
        Everyone in your company who uses the assistant can get answers from
        these files. They are also sent to the AI service, so leave out
        passwords and private details.
      </p>
    </section>
  )
}
