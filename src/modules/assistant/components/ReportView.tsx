import { useState } from 'react'
import * as api from '../assistant.api'
import { saveFile } from '../saveFile'
import type { Report, ReportCell, ReportDays, ReportTable } from '../types'
import { Icon } from './Icon'

const show = (value: ReportCell) =>
  typeof value === 'number' ? value.toLocaleString('en-IN') : value

export function DataTable({
  columns,
  rows,
}: Pick<ReportTable, 'columns' | 'rows'>) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, column) => (
                <td
                  key={column}
                  className={typeof cell === 'number' ? 'number' : undefined}
                >
                  {show(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ExportButtons({ from, to }: Pick<ReportDays, 'from' | 'to'>) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function download(format: 'pdf' | 'xlsx') {
    setBusy(true)
    setError('')
    try {
      const { name, file } = await api.exportReport(from, to, format)
      saveFile(name, file)
    } catch (failure) {
      setError(api.getErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="report-export">
        {(['pdf', 'xlsx'] as const).map((format) => (
          <button
            key={format}
            type="button"
            className="secondary-button"
            disabled={busy}
            onClick={() => void download(format)}
          >
            <Icon name="download" size={14} />
            {format === 'pdf' ? 'PDF' : 'Excel'}
          </button>
        ))}
        {busy && <span role="status">Preparing the file...</span>}
      </div>
      {error && (
        <p className="action-result failed" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

export function ReportView({ report }: { report: Report }) {
  return (
    <section className="report" aria-label={`Report for ${report.label}`}>
      <p className="report-title">{report.label}</p>
      <p className="report-details">
        {report.scope}. Prepared {report.preparedAt} ({report.timeZone}).
      </p>
      {report.canExport && <ExportButtons from={report.from} to={report.to} />}

      {report.sections.map(({ key, title, figures, tables, notes }) => (
        <div key={key} className="report-section">
          <h4>{title}</h4>

          {figures.length > 0 && (
            <dl className="report-figures">
              {figures.map(({ label, value }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{show(value)}</dd>
                </div>
              ))}
            </dl>
          )}

          {tables
            .filter(({ rows }) => rows.length > 0)
            .map((table) => (
              <details key={table.title}>
                <summary>
                  {table.title} <span>{show(table.total)}</span>
                </summary>
                <DataTable {...table} />
                {table.total > table.rows.length && (
                  <p className="report-note">
                    Showing {table.rows.length} of {show(table.total)}.
                    {report.canExport && ' The exported file has more.'}
                  </p>
                )}
              </details>
            ))}

          {notes.map((note) => (
            <p key={note} className="report-note">
              {note}
            </p>
          ))}
        </div>
      ))}
    </section>
  )
}

/** A report in an older chat. Loaded again, so it never shows old permissions. */
export function SavedReport({ days }: { days: ReportDays }) {
  const [report, setReport] = useState<Report | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    setBusy(true)
    setError('')
    try {
      setReport(await api.getReport(days.from, days.to))
    } catch (failure) {
      setError(api.getErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  if (report) return <ReportView report={report} />
  return (
    <>
      <button
        type="button"
        className="secondary-button"
        disabled={busy}
        onClick={() => void load()}
      >
        <Icon name="report" size={14} />
        {busy ? 'Loading report...' : 'Show report'}
      </button>
      {error && (
        <p className="action-result failed" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
