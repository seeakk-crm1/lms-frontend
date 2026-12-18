import { useState } from 'react'
import type { FormEvent } from 'react'
import * as api from '../assistant.api'
import type { Action, ActionField } from '../types'
import { Icon } from './Icon'

interface ActionCardProps {
  action: Action
  onChange: (action: Action) => void
}

const CLOSED_LABELS = {
  EXPIRED: 'Not confirmed in time, so nothing was changed. Please ask again.',
  CANCELLED: 'Cancelled. Nothing was changed.',
  UNKNOWN:
    'It is not certain whether this was saved. Please check the record in the CRM.',
}

function Field({
  field,
  value,
  disabled,
  onChange,
}: {
  field: ActionField
  value: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  const { label, type, required, options, minLength } = field
  const shared = {
    value,
    disabled,
    required,
    onChange: (event: { target: { value: string } }) =>
      onChange(event.target.value),
  }

  return (
    <label className="action-field">
      <span>
        {label}
        {!required && <small> (optional)</small>}
        {minLength ? <small> (at least {minLength} characters)</small> : null}
      </span>

      {type === 'select' && (
        <select {...shared}>
          <option value="">Choose...</option>
          {options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
      {type === 'textarea' && (
        <textarea {...shared} rows={2} maxLength={1000} />
      )}
      {type === 'text' && <input {...shared} type="text" maxLength={1000} />}
      {type === 'datetime' && <input {...shared} type="datetime-local" />}
    </label>
  )
}

/** A change the assistant prepared. Only the Confirm button carries it out. */
export function ActionCard({ action, onChange }: ActionCardProps) {
  const { id, card, status, result } = action
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      card.fields.map((field) => [field.id, field.value ?? ''])
    )
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(task: () => Promise<Action>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      onChange(await task())
    } catch (failure) {
      setError(api.getErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void run(() => api.confirmAction(id, values))
  }

  const isPending = status === 'PENDING'
  const isOpen = isPending || status === 'RUNNING'
  const setValue = (fieldId: string, value: string) =>
    setValues((previous) => ({ ...previous, [fieldId]: value }))
  // A field that belongs to a row is shown there, not below
  const rowFields = new Map(
    card.changes.map(({ fieldId }) => [
      fieldId,
      card.fields.find((field) => field.id === fieldId),
    ])
  )

  return (
    <form className={`action-card ${status.toLowerCase()}`} onSubmit={confirm}>
      <p className="action-title">{card.title}</p>
      <p className="action-lead">
        {card.lead}
        {card.about && <small>{card.about}</small>}
      </p>

      <dl>
        {card.changes.map(({ label, from, to, fieldId }) => {
          const field = isPending ? rowFields.get(fieldId) : undefined
          return (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {from !== undefined && (
                  <>
                    <del>{from}</del>
                    <span aria-label="changes to"> → </span>
                  </>
                )}
                {field ? (
                  <select
                    aria-label={label}
                    value={values[field.id]}
                    disabled={busy}
                    onChange={(event) => setValue(field.id, event.target.value)}
                  >
                    {field.options?.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <strong>{to}</strong>
                )}
              </dd>
            </div>
          )
        })}
      </dl>

      {isPending &&
        card.fields
          .filter((field) => !rowFields.has(field.id))
          .map((field) => (
            <Field
              key={field.id}
              field={field}
              value={values[field.id]}
              disabled={busy}
              onChange={(value) => setValue(field.id, value)}
            />
          ))}

      {isPending && card.warning && (
        <p className="action-warning">{card.warning}</p>
      )}

      <div role="status">
        {error && <p className="action-result failed">{error}</p>}
        {status === 'SUCCEEDED' && (
          <p className="action-result done">
            <Icon name="check" size={15} /> {result}
          </p>
        )}
        {status === 'FAILED' && (
          <p className="action-result failed">{result}</p>
        )}
        {status === 'RUNNING' && !busy && (
          <p className="action-result">This is still being carried out.</p>
        )}
        {status in CLOSED_LABELS && (
          <p className="action-result">
            {CLOSED_LABELS[status as keyof typeof CLOSED_LABELS]}
          </p>
        )}
      </div>

      {isOpen && (
        <div className="action-buttons">
          {isPending && (
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={() => void run(() => api.cancelAction(id))}
            >
              Cancel
            </button>
          )}
          <button type="submit" className="primary-button" disabled={busy}>
            {busy ? 'Saving...' : isPending ? 'Confirm' : 'Check again'}
          </button>
        </div>
      )}
    </form>
  )
}
