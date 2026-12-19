import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronDown,
  Clock,
  Info,
  KeyRound,
  PlayCircle,
  PlugZap,
  RefreshCw,
  Send,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import DialogFrame from '../common/DialogFrame';
import KpiTile from '../common/KpiTile';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';
import useAuthStore from '../../store/useAuthStore';
import { useWorkspaceStore } from '../../store/useWorkspaceStore';
import { isSuperAdmin } from '../../utils/permissions';
import { hasAnyPermission } from '../../utils/permission.util';
import {
  META_CAPI_SETTINGS_KEY,
  META_CAPI_STATUS_KEY,
  disableMetaCapi,
  enableMetaCapi,
  getMetaCapiSettings,
  getMetaCapiStatus,
  resumeMetaCapi,
  testMetaCapiConnection,
  updateMetaCapiSettings,
  type MetaCapiSettingsView,
  type MetaCapiTestResult,
} from '../../services/metaCapi.api';
import {
  KEY_MISSING_MESSAGE,
  buildStageEventMap,
  defaultEventName,
  describeMetaCapiError,
  describeTestResult,
  formatInTimeZone,
  isFuture,
  mappingRowsFrom,
  metaCapiState,
  validateDatasetId,
  validateEventName,
  validateTestEventCode,
  validateToken,
  type MappingRow,
  type MetaCapiState,
} from '../../utils/metaCapi';

/**
 * PO-71 phase E: "Lead Quality (Conversions API)" inside the Meta Ads settings page. Shown to the users who may open
 * that page (LEAD_SOURCES_VIEW or SYSTEM_CONFIG, or superadmin), matching the backend routes. The access token is write-only:
 * it is never shown, prefilled, stored or logged, and the field is emptied as soon as the request is sent.
 */

const useTimeFormat = () => {
  const timeZone = useWorkspaceStore((state) => state.timeZone) || 'UTC';
  const language = useWorkspaceStore((state) => state.language) || 'en-IN';
  return useMemo(
    () => ({ timeZone, format: (value: string | null | undefined) => formatInTimeZone(value, timeZone, language) }),
    [timeZone, language],
  );
};

// ------------------------------------------------------------------------------------------------
// Small pieces
// ------------------------------------------------------------------------------------------------

const STATE_CHIP: Record<MetaCapiState, { label: string; className: string; dot: string }> = {
  active: { label: 'Active', className: 'bg-accent-soft text-emerald-800', dot: 'bg-brand' },
  paused: { label: 'Paused', className: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
  off: { label: 'Off', className: 'bg-gray-100 text-gray-700', dot: 'bg-gray-400' },
};

const StateChip: React.FC<{ state: MetaCapiState }> = ({ state }) => {
  const chip = STATE_CHIP[state];
  return (
    <span className={`ui-chip border-transparent ${chip.className}`} data-testid="capi-state">
      <span className={`h-2 w-2 rounded-full ${chip.dot}`} aria-hidden="true" />
      {chip.label}
    </span>
  );
};

const Switch: React.FC<{
  checked: boolean;
  disabled?: boolean;
  onClick: () => void;
  label?: string;
  labelledBy?: string;
  describedBy?: string;
}> = ({ checked, disabled, onClick, label, labelledBy, describedBy }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    disabled={disabled}
    onClick={onClick}
    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-brand' : 'bg-gray-400'}`}
  >
    <span
      aria-hidden="true"
      className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`}
    />
  </button>
);

type Tone = 'info' | 'warning' | 'error' | 'success';

const NOTICE_TONE: Record<Tone, string> = {
  info: 'border-emerald-200 bg-accent-faint text-emerald-900',
  success: 'border-emerald-200 bg-accent-faint text-emerald-900',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  error: 'border-red-200 bg-red-50 text-red-800',
};

const NoticeIcon: React.FC<{ tone: Tone }> = ({ tone }) => {
  const props = { size: 16, className: 'mt-0.5 shrink-0', 'aria-hidden': true } as const;
  if (tone === 'success') return <CheckCircle2 {...props} />;
  if (tone === 'error') return <XCircle {...props} />;
  if (tone === 'warning') return <AlertTriangle {...props} />;
  return <Info {...props} />;
};

const Notice: React.FC<{ tone: Tone; title: string; children?: React.ReactNode; action?: React.ReactNode; testId?: string }> = ({
  tone,
  title,
  children,
  action,
  testId,
}) => (
  <div
    className={`flex flex-col gap-3 rounded-control border px-4 py-3 text-sm sm:flex-row sm:items-start ${NOTICE_TONE[tone]}`}
    data-testid={testId}
  >
    <div className="flex min-w-0 flex-1 gap-2">
      <NoticeIcon tone={tone} />
      <div className="min-w-0 space-y-1">
        <p className="font-medium">{title}</p>
        {children ? <div className="space-y-1 break-words">{children}</div> : null}
      </div>
    </div>
    {action ? <div className="shrink-0">{action}</div> : null}
  </div>
);

const ConfirmDialog: React.FC<{
  title: string;
  confirmLabel: string;
  danger?: boolean;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  children: React.ReactNode;
}> = ({ title, confirmLabel, danger, busy, error, onConfirm, onCancel, children }) => {
  const titleId = useId();
  return (
    <DialogFrame labelledBy={titleId} zIndex={OVERLAY_Z_INDEX.PAGE_MODAL} onDismiss={busy ? undefined : onCancel} className="max-w-md">
      <div className="space-y-3 p-6">
        <h3 id={titleId} className="ui-section-title">
          {title}
        </h3>
        <div className="space-y-2 text-sm text-ink-soft">{children}</div>
        {error ? (
          <p role="alert" className="rounded-control border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-line px-6 py-4 sm:flex-row sm:justify-end">
        <button type="button" className="ui-btn ui-btn-secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" className={`ui-btn ${danger ? 'ui-btn-danger' : 'ui-btn-primary'}`} onClick={onConfirm} disabled={busy}>
          {busy ? <RefreshCw size={14} className="animate-spin" aria-hidden="true" /> : null}
          {confirmLabel}
        </button>
      </div>
    </DialogFrame>
  );
};

const Card: React.FC<{ title: string; icon: React.ReactNode; id?: string; aside?: React.ReactNode; children: React.ReactNode; testId?: string }> = ({
  title,
  icon,
  id,
  aside,
  children,
  testId,
}) => (
  <section className="ui-surface ui-solid min-w-0 space-y-4 p-4 sm:p-5" aria-labelledby={id} data-testid={testId}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="ui-icon-tile-soft" aria-hidden="true">
          {icon}
        </span>
        <h3 id={id} className="ui-section-title">
          {title}
        </h3>
      </div>
      {aside}
    </div>
    {children}
  </section>
);

const FieldError: React.FC<{ id: string; text: string | null }> = ({ id, text }) =>
  text ? (
    <p id={id} className="mt-1 text-xs font-medium text-red-700">
      {text}
    </p>
  ) : null;

// ------------------------------------------------------------------------------------------------
// Setup guide
// ------------------------------------------------------------------------------------------------

const SetupGuide: React.FC<{ defaultOpen: boolean }> = ({ defaultOpen }) => {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section className="ui-surface ui-solid min-w-0 p-4 sm:p-5" data-testid="capi-guide">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-control text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="ui-icon-tile-soft" aria-hidden="true">
            <Info size={18} />
          </span>
          <span className="ui-section-title">How it works and how to set it up</span>
        </span>
        <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-ink-soft transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id={bodyId} hidden={!open} className="mt-4 space-y-4 text-sm leading-6 text-ink-soft">
        <p>
          SEEAKK tells Meta which leads progressed in your pipeline, for example to a site visit, Closed Won or LOB, so Meta can find more
          people like them. This <strong className="font-semibold text-ink">may</strong> improve the quality of the leads your ads bring.
          It is not guaranteed: results depend on your ads and on how many leads you have.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            It works only for leads from <strong className="font-semibold text-ink">Facebook and Instagram Instant Forms</strong> that SEEAKK
            imported. Leads from your website, calls or other sources are not sent.
          </li>
          <li>SEEAKK sends the Meta lead ID, the event name and the time. No names, phone numbers or emails.</li>
          <li>Only changes made after you switch it on are sent. Earlier stage changes are not sent.</li>
        </ul>
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            <span className="font-medium text-ink">Create a CRM dataset.</span> In Meta Events Manager, choose to connect a new data
            source, pick <em>CRM</em>, and follow the steps. Use the business account that owns your ad account and Pages.
          </li>
          <li>
            <span className="font-medium text-ink">Find the dataset ID.</span> Open the dataset in Events Manager. The ID is a long number
            shown under its name and in its settings.
          </li>
          <li>
            <span className="font-medium text-ink">Create a system user token.</span> In Meta Business Settings, open Users, then System
            users. Add a system user (or pick one), assign it the dataset with full control, then choose Generate new token. Copy the token
            straight away: Meta shows it only once.
          </li>
          <li>
            <span className="font-medium text-ink">Connect SEEAKK.</span> Paste the dataset ID and the token below, save, test the
            connection, check the stage names, then switch on <em>Send to Meta</em>.
          </li>
        </ol>
        <p>
          <span className="font-medium text-ink">Testing:</span> for the surest check, open <em>Test events</em> on the dataset in
          Events Manager, copy the test code, and paste it into <em>Meta test event code</em> below. SEEAKK then sends one test event.
          A token made in the dataset&apos;s own Conversions API settings may send events without being allowed to read the dataset, so
          a test without a code can only say that read access could not be verified. That is normal.
        </p>
        <p className="text-xs text-ink-faint">Meta changes its screens from time to time, so the names there may differ slightly.</p>
      </div>
    </section>
  );
};

// ------------------------------------------------------------------------------------------------
// Connection
// ------------------------------------------------------------------------------------------------

const ConnectionCard: React.FC<{
  settings: MetaCapiSettingsView;
  onSaved: (view: MetaCapiSettingsView) => void;
  onTested?: (result: MetaCapiTestResult) => void;
}> = ({ settings, onSaved, onTested }) => {
  const { format } = useTimeFormat();
  const ids = { dataset: useId(), datasetError: useId(), token: useId(), tokenError: useId(), code: useId(), codeError: useId() };
  const savedDatasetId = settings.datasetId ?? '';
  const [datasetDraft, setDatasetDraft] = useState(savedDatasetId);
  const [replacingToken, setReplacingToken] = useState(!settings.tokenSet);
  const [tokenDraft, setTokenDraft] = useState('');
  const [errors, setErrors] = useState<{ dataset: string | null; token: string | null }>({ dataset: null, token: null });
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [testCode, setTestCode] = useState('');
  const [testCodeError, setTestCodeError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<MetaCapiTestResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const tokenInput = useRef<HTMLInputElement>(null);

  useEffect(() => setDatasetDraft(savedDatasetId), [savedDatasetId]);
  useEffect(() => {
    if (!settings.tokenSet) setReplacingToken(true);
  }, [settings.tokenSet]);

  const datasetChanged = datasetDraft.trim() !== savedDatasetId;
  const tokenEntered = replacingToken && tokenDraft.trim().length > 0;

  // The token is read from the field when the request starts, so it is never kept as mutation input.
  const save = useMutation({
    gcTime: 0,
    mutationFn: () => {
      const payload: { datasetId?: string; token?: string } = {};
      if (datasetChanged) payload.datasetId = datasetDraft.trim();
      if (tokenEntered) payload.token = tokenDraft.trim();
      setTokenDraft('');
      return updateMetaCapiSettings(payload);
    },
    onSuccess: (view) => {
      setSaveError(null);
      setReplacingToken(!view.tokenSet);
      onSaved(view);
      toast.success('Lead quality settings saved.');
    },
    onError: (error) => setSaveError(describeMetaCapiError(error)),
  });

  const remove = useMutation({
    gcTime: 0,
    mutationFn: () => updateMetaCapiSettings({ clearToken: true }),
    onSuccess: (view) => {
      setConfirmRemove(false);
      setRemoveError(null);
      setReplacingToken(true);
      onSaved(view);
      toast.success('Token removed.');
    },
    onError: (error) => setRemoveError(describeMetaCapiError(error)),
  });

  const test = useMutation({
    gcTime: 0,
    mutationFn: () => testMetaCapiConnection(testCode.trim() || undefined),
    onMutate: () => {
      setTestResult(null);
      setTestError(null);
    },
    onSuccess: (result) => {
      setTestResult(result);
      onTested?.(result);
    },
    onError: (error) => setTestError(describeMetaCapiError(error)),
  });

  const handleSave = () => {
    const next = {
      // The dataset ID is needed for everything else, so it cannot be left empty.
      dataset: datasetChanged || !savedDatasetId ? validateDatasetId(datasetDraft) : null,
      token: tokenEntered ? validateToken(tokenDraft) : !settings.tokenSet && !datasetChanged ? validateToken('') : null,
    };
    setErrors(next);
    setSaveError(null);
    if (next.dataset || next.token || (!datasetChanged && !tokenEntered)) return;
    save.mutate();
  };

  const handleTest = () => {
    const codeError = validateTestEventCode(testCode);
    setTestCodeError(codeError);
    if (codeError) return;
    test.mutate();
  };

  const canTest = Boolean(settings.datasetId) && settings.tokenSet && !datasetChanged;
  const messages = testResult ? describeTestResult(testResult) : [];

  return (
    <Card title="Connection" icon={<KeyRound size={18} />} id="capi-connection-title" testId="capi-connection">
      <div className="space-y-4">
        <div>
          <label htmlFor={ids.dataset} className="ui-label mb-1 block">
            Dataset ID
          </label>
          <input
            id={ids.dataset}
            className="ui-input"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            placeholder="For example 123456789012345"
            value={datasetDraft}
            aria-invalid={Boolean(errors.dataset)}
            aria-describedby={errors.dataset ? ids.datasetError : undefined}
            onChange={(event) => setDatasetDraft(event.target.value)}
          />
          <FieldError id={ids.datasetError} text={errors.dataset} />
        </div>

        <div>
          <span id={`${ids.token}-label`} className="ui-label mb-1 block">
            Access token
          </span>
          {settings.tokenSet && !replacingToken ? (
            <div className="flex flex-wrap items-center gap-2" data-testid="capi-token-saved">
              <span className="inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-emerald-800">
                <span>
                  Saved ✓{settings.tokenUpdatedAt ? <> · updated {format(settings.tokenUpdatedAt)}</> : null}
                </span>
              </span>
              <span className="flex gap-2">
                <button
                  type="button"
                  className="ui-btn ui-btn-secondary"
                  onClick={() => {
                    setReplacingToken(true);
                    setTimeout(() => tokenInput.current?.focus(), 0);
                  }}
                >
                  Replace
                </button>
                <button
                  type="button"
                  className="ui-btn ui-btn-secondary text-red-700 hover:bg-red-50 hover:text-red-800"
                  onClick={() => {
                    setRemoveError(null);
                    setConfirmRemove(true);
                  }}
                >
                  Remove
                </button>
              </span>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  ref={tokenInput}
                  id={ids.token}
                  type="password"
                  className="ui-input"
                  autoComplete="off"
                  spellCheck={false}
                  data-1p-ignore="true"
                  data-lpignore="true"
                  aria-labelledby={`${ids.token}-label`}
                  aria-invalid={Boolean(errors.token)}
                  aria-describedby={`${ids.token}-hint${errors.token ? ` ${ids.tokenError}` : ''}`}
                  placeholder={settings.tokenSet ? 'Paste the new token' : 'Paste the system user token'}
                  value={tokenDraft}
                  onChange={(event) => setTokenDraft(event.target.value)}
                />
                {settings.tokenSet ? (
                  <button
                    type="button"
                    className="ui-btn ui-btn-secondary"
                    onClick={() => {
                      setTokenDraft('');
                      setErrors((value) => ({ ...value, token: null }));
                      setReplacingToken(false);
                    }}
                  >
                    Keep saved token
                  </button>
                ) : null}
              </div>
              <p id={`${ids.token}-hint`} className="mt-1 text-xs text-ink-faint">
                Stored encrypted. SEEAKK never shows it again, so keep your own copy in a safe place.
              </p>
              <FieldError id={ids.tokenError} text={errors.token} />
            </>
          )}
        </div>

        {saveError ? (
          <p role="alert" className="rounded-control border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" data-testid="capi-save-error">
            {saveError}
          </p>
        ) : null}

        <div className="flex justify-end">
          <button
            type="button"
            className="ui-btn ui-btn-primary"
            onClick={handleSave}
            disabled={save.isPending || (!datasetChanged && !tokenEntered)}
          >
            {save.isPending ? <RefreshCw size={14} className="animate-spin" aria-hidden="true" /> : null}
            Save connection
          </button>
        </div>
      </div>

      <div className="space-y-3 border-t border-line pt-4">
        <div>
          <label htmlFor={ids.code} className="ui-label mb-1 block">
            Meta test event code <span className="font-normal text-ink-faint">(optional)</span>
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              id={ids.code}
              className="ui-input"
              autoComplete="off"
              spellCheck={false}
              placeholder="For example TEST12345"
              value={testCode}
              aria-invalid={Boolean(testCodeError)}
              aria-describedby={`${ids.code}-hint${testCodeError ? ` ${ids.codeError}` : ''}`}
              onChange={(event) => setTestCode(event.target.value)}
            />
            <button type="button" className="ui-btn ui-btn-secondary" onClick={handleTest} disabled={!canTest || test.isPending}>
              {test.isPending ? <RefreshCw size={14} className="animate-spin" aria-hidden="true" /> : <PlugZap size={14} aria-hidden="true" />}
              Test connection
            </button>
          </div>
          <p id={`${ids.code}-hint`} className="mt-1 text-xs text-ink-faint">
            {canTest
              ? 'With a code from the Test events tab in Events Manager, it sends one test "Lead" event, which is the surest check. Without a code, it only checks that the token can read the dataset.'
              : datasetChanged
                ? 'Save the dataset ID first.'
                : 'Save the dataset ID and the token first.'}
          </p>
          <FieldError id={ids.codeError} text={testCodeError} />
        </div>
        <div role="status" aria-live="polite" className="space-y-2" data-testid="capi-test-result">
          {testError ? <Notice tone="error" title={testError} /> : null}
          {messages.map((message) => (
            <Notice key={message.title} tone={message.tone} title={message.title}>
              {message.detail ? <p>{message.detail}</p> : null}
            </Notice>
          ))}
        </div>
      </div>

      {confirmRemove ? (
        <ConfirmDialog
          title="Remove the saved token?"
          confirmLabel="Remove token"
          danger
          busy={remove.isPending}
          error={removeError}
          onConfirm={() => remove.mutate()}
          onCancel={() => setConfirmRemove(false)}
        >
          <p>SEEAKK will stop sending lead quality to Meta{settings.enabled ? ', and Send to Meta is switched off' : ''}.</p>
          <p>You can paste a new token at any time. The token in Meta itself is not changed.</p>
        </ConfirmDialog>
      ) : null}
    </Card>
  );
};

// ------------------------------------------------------------------------------------------------
// Stage mapping
// ------------------------------------------------------------------------------------------------

const MappingCard: React.FC<{ settings: MetaCapiSettingsView; onSaved: (view: MetaCapiSettingsView) => void }> = ({ settings, onSaved }) => {
  const baseRows = useMemo(() => mappingRowsFrom(settings), [settings]);
  const [rows, setRows] = useState<Record<string, MappingRow>>(baseRows);
  const [rowErrors, setRowErrors] = useState<Record<string, string | null>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const idPrefix = useId();

  useEffect(() => {
    setRows(baseRows);
    setRowErrors({});
  }, [baseRows]);

  const lob = settings.defaultLobEventName;
  const dirty = settings.stages.some((stage) => {
    const row = rows[stage.id];
    const base = baseRows[stage.id];
    return Boolean(row && base) && (row.dontSend !== base.dontSend || (!row.dontSend && row.name.trim() !== base.name.trim()));
  });

  const save = useMutation({
    gcTime: 0,
    mutationFn: (stageEventMap: Record<string, string | false>) => updateMetaCapiSettings({ stageEventMap }),
    onSuccess: (view) => {
      setSaveError(null);
      onSaved(view);
      toast.success('Stage events saved.');
    },
    onError: (error) => setSaveError(describeMetaCapiError(error)),
  });

  const update = (id: string, change: Partial<MappingRow>) => {
    setRows((value) => ({ ...value, [id]: { ...value[id], ...change } }));
    setRowErrors((value) => ({ ...value, [id]: null }));
  };

  const handleSave = () => {
    const nextErrors: Record<string, string | null> = {};
    let firstInvalid: string | null = null;
    for (const stage of settings.stages) {
      const row = rows[stage.id];
      const error = row && !row.dontSend ? validateEventName(row.name) : null;
      nextErrors[stage.id] = error;
      if (error && !firstInvalid) firstInvalid = stage.id;
    }
    setRowErrors(nextErrors);
    setSaveError(null);
    if (firstInvalid) {
      document.getElementById(`${idPrefix}-${firstInvalid}`)?.focus();
      return;
    }
    save.mutate(buildStageEventMap(settings.stages, rows, lob));
  };

  return (
    <Card title="Stage events" icon={<Send size={18} />} id="capi-mapping-title" testId="capi-mapping">
      <p className="text-sm text-ink-soft">
        When a lead from an Instant Form moves into a stage, SEEAKK sends the event name next to it. The first event,{' '}
        <strong className="font-semibold text-ink">"Lead"</strong>, is always sent when the lead arrives. LOB stages send "{lob}" unless you
        change it.
      </p>

      {settings.stages.length === 0 ? (
        <p className="text-sm text-ink-faint">No lead stages yet. Add stages in Master Configuration first.</p>
      ) : (
        <div className="overflow-hidden rounded-control border border-line">
          <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_6.5rem] gap-3 border-b border-line bg-gray-50 px-4 py-2 text-xs font-medium text-ink-soft sm:grid">
            <span>Stage</span>
            <span>Event name sent to Meta</span>
            <span className="text-right">Don't send</span>
          </div>
          <ul className="divide-y divide-line">
            {settings.stages.map((stage) => {
              const row = rows[stage.id] ?? { name: defaultEventName(stage, lob), dontSend: false };
              const inputId = `${idPrefix}-${stage.id}`;
              const errorId = `${inputId}-error`;
              const error = rowErrors[stage.id] ?? null;
              return (
                <li
                  key={stage.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_6.5rem] sm:items-center"
                  data-testid="capi-stage-row"
                >
                  <div className="min-w-0">
                    <label htmlFor={inputId} className="block truncate text-sm font-medium text-ink" title={stage.name}>
                      {stage.name}
                    </label>
                    <span className="mt-0.5 flex flex-wrap gap-1">
                      {stage.isLOB ? <span className="ui-chip border-transparent bg-red-50 text-red-700">LOB</span> : null}
                      {stage.isClosed ? <span className="ui-chip border-transparent bg-accent-soft text-emerald-800">Closed won</span> : null}
                      {stage.status && stage.status !== 'ACTIVE' ? <span className="ui-chip">Inactive</span> : null}
                    </span>
                  </div>
                  <div className="col-span-2 row-start-2 min-w-0 sm:col-span-1 sm:row-start-auto">
                    <input
                      id={inputId}
                      className="ui-input"
                      maxLength={100}
                      autoComplete="off"
                      value={row.dontSend ? '' : row.name}
                      placeholder={row.dontSend ? 'Not sent' : defaultEventName(stage, lob)}
                      disabled={row.dontSend}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? errorId : undefined}
                      onChange={(event) => update(stage.id, { name: event.target.value })}
                    />
                    <FieldError id={errorId} text={error} />
                  </div>
                  <div className="col-start-2 row-start-1 flex items-center justify-end gap-2 sm:col-start-auto sm:row-start-auto">
                    <span className="text-xs text-ink-soft sm:hidden" aria-hidden="true">
                      Don't send
                    </span>
                    <Switch
                      checked={row.dontSend}
                      label={`Don't send ${stage.name}`}
                      onClick={() => update(stage.id, { dontSend: !row.dontSend, name: row.name.trim() ? row.name : defaultEventName(stage, lob) })}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {saveError ? (
        <p role="alert" className="rounded-control border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" data-testid="capi-mapping-error">
          {saveError}
        </p>
      ) : null}

      {settings.stages.length ? (
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="ui-btn ui-btn-secondary"
            disabled={!dirty || save.isPending}
            onClick={() => {
              setRows(baseRows);
              setRowErrors({});
              setSaveError(null);
            }}
          >
            Undo changes
          </button>
          <button type="button" className="ui-btn ui-btn-primary" disabled={!dirty || save.isPending} onClick={handleSave}>
            {save.isPending ? <RefreshCw size={14} className="animate-spin" aria-hidden="true" /> : null}
            Save stage events
          </button>
        </div>
      ) : null}
    </Card>
  );
};

// ------------------------------------------------------------------------------------------------
// Status
// ------------------------------------------------------------------------------------------------

const StatusCard: React.FC = () => {
  const { format, timeZone } = useTimeFormat();
  const status = useQuery({ queryKey: META_CAPI_STATUS_KEY, queryFn: getMetaCapiStatus });
  const counts = status.data?.counts ?? {};
  const runKey = status.data ? 'capi-status' : null;
  const tiles = [
    { label: 'Sent', value: counts.SENT ?? 0, icon: Send },
    { label: 'Waiting', value: (counts.PENDING ?? 0) + (counts.SENDING ?? 0), icon: Clock },
    { label: 'Failed', value: counts.FAILED ?? 0, icon: XCircle },
    { label: 'Too old to send', value: counts.SKIPPED_TOO_OLD ?? 0, icon: Archive },
  ];

  return (
    <Card
      title="Lead quality status"
      icon={<TrendingUp size={18} />}
      id="capi-status-title"
      testId="capi-status"
      aside={
        <button
          type="button"
          className="ui-icon-btn"
          aria-label="Refresh lead quality status"
          onClick={() => status.refetch()}
          disabled={status.isFetching}
        >
          <RefreshCw size={16} className={status.isFetching ? 'animate-spin' : ''} aria-hidden="true" />
        </button>
      }
    >
      {status.isError ? (
        <Notice tone="error" title={describeMetaCapiError(status.error)} />
      ) : (
        <>
          <dl className="ui-stats grid-cols-2 lg:grid-cols-4">
            {tiles.map((tile) => (
              <KpiTile
                key={tile.label}
                icon={<tile.icon size={20} />}
                label={tile.label}
                value={status.data ? tile.value.toLocaleString('en-IN') : '–'}
                runKey={runKey}
              />
            ))}
          </dl>
          <dl className="grid gap-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-4">
            <dt className="text-ink-soft">Last sent to Meta</dt>
            <dd className="font-medium text-ink" data-testid="capi-last-success">
              {status.data?.lastSuccessAt ? format(status.data.lastSuccessAt) : 'Nothing sent yet'}
            </dd>
            <dt className="text-ink-soft">Last error</dt>
            <dd className="break-words text-ink" data-testid="capi-last-error">
              {status.data?.lastError || 'None'}
            </dd>
          </dl>
          <p className="text-xs text-ink-faint">
            Times are in the workspace time zone ({timeZone}). Events older than 7 days are not sent, because Meta does not accept them.
          </p>
        </>
      )}
    </Card>
  );
};

// ------------------------------------------------------------------------------------------------
// Section
// ------------------------------------------------------------------------------------------------

type Confirm = 'enable' | 'start' | 'disable';

/**
 * Progressive disclosure (owner amendment 2026-12-18):
 * - Off: only the compact card (title, one line, switch).
 * - Switched on without a saved connection: setup guide, Connection and Stage events with "Almost there"; nothing is
 *   enabled yet. After a successful test SEEAKK asks "Start sending now?" and only then calls enable.
 * - Switched on with a saved connection: confirmation, then enable.
 * - On or Paused: status, connection and stage events (Paused adds the Resume notice).
 * - Switching off: confirmation, disable, back to the compact card. Saved settings are kept.
 */
const LeadQualityContent: React.FC = () => {
  const queryClient = useQueryClient();
  const { format } = useTimeFormat();
  const settingsQuery = useQuery({ queryKey: META_CAPI_SETTINGS_KEY, queryFn: getMetaCapiSettings });
  const [setup, setSetup] = useState(false);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const switchLabelId = useId();
  const switchHintId = useId();

  const applyView = (view: MetaCapiSettingsView) => {
    const before = queryClient.getQueryData<MetaCapiSettingsView>(META_CAPI_SETTINGS_KEY);
    queryClient.setQueryData(META_CAPI_SETTINGS_KEY, view);
    void queryClient.invalidateQueries({ queryKey: META_CAPI_STATUS_KEY });
    // Removing the token switches sending off on the server; keep the sections open so a new token can be pasted.
    if (before?.enabled && !view.enabled) setSetup(true);
  };

  const toggle = useMutation({
    gcTime: 0,
    mutationFn: (next: Confirm) => (next === 'disable' ? disableMetaCapi() : enableMetaCapi()),
    onSuccess: (view, next) => {
      applyView(view);
      setSetup(false);
      setConfirm(null);
      setToggleError(null);
      toast.success(next === 'disable' ? 'Send to Meta is off.' : 'Send to Meta is on.');
    },
    onError: (error) => setToggleError(describeMetaCapiError(error)),
  });

  const resume = useMutation({
    gcTime: 0,
    mutationFn: resumeMetaCapi,
    onSuccess: (view) => {
      applyView(view);
      setResumeError(null);
      toast.success('Sending resumed.');
    },
    onError: (error) => setResumeError(describeMetaCapiError(error)),
  });

  if (settingsQuery.isPending) {
    return (
      <div className="ui-surface flex items-center gap-2 p-5 text-sm text-ink-soft" role="status">
        <RefreshCw size={16} className="animate-spin" aria-hidden="true" /> Loading lead quality settings…
      </div>
    );
  }

  if (settingsQuery.isError) {
    return (
      <Notice
        tone="error"
        title={describeMetaCapiError(settingsQuery.error)}
        testId="capi-load-error"
        action={
          <button type="button" className="ui-btn ui-btn-secondary" onClick={() => settingsQuery.refetch()}>
            Try again
          </button>
        }
      />
    );
  }

  const settings = settingsQuery.data;
  const state = metaCapiState(settings);
  const ready = Boolean(settings.datasetId) && settings.tokenSet;
  const settingUp = setup && !settings.enabled;
  const expanded = settings.enabled || settingUp;
  const switchHint = settings.enabled
    ? `On since ${format(settings.enabledAt) || 'now'}.`
    : settingUp
      ? 'Not sending yet. Finish the setup below.'
      : ready
        ? 'Off. Your saved settings are kept.'
        : 'Off. Switch on to set it up.';
  const paused = settings.enabled && settings.sendStatus !== 'ACTIVE';

  const handleSwitch = () => {
    setToggleError(null);
    if (settings.enabled) setConfirm('disable');
    else if (settingUp) setSetup(false);
    else if (ready && settings.tokenKeyConfigured) setConfirm('enable');
    else setSetup(true);
  };

  const handleTested = (result: MetaCapiTestResult) => {
    if (result.ok && !settings.enabled && settings.tokenKeyConfigured) {
      setToggleError(null);
      setConfirm('start');
    }
  };

  return (
    <div className="space-y-4">
      <div className="ui-surface ui-solid flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between" data-testid="capi-header">
        <div className="flex min-w-0 items-start gap-3">
          <span className="ui-icon-tile-soft" aria-hidden="true">
            <TrendingUp size={18} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="capi-title" className="ui-section-title">
                Lead Quality (Conversions API)
              </h2>
              <StateChip state={state} />
            </div>
            <p className="mt-1 text-sm text-ink-soft">
              Tell Meta which Instant Form leads progressed, so your ads can look for more people like them.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 lg:shrink-0">
          <div className="min-w-0 text-right max-lg:text-left">
            <p id={switchLabelId} className="text-sm font-medium text-ink">
              Send to Meta
            </p>
            <p id={switchHintId} className="text-xs text-ink-faint">
              {switchHint}
            </p>
          </div>
          <Switch checked={settings.enabled || settingUp} labelledBy={switchLabelId} describedBy={switchHintId} onClick={handleSwitch} />
        </div>
      </div>

      {expanded ? (
        <div className="space-y-4" data-testid="capi-details">
          {settingUp ? (
            <Notice
              tone="info"
              title="Almost there — save and test your connection to start sending"
              testId="capi-almost"
              action={
                ready ? (
                  <button
                    type="button"
                    className="ui-btn ui-btn-primary"
                    disabled={!settings.tokenKeyConfigured}
                    onClick={() => {
                      setToggleError(null);
                      setConfirm('start');
                    }}
                  >
                    Start sending now
                  </button>
                ) : undefined
              }
            >
              <p>
                {ready
                  ? 'Your connection is saved. Test it below; SEEAKK then asks whether to start sending.'
                  : 'Follow the guide, paste the dataset ID and the token, and save. Nothing is sent until you start sending.'}
              </p>
            </Notice>
          ) : null}
          {!settings.tokenKeyConfigured ? (
            <Notice tone="warning" title={KEY_MISSING_MESSAGE} testId="capi-key-missing">
              <p>Until then the token cannot be saved and sending cannot be switched on. Your other Meta Ads settings work as usual.</p>
            </Notice>
          ) : null}
          {!settings.senderEnabled ? (
            <Notice tone="info" title="Sending is not active on the SEEAKK server yet." testId="capi-sender-off">
              <p>You can set everything up now. Nothing is sent to Meta until SEEAKK support turns it on.</p>
            </Notice>
          ) : null}
          {paused ? (
            <Notice
              tone="warning"
              title={`Paused${settings.pausedAt ? ` since ${format(settings.pausedAt)}` : ''}: Meta refused the token or the dataset.`}
              testId="capi-paused"
              action={
                <button type="button" className="ui-btn ui-btn-primary" onClick={() => resume.mutate()} disabled={resume.isPending}>
                  {resume.isPending ? <RefreshCw size={14} className="animate-spin" aria-hidden="true" /> : <PlayCircle size={14} aria-hidden="true" />}
                  Resume
                </button>
              }
            >
              <p>
                The token may have expired or been removed, or its system user may have lost access to the dataset. Replace the token if
                needed, then choose Resume. Events wait in the meantime and are sent after you resume, if they are not older than 7 days.
              </p>
              {settings.lastError ? <p className="text-xs">Meta said: {settings.lastError}</p> : null}
              {resumeError ? (
                <p role="alert" className="font-medium text-red-800">
                  {resumeError}
                </p>
              ) : null}
            </Notice>
          ) : null}
          {settings.enabled && !paused && isFuture(settings.rateLimitedUntil) ? (
            <Notice tone="info" title={`Meta asked SEEAKK to slow down. Sending continues after ${format(settings.rateLimitedUntil)}.`} />
          ) : null}

          {settings.enabled ? <StatusCard /> : null}

          <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
            <ConnectionCard settings={settings} onSaved={applyView} onTested={handleTested} />
            <SetupGuide key={settingUp ? "setup" : "on"} defaultOpen={settingUp} />
          </div>

          <MappingCard settings={settings} onSaved={applyView} />
        </div>
      ) : null}

      {confirm ? (
        <ConfirmDialog
          title={confirm === 'disable' ? 'Switch off Send to Meta?' : confirm === 'start' ? 'Start sending now?' : 'Switch on Send to Meta?'}
          confirmLabel={confirm === 'disable' ? 'Switch off' : confirm === 'start' ? 'Start sending' : 'Switch on'}
          danger={confirm === 'disable'}
          busy={toggle.isPending}
          error={toggleError}
          onConfirm={() => toggle.mutate(confirm)}
          onCancel={() => setConfirm(null)}
        >
          {confirm === 'disable' ? (
            <>
              <p>SEEAKK stops recording new events for Meta. Stage changes made while it is off are never sent, even if you switch it on again.</p>
              <p>Your dataset ID, token and stage events stay saved. Events already waiting are sent if you switch it on again within 7 days.</p>
            </>
          ) : (
            <>
              {confirm === 'start' ? <p>The connection works.</p> : null}
              <p>From now on, SEEAKK tells Meta when a lead from an Instant Form arrives and when it moves to another stage.</p>
              <p>Stage changes made before now are not sent.</p>
            </>
          )}
        </ConfirmDialog>
      ) : null}
    </div>
  );
};

/**
 * Same rule as the Meta Ads page and the backend routes (owner amendment 2026-12-18): LEAD_SOURCES_VIEW or
 * SYSTEM_CONFIG (the SUPERADMIN or * key, or the superadmin role, also pass). Anyone else sees nothing new.
 */
const MetaLeadQualitySection: React.FC = () => {
  const user = useAuthStore((state) => state.user);
  const permissions = Array.isArray(user?.permissions) ? (user?.permissions as string[]) : [];
  const canUse =
    isSuperAdmin(user) || hasAnyPermission(permissions, ['LEAD_SOURCES_VIEW', 'SYSTEM_CONFIG']) || permissions.includes('*');
  if (!canUse) return null;
  return (
    <section aria-labelledby="capi-title" data-testid="capi-section">
      <LeadQualityContent />
    </section>
  );
};

export default MetaLeadQualitySection;
