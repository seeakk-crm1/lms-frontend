import React, { useId, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Circle, PlugZap, Send } from 'lucide-react';
import {
  META_CAPI_V2_KEYS,
  disableCapiConnection,
  enableCapiConnection,
  listCapiRules,
  testCapiConnection,
  testSendCapi,
  type CapiConnectionTestResult,
  type CapiConnectionView,
  type CapiOverview,
  type CapiTestSendResult,
} from '../../../services/metaCapi.api';
import toast from 'react-hot-toast';
import { validateTestEventCode } from '../../../utils/metaCapi.ts';
import { canGoLive, goLiveChecklist, goLiveWarnings, netEventNames } from '../../../utils/metaCapiV2.ts';
import { ChipTone, ConfirmDialog, FieldError, Notice, Spinner, Switch, useCapiAction, useCapiTime } from './shared';
import { connectionStateLabel, connectionStateTone, coverageLabel } from './ConnectionsEditor';

/**
 * Test and go live (wizard step 3). "Go live" stays disabled until every checklist item of that connection passes.
 * The test code is required for a test send; for "Test connection" it is optional. Results are shown in the section;
 * the token is never shown or logged.
 */

export const testKindMessage = (kind: string): string => {
  switch (kind) {
    case 'auth':
      return 'Meta refused the token, or the token has no access to this dataset.';
    case 'not_found':
      return 'Meta did not find this dataset with this token. Check the dataset ID.';
    case 'invalid':
      return 'Meta rejected the request. Check the dataset ID and the event name.';
    case 'rate_limit':
      return 'Meta is limiting requests right now. Try again in a few minutes.';
    case 'transient':
      return 'Meta could not be reached. Try again in a few minutes.';
    default:
      return 'Meta did not accept the test.';
  }
};

const TestConnectionResultView: React.FC<{ result: CapiConnectionTestResult }> = ({ result }) => {
  if (result.ok) {
    return (
      <Notice
        tone="success"
        title={
          result.verifiedBy === 'test_event'
            ? 'Test event sent. Meta accepted it.'
            : result.datasetName
              ? `Connected to the dataset "${result.datasetName}".`
              : 'Connected to the dataset.'
        }
        testId="capi-test-connection-result"
      >
        {result.verifiedBy === 'test_event' ? <p>Look for it under Test events in Events Manager. It does not count as a real event.</p> : null}
        {result.traceId ? <p className="text-xs">Trace ID: {result.traceId}</p> : null}
      </Notice>
    );
  }
  if (result.kind === 'unverified') {
    return (
      <Notice tone="info" title="Can't verify read access. This is normal for Events Manager tokens." testId="capi-test-connection-result">
        <p>Add a test event code to confirm that sending works.</p>
      </Notice>
    );
  }
  return (
    <Notice tone="error" title={testKindMessage(result.kind)} testId="capi-test-connection-result">
      {result.error ? <p>Meta said: {result.error}</p> : null}
    </Notice>
  );
};

const TestSendResultView: React.FC<{ result: CapiTestSendResult }> = ({ result }) => {
  if (result.ok) {
    return (
      <Notice
        tone="success"
        title={`Meta received the test event${result.eventsReceived != null ? ` (${result.eventsReceived} ${result.eventsReceived === 1 ? 'event' : 'events'})` : ''}.`}
        testId="capi-test-send-result"
      >
        <p>
          Event <span className="font-mono">{result.eventName}</span>. Look for it under Test events in Events Manager.
        </p>
        {result.traceId ? <p className="text-xs">Trace ID: {result.traceId}</p> : null}
      </Notice>
    );
  }
  return (
    <Notice tone="error" title={testKindMessage(result.kind)} testId="capi-test-send-result">
      {result.error ? <p>Meta said: {result.error}</p> : null}
      {result.traceId ? <p className="text-xs">Trace ID: {result.traceId}</p> : null}
    </Notice>
  );
};

const GoLivePanel: React.FC<{
  connections: CapiConnectionView[];
  connection: CapiConnectionView | null;
  overview: CapiOverview | undefined;
  overviewError: unknown;
  testSendOk: Record<string, boolean>;
  onSelect: (id: string) => void;
  onTestSendOk: (connectionId: string) => void;
  onChanged: () => void;
  headingId: string;
}> = ({ connections, connection, overview, overviewError, testSendOk, onSelect, onTestSendOk, onChanged, headingId }) => {
  const { format } = useCapiTime();
  const uid = useId();
  const rulesQuery = useQuery({
    queryKey: META_CAPI_V2_KEYS.rules(connection?.id ?? ''),
    queryFn: () => listCapiRules(connection!.id),
    enabled: Boolean(connection),
  });
  const rules = rulesQuery.data ?? [];
  const names = useMemo(() => netEventNames(rules), [rules]);

  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [eventName, setEventName] = useState('initial_lead');
  const [connectionResult, setConnectionResult] = useState<{ connectionId: string; result: CapiConnectionTestResult } | null>(null);
  const [sendResult, setSendResult] = useState<{ connectionId: string; result: CapiTestSendResult } | null>(null);
  const [confirm, setConfirm] = useState<'live' | 'off' | null>(null);
  const testing = useCapiAction();
  const sending = useCapiAction();
  const switching = useCapiAction();

  if (!connection) {
    return <p className="text-sm text-ink-soft">Add a connection first. Then test it and go live here.</p>;
  }

  const sessionSendOk = Boolean(testSendOk[connection.id]);
  const checklist = goLiveChecklist(connection, {
    testSendOk: sessionSendOk,
    tokenKeyConfigured: overview?.tokenKeyConfigured ?? false,
  });
  const ready = canGoLive(checklist);
  const isOn = connection.enabled;
  const eventSelected = names.includes(eventName) ? eventName : 'initial_lead';

  const runTestConnection = async () => {
    const trimmed = code.trim();
    const error = validateTestEventCode(trimmed);
    setCodeError(error);
    if (error) return;
    const result = await testing.run(() => testCapiConnection(connection.id, trimmed || undefined));
    if (result) setConnectionResult({ connectionId: connection.id, result });
  };

  const runTestSend = async () => {
    const trimmed = code.trim();
    const error = trimmed ? validateTestEventCode(trimmed) : 'Enter the test event code from Events Manager.';
    setCodeError(error);
    if (error) return;
    const result = await sending.run(() => testSendCapi({ connectionId: connection.id, eventName: eventSelected, testEventCode: trimmed }));
    if (result) {
      setSendResult({ connectionId: connection.id, result });
      if (result.ok) onTestSendOk(connection.id);
    }
  };

  const switchSending = async (next: 'live' | 'off') => {
    const done = await switching.run(() => (next === 'live' ? enableCapiConnection(connection.id) : disableCapiConnection(connection.id)));
    if (!done) return;
    setConfirm(null);
    toast.success(next === 'live' ? 'Sending is on for this connection.' : 'Sending is off for this connection.');
    onChanged();
  };

  const shownConnectionResult = connectionResult?.connectionId === connection.id ? connectionResult.result : null;
  const shownSendResult = sendResult?.connectionId === connection.id ? sendResult.result : null;

  return (
    <section aria-labelledby={headingId} className="space-y-5" data-testid="capi-go-live">
      {connections.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`${uid}-connection`} className="ui-label">
            Connection
          </label>
          <select id={`${uid}-connection`} className="ui-input h-9 w-auto min-w-48" value={connection.id} onChange={(event) => onSelect(event.target.value)}>
            {connections.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {overviewError ? <Notice tone="warning" title="Some status checks could not load. Go live stays off until they do." /> : null}

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="ui-surface ui-solid min-w-0 space-y-3 p-4" data-testid="capi-checklist">
          <h4 className="text-sm font-semibold text-ink">Before you go live</h4>
          <ul className="space-y-2 text-sm">
            {checklist.map((item) => (
              <li key={item.key} className="flex items-start gap-2" data-testid={`capi-check-${item.key}`}>
                {item.ok ? (
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden="true" />
                ) : item.required ? (
                  <Circle size={16} className="mt-0.5 shrink-0 text-ink-faint" aria-hidden="true" />
                ) : (
                  <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
                )}
                <span className={item.ok ? 'text-ink' : 'text-ink-soft'}>
                  {item.label}
                  <span className="sr-only">
                    {item.ok ? ' (done)' : item.required ? ' (not done yet, required)' : ' (not done yet, warning only)'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {goLiveWarnings(checklist).length > 0 ? (
            <Notice tone="warning" title="No test event has been sent successfully in this session." testId="capi-test-warning">
              <p>Send a test event below before you go live. You can still go live anyway, and you will be asked to confirm.</p>
            </Notice>
          ) : null}
        </div>

        <div className="ui-surface ui-solid min-w-0 space-y-4 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">Send to Meta</p>
              <p className="text-xs text-ink-soft" id={`${uid}-live-hint`}>
                {isOn
                  ? `${connectionStateLabel(connection)}. ${connection.lastSuccessAt ? `Last success ${format(connection.lastSuccessAt)}.` : 'No event sent yet.'}`
                  : ready
                    ? 'Off. Switch on to start sending the funnel events of this connection.'
                    : 'Off. Finish the checklist to switch on.'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <ChipTone tone={connectionStateTone(connection)}>{connectionStateLabel(connection)}</ChipTone>
              <Switch
                label={`Send to Meta for ${connection.name}`}
                checked={isOn}
                disabled={switching.pending || (!isOn && !ready) || !overview}
                describedBy={`${uid}-live-hint`}
                onClick={() => {
                  switching.clearError();
                  setConfirm(isOn ? 'off' : 'live');
                }}
              />
            </div>
          </div>
          {!isOn && !ready ? <p className="text-xs text-ink-faint">The switch unlocks when every required item on the checklist is done.</p> : null}
          <p className="text-xs text-ink-faint">
            {coverageLabel(connection)} · {connection.ruleCount} funnel{' '}
            {connection.ruleCount === 1 ? 'event' : 'events'}
          </p>
          {switching.error && !confirm ? <Notice tone="error" title={switching.error} /> : null}
        </div>
      </div>

      <div className="ui-surface ui-solid min-w-0 space-y-4 p-4">
        <div>
          <label htmlFor={`${uid}-code`} className="ui-label mb-1 block">
            Test event code <span className="font-normal text-ink-faint">(required for a test send; optional for Test connection)</span>
          </label>
          <input
            id={`${uid}-code`}
            className="ui-input max-w-xs font-mono"
            autoComplete="off"
            spellCheck={false}
            placeholder="For example TEST12345"
            value={code}
            aria-invalid={Boolean(codeError)}
            aria-describedby={`${uid}-code-hint ${codeError ? `${uid}-code-error` : ''}`.trim()}
            onChange={(event) => setCode(event.target.value)}
          />
          <p id={`${uid}-code-hint`} className="mt-1 text-xs text-ink-faint">
            Copy it from Test events in Meta Events Manager. The test event never counts as a real lead event.
          </p>
          <FieldError id={`${uid}-code-error`} text={codeError} />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-3">
            <p className="text-sm font-medium text-ink">Test the connection</p>
            <button type="button" className="ui-btn ui-btn-secondary" onClick={runTestConnection} disabled={testing.pending}>
              {testing.pending ? <Spinner /> : <PlugZap size={14} aria-hidden="true" />}
              Test connection
            </button>
            <div role="status" aria-live="polite" className="space-y-2">
              {testing.error ? <Notice tone="error" title={testing.error} testId="capi-test-error" /> : null}
              {shownConnectionResult ? <TestConnectionResultView result={shownConnectionResult} /> : null}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor={`${uid}-event`} className="text-sm font-medium text-ink">
                Event to send
              </label>
              <select
                id={`${uid}-event`}
                className="ui-input mt-1 font-mono"
                value={eventSelected}
                onChange={(event) => setEventName(event.target.value)}
                disabled={rulesQuery.isPending}
              >
                {names.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="ui-btn ui-btn-secondary"
              onClick={runTestSend}
              disabled={sending.pending || rulesQuery.isPending}
            >
              {sending.pending ? <Spinner /> : <Send size={14} aria-hidden="true" />}
              Send a test event
            </button>
            <div role="status" aria-live="polite" className="space-y-2">
              {sending.error ? <Notice tone="error" title={sending.error} testId="capi-test-send-error" /> : null}
              {shownSendResult ? <TestSendResultView result={shownSendResult} /> : null}
            </div>
          </div>
        </div>
      </div>

      {confirm === 'live' ? (
        <ConfirmDialog
          title={sessionSendOk ? `Go live with "${connection.name}"?` : `Go live with "${connection.name}" without a test event?`}
          confirmLabel={sessionSendOk ? 'Go live' : 'Go live anyway'}
          busy={switching.pending}
          error={switching.error}
          testId="capi-go-live-dialog"
          onCancel={() => setConfirm(null)}
          onConfirm={() => switchSending('live')}
        >
          <p>
            SEEAKK will send <strong className="font-semibold text-ink">{names.length}</strong> event {names.length === 1 ? 'name' : 'names'} for
            this connection: <span className="font-mono text-ink">{names.join(', ')}</span>.
          </p>
          <p>From now on, SEEAKK tells Meta when a Meta lead arrives and when it moves to a stage in a funnel event. Stage changes made before now are not sent.</p>
          {sessionSendOk ? null : (
            <p className="flex items-center gap-2 text-amber-800" data-testid="capi-go-live-warning">
              <AlertTriangle size={14} aria-hidden="true" /> No test event was sent successfully in this session. Meta may show no events from this connection until a
              real lead arrives.
            </p>
          )}
        </ConfirmDialog>
      ) : null}

      {confirm === 'off' ? (
        <ConfirmDialog
          title={`Switch off sending for "${connection.name}"?`}
          confirmLabel="Switch off"
          danger
          busy={switching.pending}
          error={switching.error}
          onCancel={() => setConfirm(null)}
          onConfirm={() => switchSending('off')}
        >
          <p>SEEAKK stops recording new events for this connection. Your dataset, token and funnel events stay saved.</p>
          <p className="flex items-center gap-2 text-amber-800">
            <AlertTriangle size={14} aria-hidden="true" /> Stage changes made while sending is off are never sent later.
          </p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
};

export default GoLivePanel;
