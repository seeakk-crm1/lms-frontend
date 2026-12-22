import React, { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { RefreshCw, RotateCcw } from 'lucide-react';
import {
  META_CAPI_V2_KEYS,
  listCapiEvents,
  listCapiRules,
  retryFailedCapiEvents,
  type CapiConnectionView,
  type CapiEventItem,
  type CapiEventQuery,
} from '../../../services/metaCapi.api';
import { EVENT_STATUS_LABEL, dateRangeBounds, describeCapiError, eventStatusLabel, eventStatusTone, leadLinkTarget, netEventNames } from '../../../utils/metaCapiV2.ts';
import { ChipTone, ConfirmDialog, Notice, Spinner, useCapiAction, useCapiTime } from './shared';

/**
 * Event log: what SEEAKK recorded and what Meta answered, per Meta lead. Filters: status, event name, connection, date range
 * (workspace time zone). Lead names appear only when the viewer may see that lead (the server decides: leadVisible).
 */

const STATUS_OPTIONS = ['SENT', 'FAILED', 'PENDING', 'SENDING', 'SKIPPED_NOT_MAPPED', 'SKIPPED_TOO_OLD'] as const;
const PAGE_SIZES = [25, 50, 100] as const;

const todayIn = (timeZone: string): string => {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  }
};

const LeadCell: React.FC<{ item: CapiEventItem }> = ({ item }) => {
  if (!item.leadVisible || !item.lead) return <span className="text-ink-faint">Lead hidden</span>;
  return (
    <Link
      to={leadLinkTarget(item.lead).to}
      state={leadLinkTarget(item.lead).state}
      className="font-medium text-emerald-800 underline-offset-2 hover:underline"
      title="Open this lead in the Leads list"
    >
      {item.lead.name}
    </Link>
  );
};

const EventLogPanel: React.FC<{
  connections: CapiConnectionView[];
  timeZone: string;
  connectionId: string | null;
  onConnectionChange: (id: string | null) => void;
  onChanged: () => void;
  headingId: string;
}> = ({ connections, timeZone, connectionId, onConnectionChange, onChanged, headingId }) => {
  const { format } = useCapiTime();
  const uid = useId();
  const [status, setStatus] = useState('');
  const [eventName, setEventName] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(25);
  const [retrying, setRetrying] = useState(false);
  const [retryNotice, setRetryNotice] = useState<string | null>(null);
  const retry = useCapiAction();
  const today = useMemo(() => todayIn(timeZone), [timeZone]);

  const rulesQuery = useQuery({
    queryKey: META_CAPI_V2_KEYS.rules(connectionId ?? ''),
    queryFn: () => listCapiRules(connectionId!),
    enabled: Boolean(connectionId),
  });
  const eventNames = connectionId ? netEventNames(rulesQuery.data ?? []) : [];

  const dateProblem = from && to && from > to ? 'The "From" date is after the "To" date.' : null;
  const bounds = dateRangeBounds(dateProblem ? '' : from, dateProblem ? '' : to, timeZone);
  const query: CapiEventQuery = {
    connectionId: connectionId ?? undefined,
    status: status || undefined,
    eventName: eventName || undefined,
    from: bounds.from,
    to: bounds.to,
    page,
    pageSize,
  };

  const eventsQuery = useQuery({
    queryKey: META_CAPI_V2_KEYS.events(query),
    queryFn: () => listCapiEvents(query),
    placeholderData: (previous) => previous,
    enabled: !dateProblem,
  });

  const data = eventsQuery.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const resetPage = () => setPage(1);

  const doRetry = async () => {
    const done = await retry.run(() => retryFailedCapiEvents(connectionId ?? undefined));
    if (!done) return;
    setRetrying(false);
    const text = done.requeued === 0 ? 'No failed events to retry.' : `Requeued ${done.requeued} failed ${done.requeued === 1 ? 'event' : 'events'}.`;
    setRetryNotice(text);
    toast.success(text);
    onChanged();
  };

  return (
    <section aria-labelledby={headingId} className="space-y-4" data-testid="capi-event-log">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <div className="space-y-1">
          <label htmlFor={`${uid}-connection`} className="ui-label block">
            Connection
          </label>
          <select
            id={`${uid}-connection`}
            className="ui-input"
            value={connectionId ?? ''}
            onChange={(event) => {
              setEventName('');
              onConnectionChange(event.target.value || null);
              resetPage();
            }}
          >
            <option value="">All connections</option>
            {connections.map((connection) => (
              <option key={connection.id} value={connection.id}>
                {connection.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor={`${uid}-status`} className="ui-label block">
            Status
          </label>
          <select
            id={`${uid}-status`}
            className="ui-input"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              resetPage();
            }}
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((item) => (
              <option key={item} value={item}>
                {EVENT_STATUS_LABEL[item]}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor={`${uid}-event`} className="ui-label block">
            Event name
          </label>
          <select
            id={`${uid}-event`}
            className="ui-input font-mono"
            value={eventName}
            disabled={!connectionId}
            aria-describedby={!connectionId ? `${uid}-event-hint` : undefined}
            onChange={(event) => {
              setEventName(event.target.value);
              resetPage();
            }}
          >
            <option value="">All events</option>
            {eventNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          {!connectionId ? (
            <p id={`${uid}-event-hint`} className="text-xs text-ink-faint">
              Choose a connection to filter by event.
            </p>
          ) : null}
        </div>
        <div className="space-y-1">
          <label htmlFor={`${uid}-from`} className="ui-label block">
            From
          </label>
          <input
            id={`${uid}-from`}
            type="date"
            className="ui-input"
            value={from}
            max={to || today}
            aria-invalid={Boolean(dateProblem)}
            aria-describedby={dateProblem ? `${uid}-date-error` : undefined}
            onChange={(event) => {
              setFrom(event.target.value);
              resetPage();
            }}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor={`${uid}-to`} className="ui-label block">
            To
          </label>
          <input
            id={`${uid}-to`}
            type="date"
            className="ui-input"
            value={to}
            min={from || undefined}
            max={today}
            aria-invalid={Boolean(dateProblem)}
            aria-describedby={dateProblem ? `${uid}-date-error` : undefined}
            onChange={(event) => {
              setTo(event.target.value);
              resetPage();
            }}
          />
        </div>
      </div>
      {dateProblem ? (
        <p id={`${uid}-date-error`} className="text-xs font-medium text-red-700">
          {dateProblem}
        </p>
      ) : null}
      <p className="text-xs text-ink-faint">Dates use the workspace time zone ({timeZone}).</p>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="ui-btn ui-btn-secondary" onClick={() => eventsQuery.refetch()} disabled={eventsQuery.isFetching}>
            {eventsQuery.isFetching ? <Spinner /> : <RefreshCw size={14} aria-hidden="true" />}
            Reload
          </button>
          <button
            type="button"
            className="ui-btn ui-btn-secondary"
            onClick={() => {
              retry.clearError();
              setRetrying(true);
            }}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Retry failed
          </button>
        </div>
        <div role="status" aria-live="polite" className="text-sm text-ink-soft" data-testid="capi-retry-status">
          {retryNotice}
        </div>
      </div>

      {eventsQuery.isError && !data ? (
        <Notice
          tone="error"
          title={describeCapiError(eventsQuery.error)}
          testId="capi-events-error"
          action={
            <button type="button" className="ui-btn ui-btn-secondary" onClick={() => eventsQuery.refetch()}>
              Try again
            </button>
          }
        />
      ) : null}
      {eventsQuery.isError && data ? <Notice tone="warning" title="Showing the last loaded events. The newest could not load." /> : null}

      {!data && eventsQuery.isPending && !dateProblem ? (
        <p className="flex items-center gap-2 text-sm text-ink-soft" role="status">
          <Spinner /> Loading events…
        </p>
      ) : null}

      {data ? (
        <div className="ui-surface ui-solid overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ui-table min-w-[760px]" aria-label="Events sent to Meta" aria-busy={eventsQuery.isFetching}>
              <thead>
                <tr>
                  <th scope="col" className="ui-th">Meta lead ID</th>
                  <th scope="col" className="ui-th">Lead</th>
                  <th scope="col" className="ui-th">Event</th>
                  <th scope="col" className="ui-th">Connection</th>
                  <th scope="col" className="ui-th">Status</th>
                  <th scope="col" className="ui-th text-right">Tries</th>
                  <th scope="col" className="ui-th">Time</th>
                  <th scope="col" className="ui-th">Error</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id}>
                    <td className="ui-td font-mono text-xs break-all">{item.metaLeadId}</td>
                    <td className="ui-td"><LeadCell item={item} /></td>
                    <td className="ui-td font-mono text-xs">{item.eventName}</td>
                    <td className="ui-td">{item.connectionName}</td>
                    <td className="ui-td">
                      <ChipTone tone={eventStatusTone(item.status)}>
                        {item.status === 'SKIPPED_NOT_MAPPED' ? 'Not in a funnel rule' : eventStatusLabel(item.status)}
                      </ChipTone>
                    </td>
                    <td className="ui-td text-right tabular-nums">{item.attempts}</td>
                    <td className="ui-td whitespace-nowrap">{format(item.sentAt ?? item.eventTime)}</td>
                    <td className="ui-td max-w-xs text-xs break-words text-red-800">{item.lastError ?? item.skipReason ?? ''}</td>
                  </tr>
                ))}
                {data.items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="ui-td py-8 text-center text-ink-soft">
                      No events match these filters.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm" aria-label="Event log pages">
            <span className="text-ink-soft tabular-nums">
              {data.total} {data.total === 1 ? 'event' : 'events'} · Page {data.page} of {totalPages}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor={`${uid}-size`} className="text-ink-soft">
                Per page
              </label>
              <select
                id={`${uid}-size`}
                className="ui-input h-8 w-auto py-0"
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  resetPage();
                }}
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <button type="button" className="ui-btn ui-btn-secondary h-8" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1}>
                Previous
              </button>
              <button
                type="button"
                className="ui-btn ui-btn-secondary h-8"
                onClick={() => setPage((value) => value + 1)}
                disabled={page >= totalPages || eventsQuery.isFetching}
              >
                Next
              </button>
            </div>
          </nav>
        </div>
      ) : null}

      {retrying ? (
        <ConfirmDialog
          title="Retry failed events?"
          confirmLabel="Retry failed"
          busy={retry.pending}
          error={retry.error}
          testId="capi-retry-dialog"
          onCancel={() => setRetrying(false)}
          onConfirm={doRetry}
        >
          <p>
            {connectionId ? 'Failed events of this connection' : 'Failed events of every connection'} from the last 7 days are queued again.
            Each one is sent once more. Nothing is sent twice from a successful event.
          </p>
          <p className="text-xs">Events older than 7 days are not retried.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
};

export default EventLogPanel;
