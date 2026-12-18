import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import * as api from '../assistant.api'
import type { DailyReportSettings, Report } from '../types'
import { ReportView } from './ReportView'

const HOURS = Array.from({ length: 24 }, (_, hour) => ({
  hour,
  label: `${hour % 12 || 12}:00 ${hour < 12 ? 'AM' : 'PM'}`,
}))

/** YYYY-MM-DD today in the company's time zone, which can differ from this device's. */
const todayIn = (timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' }).format()

function getPeriods(today: string) {
  const at = (change: (date: Date) => void) => {
    const date = new Date(`${today}T00:00:00Z`)
    change(date)
    return date.toISOString().slice(0, 10)
  }
  // Monday is the first day of the week
  const monday = at((d) =>
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  )
  const sunday = at((d) =>
    d.setUTCDate(d.getUTCDate() + 6 - ((d.getUTCDay() + 6) % 7))
  )
  return [
    { label: 'Today', from: today, to: today },
    { label: 'This week', from: monday, to: sunday },
    {
      label: 'This month',
      from: at((d) => d.setUTCDate(1)),
      to: at((d) => d.setUTCMonth(d.getUTCMonth() + 1, 0)),
    },
  ]
}

function DailyReport({
  settings,
  onChange,
  onOpen,
}: {
  settings: DailyReportSettings
  onChange: (settings: DailyReportSettings) => Promise<void>
  onOpen: () => void
}) {
  const { enabled, hour, latest, timeZone } = settings
  return (
    <div className="daily-report">
      <div className="settings-row">
        <span>Automatic daily report</span>
        <button
          type="button"
          className={`voice-toggle ${enabled ? 'enabled' : ''}`}
          role="switch"
          aria-checked={enabled}
          aria-label="Automatic daily report"
          onClick={() => void onChange({ ...settings, enabled: !enabled })}
        >
          <span></span>
        </button>
      </div>

      {enabled && (
        <label className="settings-row voice-language-setting">
          <span>Ready at ({timeZone})</span>
          <select
            value={hour}
            onChange={(event) =>
              void onChange({ ...settings, hour: Number(event.target.value) })
            }
          >
            {HOURS.map((item) => (
              <option key={item.hour} value={item.hour}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      )}

      {latest && (
        <button type="button" className="secondary-button" onClick={onOpen}>
          Open the automatic report of {latest}
        </button>
      )}
    </div>
  )
}

/** Reports for a day, week, month or any dates, and the automatic one. */
export function ReportsPanel() {
  const [settings, setSettings] = useState<DailyReportSettings | null>(null)
  const [dates, setDates] = useState({ from: '', to: '' })
  const [report, setReport] = useState<Report | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const requestRef = useRef(0)

  async function load(task: () => Promise<Report>) {
    const request = ++requestRef.current
    setBusy(true)
    setError('')
    setReport(null)
    try {
      const result = await task()
      if (request === requestRef.current) setReport(result)
    } catch (failure) {
      if (request === requestRef.current) setError(api.getErrorMessage(failure))
    } finally {
      if (request === requestRef.current) setBusy(false)
    }
  }

  useEffect(() => {
    let isCurrent = true
    api.getDailySettings().then(
      (loaded) => {
        if (!isCurrent) return
        setSettings(loaded)
        const today = todayIn(loaded.timeZone)
        setDates({ from: today, to: today })
      },
      (failure) => isCurrent && setError(api.getErrorMessage(failure))
    )
    return () => {
      isCurrent = false
    }
  }, [])

  async function changeSettings({ enabled, hour }: DailyReportSettings) {
    setError('')
    try {
      setSettings(await api.updateDailySettings(enabled, hour))
    } catch (failure) {
      setError(api.getErrorMessage(failure))
    }
  }

  function showDates(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void load(() => api.getReport(dates.from, dates.to))
  }

  return (
    <>
      {settings && (
        <>
          <div className="period-buttons">
            {getPeriods(todayIn(settings.timeZone)).map(
              ({ label, from, to }) => (
                <button
                  key={label}
                  type="button"
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => {
                    setDates({ from, to })
                    void load(() => api.getReport(from, to))
                  }}
                >
                  {label}
                </button>
              )
            )}
          </div>

          <form className="period-dates" onSubmit={showDates}>
            <label>
              <span>From</span>
              <input
                type="date"
                required
                value={dates.from}
                max={dates.to || undefined}
                onChange={(event) =>
                  setDates({ ...dates, from: event.target.value })
                }
              />
            </label>
            <label>
              <span>To</span>
              <input
                type="date"
                required
                value={dates.to}
                min={dates.from || undefined}
                onChange={(event) =>
                  setDates({ ...dates, to: event.target.value })
                }
              />
            </label>
            <button type="submit" className="primary-button" disabled={busy}>
              Show
            </button>
          </form>

          <DailyReport
            settings={settings}
            onChange={changeSettings}
            onOpen={() => void load(api.getDailyReport)}
          />
        </>
      )}

      {busy && <p role="status">Preparing your report...</p>}
      {error && (
        <p className="action-result failed" role="alert">
          {error}
        </p>
      )}
      {report && <ReportView report={report} />}
    </>
  )
}
