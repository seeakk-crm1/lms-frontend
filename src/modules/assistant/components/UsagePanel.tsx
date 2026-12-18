import { useEffect, useState } from 'react'
import * as api from '../assistant.api'
import type { UsageSummary, UsageTotals } from '../types'
import { DataTable } from './ReportView'

const DAYS = 30
const PROVIDERS: Record<string, string> = {
  gemini: 'Gemini',
  openrouter: 'OpenRouter',
  'gemini-embedding': 'Gemini search',
}

const money = (value: number) =>
  `$${value.toFixed(value > 0 && value < 1 ? 4 : 2)}`

const COLUMNS = ['Questions', 'AI calls', 'Failed', 'Tokens', 'Est. cost']
const toCells = (totals: UsageTotals) => [
  totals.questions,
  totals.aiCalls,
  totals.failures,
  totals.inputTokens + totals.outputTokens,
  money(totals.costUsd),
]

function Figures({ title, totals }: { title: string; totals: UsageTotals }) {
  return (
    <div className="report-section">
      <h4>{title}</h4>
      <dl className="report-figures">
        {toCells(totals).map((value, index) => (
          <div key={COLUMNS[index]}>
            <dt>{COLUMNS[index]}</dt>
            <dd>{value.toLocaleString('en-IN')}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** How much the company uses the AI, for administrators. */
export function UsagePanel() {
  const [usage, setUsage] = useState<UsageSummary | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let isCurrent = true
    api.getUsage(DAYS).then(
      (loaded) => isCurrent && setUsage(loaded),
      (failure) => isCurrent && setError(api.getErrorMessage(failure))
    )
    return () => {
      isCurrent = false
    }
  }, [])

  if (error) {
    return (
      <p className="action-result failed" role="alert">
        {error}
      </p>
    )
  }
  if (!usage) return <p role="status">Loading usage...</p>

  const { limits } = usage
  return (
    <section className="report" aria-label="AI usage">
      <Figures title="Today" totals={usage.today} />
      <Figures title={`Last ${usage.days} days`} totals={usage.total} />

      <div className="report-section">
        <h4>Details</h4>
        <details open>
          <summary>By employee</summary>
          <DataTable
            columns={['Employee', ...COLUMNS]}
            rows={usage.byUser.map((row) => [row.name, ...toCells(row)])}
          />
        </details>
        <details>
          <summary>By AI service</summary>
          <DataTable
            columns={['Service', ...COLUMNS.slice(1)]}
            rows={usage.byProvider.map((row) => [
              PROVIDERS[row.name] ?? row.name,
              ...toCells(row).slice(1),
            ])}
          />
        </details>
        <details>
          <summary>By day</summary>
          <DataTable
            columns={['Day (UTC)', ...COLUMNS]}
            rows={usage.byDay.map((row) => [row.day, ...toCells(row)])}
          />
        </details>
      </div>

      <p className="report-note">
        Limits: {limits.questionsPerDay} questions a day for the company,{' '}
        {limits.questionsPerUserPerDay} a day and {limits.questionsPerMinute} a
        minute for each employee. Reports made by the CRM use no AI and are not
        counted.
      </p>
      <p className="report-note">
        Costs are estimates in US dollars. The bill of the AI service decides.
      </p>
    </section>
  )
}
