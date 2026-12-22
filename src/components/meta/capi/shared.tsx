import React, { useCallback, useId, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, RefreshCw, XCircle } from 'lucide-react';
import DialogFrame from '../../common/DialogFrame';
import { OVERLAY_Z_INDEX } from '../../../constants/overlayZIndex';
import { useWorkspaceStore } from '../../../store/useWorkspaceStore';
import { formatInTimeZone } from '../../../utils/metaCapi.ts';
import { describeCapiError } from '../../../utils/metaCapiV2.ts';

/** Shared pieces of the PO-71 v2 Lead Quality section. Errors are shown in the section, never as silent failures. */

export const useCapiTime = () => {
  const timeZone = useWorkspaceStore((state) => state.timeZone) || 'UTC';
  const language = useWorkspaceStore((state) => state.language) || 'en-IN';
  return useMemo(
    () => ({ timeZone, format: (value: string | null | undefined) => formatInTimeZone(value, timeZone, language) }),
    [timeZone, language],
  );
};

export type Tone = 'info' | 'warning' | 'error' | 'success';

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

/** A bordered message. Errors use role="alert" so screen readers announce them at once. */
export const Notice: React.FC<{
  tone: Tone;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  testId?: string;
}> = ({ tone, title, children, action, testId }) => (
  <div
    role={tone === 'error' ? 'alert' : undefined}
    className={`flex flex-col gap-3 rounded-control border px-4 py-3 text-sm sm:flex-row sm:items-start ${NOTICE_TONE[tone]}`}
    data-testid={testId}
  >
    <div className="flex min-w-0 flex-1 gap-2">
      <NoticeIcon tone={tone} />
      <div className="min-w-0 space-y-1">
        <p className="font-medium break-words">{title}</p>
        {children ? <div className="space-y-1 break-words">{children}</div> : null}
      </div>
    </div>
    {action ? <div className="shrink-0">{action}</div> : null}
  </div>
);

export const Spinner: React.FC<{ className?: string }> = ({ className = '' }) => (
  <RefreshCw size={14} className={`motion-safe:animate-spin ${className}`} aria-hidden="true" />
);

export const FieldError: React.FC<{ id: string; text: string | null | undefined }> = ({ id, text }) =>
  text ? (
    <p id={id} className="mt-1 text-xs font-medium text-red-700">
      {text}
    </p>
  ) : null;

export const Switch: React.FC<{
  checked: boolean;
  disabled?: boolean;
  onClick: () => void;
  label: string;
  describedBy?: string;
}> = ({ checked, disabled, onClick, label, describedBy }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    aria-describedby={describedBy}
    disabled={disabled}
    onClick={onClick}
    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${checked ? 'bg-brand' : 'bg-gray-400'}`}
  >
    <span
      aria-hidden="true"
      className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none ${checked ? 'translate-x-6' : 'translate-x-1'}`}
    />
  </button>
);

/** Keeps Tab and Shift+Tab inside the element. Attach to the content of a dialog (DialogFrame has no trap itself). */
export const trapTab = (event: React.KeyboardEvent<HTMLElement>) => {
  if (event.key !== 'Tab') return;
  const root = event.currentTarget;
  const items = Array.from(
    root.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]'),
  ).filter((element) => element.offsetParent !== null || element === document.activeElement);
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement as HTMLElement | null;
  if (event.shiftKey && (active === first || !root.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || !root.contains(active))) {
    event.preventDefault();
    first.focus();
  }
};

/**
 * A dialog for a confirmation or a short form. Escape and the backdrop close it unless `busy`; Tab stays inside.
 * `error` is shown inside the dialog, never only in a toast.
 */
export const CapiDialog: React.FC<{
  title: string;
  busy?: boolean;
  onClose: () => void;
  className?: string;
  children: React.ReactNode;
  footer: React.ReactNode;
  testId?: string;
}> = ({ title, busy = false, onClose, className = 'max-w-md', children, footer, testId }) => {
  const titleId = useId();
  return (
    <DialogFrame labelledBy={titleId} zIndex={OVERLAY_Z_INDEX.PAGE_MODAL} onDismiss={busy ? undefined : onClose} className={className}>
      <div className="flex max-h-[85vh] flex-col" onKeyDown={trapTab} data-testid={testId}>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-6">
          <h3 id={titleId} className="ui-section-title">
            {title}
          </h3>
          {children}
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-line px-6 py-4 sm:flex-row sm:justify-end">{footer}</div>
      </div>
    </DialogFrame>
  );
};

export const ConfirmDialog: React.FC<{
  title: string;
  confirmLabel: string;
  danger?: boolean;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  children: React.ReactNode;
  testId?: string;
}> = ({ title, confirmLabel, danger, busy, error, onConfirm, onCancel, children, testId }) => (
  <CapiDialog
    title={title}
    busy={busy}
    onClose={onCancel}
    testId={testId}
    footer={
      <>
        <button type="button" className="ui-btn ui-btn-secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="button" className={`ui-btn ${danger ? 'ui-btn-danger' : 'ui-btn-primary'}`} onClick={onConfirm} disabled={busy}>
          {busy ? <Spinner /> : null}
          {confirmLabel}
        </button>
      </>
    }
  >
    <div className="space-y-2 text-sm text-ink-soft">{children}</div>
    {error ? <Notice tone="error" title={error} /> : null}
  </CapiDialog>
);

/**
 * Runs one write. The token is passed as an argument and never kept in state: callers clear their input first.
 * The error text comes from describeCapiError (server message or code, never the request).
 */
export function useCapiAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const busy = useRef(false);

  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
    if (busy.current) return undefined;
    busy.current = true;
    setPending(true);
    setError(null);
    setErrorCode(null);
    try {
      return await action();
    } catch (caught) {
      setError(describeCapiError(caught));
      setErrorCode((caught as { response?: { data?: { errorCode?: string } } })?.response?.data?.errorCode ?? null);
      return undefined;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }, []);

  return { pending, error, errorCode, run, clearError: () => setError(null) };
}

export const Fieldset: React.FC<{ legend: string; children: React.ReactNode; describedBy?: string }> = ({ legend, children, describedBy }) => (
  <fieldset className="min-w-0 space-y-2" aria-describedby={describedBy}>
    <legend className="ui-label mb-1">{legend}</legend>
    {children}
  </fieldset>
);

export const ChipTone: React.FC<{ tone: 'active' | 'paused' | 'off' | 'ok' | 'warn' | 'bad' | 'neutral'; children: React.ReactNode }> = ({
  tone,
  children,
}) => {
  const map: Record<string, { cls: string; dot: string }> = {
    active: { cls: 'bg-accent-soft text-emerald-800', dot: 'bg-brand' },
    ok: { cls: 'bg-accent-soft text-emerald-800', dot: 'bg-brand' },
    paused: { cls: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
    warn: { cls: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
    off: { cls: 'bg-gray-100 text-gray-700', dot: 'bg-gray-400' },
    neutral: { cls: 'bg-gray-100 text-gray-700', dot: 'bg-gray-400' },
    bad: { cls: 'bg-red-50 text-red-800', dot: 'bg-red-600' },
  };
  const chip = map[tone];
  return (
    <span className={`ui-chip border-transparent ${chip.cls}`}>
      <span className={`h-2 w-2 rounded-full ${chip.dot}`} aria-hidden="true" />
      {children}
    </span>
  );
};
