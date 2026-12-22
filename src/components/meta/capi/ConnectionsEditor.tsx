import React, { useId, useState } from 'react';
import toast from 'react-hot-toast';
import { Database, Pencil, Plus, Trash2, KeyRound } from 'lucide-react';
import {
  createCapiConnection,
  deleteCapiConnection,
  updateCapiConnection,
  type CapiConnectionInput,
  type CapiConnectionView,
  type CapiOptions,
} from '../../../services/metaCapi.api';
import { validateDatasetId, validateToken } from '../../../utils/metaCapi.ts';
import { CapiDialog, ChipTone, ConfirmDialog, FieldError, Notice, Spinner, useCapiAction, useCapiTime } from './shared';

/**
 * Connections: one Meta dataset, its token (write-only) and the Meta Pages it covers. Used by wizard step 1 and by the
 * Connections tab. The token is read from its input when a save starts, the input is cleared at once, and it is never
 * stored, shown again, logged or put in a query key.
 */

const NAME_MAX = 100;

export const connectionStateTone = (connection: CapiConnectionView): 'active' | 'paused' | 'off' => {
  if (!connection.enabled) return 'off';
  return connection.sendStatus === 'ACTIVE' ? 'active' : 'paused';
};

export const connectionStateLabel = (connection: CapiConnectionView): string => {
  if (!connection.enabled) return 'Off';
  return connection.sendStatus === 'ACTIVE' ? 'Live' : 'Paused';
};

/** Coverage in words: "All Pages" or the number of selected Pages. */
export const coverageLabel = (connection: Pick<CapiConnectionView, 'allPages' | 'metaPageIds'>): string => {
  if (connection.allPages) return 'All Pages';
  const count = connection.metaPageIds.length;
  if (count === 0) return 'No Pages yet';
  return `${count} ${count === 1 ? 'Page' : 'Pages'}`;
};

interface FormState {
  name: string;
  datasetId: string;
  allPages: boolean;
  pageIds: string[];
}

interface FormErrors {
  name?: string | null;
  dataset?: string | null;
  token?: string | null;
  pages?: string | null;
}

const ConnectionForm: React.FC<{
  editing: CapiConnectionView | null;
  connections: CapiConnectionView[];
  options: CapiOptions;
  onClose: () => void;
  onSaved: (connection: CapiConnectionView) => void;
}> = ({ editing, connections, options, onClose, onSaved }) => {
  const uid = useId();
  const [form, setForm] = useState<FormState>(() => ({
    name: editing?.name ?? (connections.length === 0 ? 'Main dataset' : `Dataset ${connections.length + 1}`),
    datasetId: editing?.datasetId ?? '',
    allPages: editing?.allPages ?? false,
    pageIds: editing?.metaPageIds ?? [],
  }));
  // Kept apart from the form and cleared at once when a save starts: the token never stays in React state.
  const [token, setToken] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [tokenWasSent, setTokenWasSent] = useState(false);
  const action = useCapiAction();

  const otherConnections = connections.filter((connection) => connection.id !== editing?.id);
  const pageOwner = (pageId: string) => otherConnections.find((connection) => connection.metaPageIds.includes(pageId)) ?? null;
  const allPagesOwner = otherConnections.find((connection) => connection.allPages) ?? null;

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  const togglePage = (pageId: string) =>
    update('pageIds', form.pageIds.includes(pageId) ? form.pageIds.filter((id) => id !== pageId) : [...form.pageIds, pageId]);

  const submit = async () => {
    const next: FormErrors = {
      name: form.name.trim() ? (form.name.trim().length > NAME_MAX ? `Use ${NAME_MAX} characters or fewer.` : null) : 'Enter a name for this connection.',
      dataset: validateDatasetId(form.datasetId),
      token: editing ? (token.trim() ? validateToken(token) : null) : validateToken(token),
      pages: null,
    };
    setErrors(next);
    if (next.name || next.dataset || next.token) return;

    const payload: CapiConnectionInput = {
      name: form.name.trim(),
      datasetId: form.datasetId.trim(),
      allPages: form.allPages,
      metaPageIds: form.allPages ? [] : form.pageIds,
    };
    const sentToken = token.trim();
    if (sentToken) payload.token = sentToken;
    setToken('');
    setTokenWasSent(Boolean(sentToken));

    const saved = await action.run(() => (editing ? updateCapiConnection(editing.id, payload) : createCapiConnection(payload)));
    if (!saved) return;
    toast.success(editing ? 'Connection saved.' : 'Connection added.');
    onSaved(saved);
  };

  // The server's reason for a clash is shown next to the field it belongs to; any other error is a notice below.
  const datasetClash = action.errorCode === 'META_CAPI_DATASET_TAKEN' ? action.error : null;
  const pagesClash = action.errorCode === 'META_CAPI_PAGE_TAKEN' || action.errorCode === 'META_CAPI_ALL_PAGES_TAKEN' ? action.error : null;

  return (
    <CapiDialog
      title={editing ? 'Edit connection' : 'Add a connection'}
      busy={action.pending}
      onClose={onClose}
      className="max-w-lg"
      testId="capi-connection-form"
      footer={
        <>
          <button type="button" className="ui-btn ui-btn-secondary" onClick={onClose} disabled={action.pending}>
            Cancel
          </button>
          <button type="button" className="ui-btn ui-btn-primary" onClick={submit} disabled={action.pending}>
            {action.pending ? <Spinner /> : null}
            {editing ? 'Save connection' : 'Add connection'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label htmlFor={`${uid}-name`} className="ui-label mb-1 block">
            Name
          </label>
          <input
            id={`${uid}-name`}
            className="ui-input"
            value={form.name}
            maxLength={NAME_MAX + 20}
            autoComplete="off"
            placeholder="For example Main dataset"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? `${uid}-name-error` : undefined}
            onChange={(event) => update('name', event.target.value)}
          />
          <FieldError id={`${uid}-name-error`} text={errors.name} />
        </div>

        <div>
          <label htmlFor={`${uid}-dataset`} className="ui-label mb-1 block">
            Dataset ID
          </label>
          <input
            id={`${uid}-dataset`}
            className="ui-input"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            placeholder="For example 1234567890123456"
            value={form.datasetId}
            aria-invalid={Boolean(errors.dataset || datasetClash)}
            aria-describedby={`${uid}-dataset-hint ${errors.dataset || datasetClash ? `${uid}-dataset-error` : ''}`.trim()}
            onChange={(event) => update('datasetId', event.target.value)}
          />
          <p id={`${uid}-dataset-hint`} className="mt-1 text-xs text-ink-faint">
            Digits only. Events Manager shows it under the dataset name.
          </p>
          <FieldError id={`${uid}-dataset-error`} text={errors.dataset ?? datasetClash} />
        </div>

        <div>
          <label htmlFor={`${uid}-token`} className="ui-label mb-1 block">
            Access token {editing?.tokenSet ? <span className="font-normal text-ink-faint">(leave empty to keep the saved token)</span> : null}
          </label>
          {editing?.tokenSet ? (
            <p className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800" data-testid="capi-token-saved">
              <KeyRound size={14} aria-hidden="true" />
              Token saved{editing.tokenUpdatedAt ? ` · updated ${formatDate(editing.tokenUpdatedAt)}` : ''}
            </p>
          ) : null}
          <input
            id={`${uid}-token`}
            type="password"
            className="ui-input"
            autoComplete="new-password"
            spellCheck={false}
            data-1p-ignore="true"
            data-lpignore="true"
            value={token}
            placeholder={editing?.tokenSet ? 'Paste a new token to replace it' : 'Paste the system user token'}
            aria-invalid={Boolean(errors.token)}
            aria-describedby={`${uid}-token-hint ${errors.token ? `${uid}-token-error` : ''}`.trim()}
            onChange={(event) => setToken(event.target.value)}
          />
          <p id={`${uid}-token-hint`} className="mt-1 text-xs text-ink-faint">
            Stored encrypted. SEEAKK never shows it again. It is cleared from this form as soon as you save.
          </p>
          <FieldError id={`${uid}-token-error`} text={errors.token} />
          {tokenWasSent && action.error ? <p className="mt-1 text-xs text-ink-soft">The token was cleared. Paste it again to retry.</p> : null}
        </div>

        <fieldset className="min-w-0 space-y-2" aria-describedby={errors.pages || pagesClash ? `${uid}-pages-error` : undefined}>
          <legend className="ui-label mb-1">Covers</legend>
          <label className={`flex items-start gap-3 rounded-control border border-line px-3 py-2 text-sm ${allPagesOwner ? 'opacity-60' : ''}`}>
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-brand"
              checked={form.allPages}
              disabled={Boolean(allPagesOwner)}
              onChange={(event) => update('allPages', event.target.checked)}
              aria-describedby={`${uid}-all-hint`}
            />
            <span className="min-w-0">
              <span className="font-medium text-ink">All Pages</span>
              <span id={`${uid}-all-hint`} className="block text-xs text-ink-faint">
                {allPagesOwner
                  ? `Already used by "${allPagesOwner.name}". Only one connection can cover all Pages.`
                  : 'Every Meta Page that is not in a selected-Pages connection. Only one connection can use this.'}
              </span>
            </span>
          </label>
          {!form.allPages ? (
            options.metaPages.length === 0 ? (
              <p className="text-sm text-ink-soft">No Meta Pages are connected to SEEAKK yet. Connect a Page on this page first, then come back.</p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2" aria-label="Meta Pages">
                {options.metaPages.map((page) => {
                  const owner = pageOwner(page.metaPageId);
                  const checked = form.pageIds.includes(page.metaPageId);
                  return (
                    <li key={page.metaPageId}>
                      <label className={`flex items-start gap-3 rounded-control border border-line px-3 py-2 text-sm ${owner ? 'opacity-60' : ''}`}>
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4 accent-brand"
                          checked={checked}
                          disabled={Boolean(owner)}
                          onChange={() => togglePage(page.metaPageId)}
                          aria-describedby={owner ? `${uid}-page-${page.metaPageId}` : undefined}
                        />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink">{page.pageName || 'Meta Page'}</span>
                          {owner ? (
                            <span id={`${uid}-page-${page.metaPageId}`} className="block text-xs text-ink-faint">
                              In connection "{owner.name}"
                            </span>
                          ) : null}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )
          ) : null}
          <FieldError id={`${uid}-pages-error`} text={errors.pages ?? pagesClash} />
        </fieldset>

        {action.error && !datasetClash && !pagesClash ? <Notice tone="error" title={action.error} testId="capi-connection-error" /> : null}
      </div>
    </CapiDialog>
  );
};

const formatDate = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
};

const ConnectionsEditor: React.FC<{
  options: CapiOptions;
  connections: CapiConnectionView[];
  tokenKeyConfigured: boolean;
  onChanged: () => void;
  headingId: string;
}> = ({ options, connections, tokenKeyConfigured, onChanged, headingId }) => {
  const { format } = useCapiTime();
  const [editor, setEditor] = useState<{ connection: CapiConnectionView | null } | null>(null);
  const [removing, setRemoving] = useState<CapiConnectionView | null>(null);
  const [clearing, setClearing] = useState<CapiConnectionView | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const remove = useCapiAction();
  const clear = useCapiAction();

  const finish = () => {
    setEditor(null);
    onChanged();
  };

  return (
    <section aria-labelledby={headingId} className="space-y-4" data-testid="capi-connections">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-ink-soft">
            A connection is one Meta dataset with its token and the Meta Pages it covers. Most businesses need one. Each Page and dataset can
            belong to one connection only.
          </p>
        </div>
        <button type="button" className="ui-btn ui-btn-primary shrink-0" onClick={() => setEditor({ connection: null })}>
          <Plus size={14} aria-hidden="true" />
          Add connection
        </button>
      </div>

      {notice ? <Notice tone="success" title={notice} /> : null}

      {connections.length === 0 ? (
        <p className="rounded-control border border-dashed border-line px-4 py-6 text-center text-sm text-ink-soft" data-testid="capi-connections-empty">
          No connections yet. Add one to start. You need the dataset ID and a token from Meta.
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-control border border-line" data-testid="capi-connection-list">
          {connections.map((connection) => (
            <li key={connection.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Database size={15} className="shrink-0 text-ink-soft" aria-hidden="true" />
                  <span className="truncate font-medium text-ink">{connection.name}</span>
                  <ChipTone tone={connectionStateTone(connection)}>{connectionStateLabel(connection)}</ChipTone>
                </div>
                <p className="text-xs text-ink-soft">
                  Dataset <span className="tabular-nums">{connection.datasetId ?? 'not set'}</span> · {coverageLabel(connection)} ·{' '}
                  {connection.ruleCount} {connection.ruleCount === 1 ? 'funnel event' : 'funnel events'}
                </p>
                <p className="text-xs text-ink-faint">
                  {connection.tokenSet ? `Token saved${connection.tokenUpdatedAt ? ` · updated ${format(connection.tokenUpdatedAt)}` : ''}` : 'No token saved'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="ui-btn ui-btn-secondary" onClick={() => setEditor({ connection })} aria-label={`Edit ${connection.name}`}>
                  <Pencil size={14} aria-hidden="true" />
                  Edit
                </button>
                {connection.tokenSet ? (
                  <button
                    type="button"
                    className="ui-btn ui-btn-secondary"
                    onClick={() => {
                      clear.clearError();
                      setClearing(connection);
                    }}
                  >
                    Clear token
                  </button>
                ) : null}
                <button
                  type="button"
                  className="ui-btn ui-btn-secondary text-red-700 hover:bg-red-50 hover:text-red-800"
                  onClick={() => {
                    remove.clearError();
                    setRemoving(connection);
                  }}
                  aria-label={`Delete ${connection.name}`}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!tokenKeyConfigured ? (
        <Notice tone="warning" title="The server cannot store tokens yet, so tokens cannot be saved." testId="capi-key-missing">
          <p>Your other settings still work. SEEAKK support needs to finish the server setup before a token can be saved.</p>
        </Notice>
      ) : null}

      {editor ? (
        <ConnectionForm
          editing={editor.connection}
          connections={connections}
          options={options}
          onClose={() => setEditor(null)}
          onSaved={() => finish()}
        />
      ) : null}

      {removing ? (
        <ConfirmDialog
          title={`Delete "${removing.name}"?`}
          confirmLabel="Delete connection"
          danger
          busy={remove.pending}
          error={remove.error}
          testId="capi-delete-dialog"
          onCancel={() => setRemoving(null)}
          onConfirm={async () => {
            const done = await remove.run(() => deleteCapiConnection(removing.id));
            if (done) {
              setNotice(`Deleted "${removing.name}".`);
              setRemoving(null);
              onChanged();
            }
          }}
        >
          <p>This removes the connection and its saved token from SEEAKK. Your Meta dataset itself is not changed.</p>
          <p>If events for this connection are still being sent, Meta is busy and SEEAKK refuses to delete it. Try again in a few minutes.</p>
        </ConfirmDialog>
      ) : null}

      {clearing ? (
        <ConfirmDialog
          title={`Remove the token from "${clearing.name}"?`}
          confirmLabel="Remove token"
          danger
          busy={clear.pending}
          error={clear.error}
          onCancel={() => setClearing(null)}
          onConfirm={async () => {
            const done = await clear.run(() => updateCapiConnection(clearing.id, { clearToken: true }));
            if (done) {
              setNotice(`Token removed from "${clearing.name}".`);
              setClearing(null);
              onChanged();
            }
          }}
        >
          <p>Sending for this connection stops until a new token is saved. The dataset ID and funnel events are kept.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
};

export default ConnectionsEditor;
