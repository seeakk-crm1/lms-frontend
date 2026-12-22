import React, { useId, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { CheckCircle2, ListChecks, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  META_CAPI_V2_KEYS,
  createCapiRule,
  deleteCapiRule,
  listCapiRules,
  updateCapiRule,
  type CapiConnectionView,
  type CapiOptions,
  type CapiRuleView,
} from '../../../services/metaCapi.api';
import {
  INITIAL_EVENT,
  RULE_LIMIT,
  RULE_TEMPLATES,
  copyTextFor,
  describeCapiError,
  draftFromRule,
  emptyRuleDraft,
  isStageChoiceOn,
  netEventNames,
  ruleBodyFromDraft,
  stageUsage,
  toggleStageChoice,
  validateRuleDraft,
  validateRuleEventName,
  type RuleDraft,
  type RuleDraftErrors,
} from '../../../utils/metaCapiV2.ts';
import { CapiDialog, ConfirmDialog, FieldError, Notice, Spinner, useCapiAction } from './shared';

/**
 * Funnel events: each rule maps SEEAKK stages (optionally substages) to one stable Meta event name. Used by wizard step 2
 * and by the Funnel events tab. The side panel lists the names Meta receives, in the order to paste them into Events Manager.
 */

export const ruleCoverageSummary = (rule: Pick<CapiRuleView, 'stages' | 'filters'>): string => {
  const stages = rule.stages.map((stage) => (stage.substageName ? `${stage.stageName} › ${stage.substageName}` : stage.stageName));
  return stages.length ? stages.join(', ') : 'No stages';
};

export const ruleFilterSummary = (filters: CapiRuleView['filters']): string => {
  const parts: string[] = [];
  if (filters.metaPageIds.length) parts.push(`${filters.metaPageIds.length} ${filters.metaPageIds.length === 1 ? 'Page' : 'Pages'}`);
  if (filters.metaFormIds.length) parts.push(`${filters.metaFormIds.length} ${filters.metaFormIds.length === 1 ? 'form' : 'forms'}`);
  if (filters.leadSourceIds.length) parts.push(`${filters.leadSourceIds.length} ${filters.leadSourceIds.length === 1 ? 'source' : 'sources'}`);
  return parts.length ? `Filtered: ${parts.join(', ')}` : 'No filters';
};

// ------------------------------------------------------------------------------------------------
// Rule dialog
// ------------------------------------------------------------------------------------------------

const RuleDialog: React.FC<{
  connection: CapiConnectionView;
  options: CapiOptions;
  rules: CapiRuleView[];
  editing: CapiRuleView | null;
  start: RuleDraft | null;
  onClose: () => void;
  onSaved: () => void;
}> = ({ connection, options, rules, editing, start, onClose, onSaved }) => {
  const uid = useId();
  const [draft, setDraft] = useState<RuleDraft>(() => (editing ? draftFromRule(editing) : (start ?? emptyRuleDraft())));
  const [touched, setTouched] = useState(false);
  const action = useCapiAction();

  const usage = useMemo(() => stageUsage(rules, draft.id), [rules, draft.id]);
  const errors: RuleDraftErrors = validateRuleDraft(draft, rules);
  const nameError = touched || draft.eventName ? errors.eventName : undefined;
  const limitReached = !editing && rules.length >= RULE_LIMIT;

  const pages = useMemo(
    () => (connection.allPages ? options.metaPages : options.metaPages.filter((page) => connection.metaPageIds.includes(page.metaPageId))),
    [connection, options.metaPages],
  );
  const pageIds = new Set(pages.map((page) => page.metaPageId));
  const forms = options.metaForms.filter((form) => pageIds.has(form.metaPageId));
  const stages = useMemo(() => [...options.stages].sort((a, b) => a.order - b.order), [options.stages]);

  const setField = <K extends keyof RuleDraft>(key: K, value: RuleDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const toggleIn = (key: 'metaPageIds' | 'metaFormIds' | 'leadSourceIds', id: string) =>
    setDraft((current) => ({
      ...current,
      [key]: current[key].includes(id) ? current[key].filter((item) => item !== id) : [...current[key], id],
    }));

  const save = async () => {
    setTouched(true);
    if (Object.keys(errors).length > 0 || limitReached) return;
    const body = ruleBodyFromDraft(connection.id, draft);
    const saved = await action.run(() => (editing ? updateCapiRule(editing.id, body) : createCapiRule(body)));
    if (!saved) return;
    toast.success(editing ? 'Funnel event saved.' : 'Funnel event added.');
    onSaved();
  };

  const clash = action.errorCode === 'META_CAPI_EVENT_NAME_TAKEN' || action.errorCode === 'META_CAPI_EVENT_NAME_INVALID' ? action.error : null;
  const stageClash = action.errorCode === 'META_CAPI_STAGE_TAKEN' ? action.error : null;
  const nameId = `${uid}-name`;
  const nameErrorId = `${uid}-name-error`;

  return (
    <CapiDialog
      title={editing ? `Edit "${editing.eventName}"` : 'New funnel event'}
      busy={action.pending}
      onClose={onClose}
      className="max-w-xl"
      testId="capi-rule-dialog"
      footer={
        <>
          <button type="button" className="ui-btn ui-btn-secondary" onClick={onClose} disabled={action.pending}>
            Cancel
          </button>
          <button type="button" className="ui-btn ui-btn-primary" onClick={save} disabled={action.pending || limitReached}>
            {action.pending ? <Spinner /> : null}
            {editing ? 'Save funnel event' : 'Add funnel event'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {limitReached ? <Notice tone="warning" title={`A connection can have up to ${RULE_LIMIT} funnel events.`} /> : null}

        <div>
          <p className="ui-label mb-2">Start from a template (optional)</p>
          <div className="flex flex-wrap gap-2">
            {RULE_TEMPLATES.map((template) => (
              <button
                key={template.key}
                type="button"
                className="ui-btn ui-btn-secondary h-8 px-3 text-xs"
                onClick={() => {
                  setTouched(false);
                  setDraft((current) => ({ ...current, eventName: template.eventName, type: template.type }));
                }}
              >
                {template.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor={nameId} className="ui-label mb-1 block">
            Event name
          </label>
          <input
            id={nameId}
            className="ui-input font-mono"
            value={draft.eventName}
            autoComplete="off"
            spellCheck={false}
            maxLength={60}
            placeholder="For example site_visit"
            aria-invalid={Boolean(nameError || clash)}
            aria-describedby={`${uid}-name-hint ${nameError || clash ? nameErrorId : ''}`.trim()}
            onChange={(event) => {
              setTouched(true);
              setField('eventName', event.target.value);
            }}
          />
          <p id={`${uid}-name-hint`} className="mt-1 text-xs text-ink-faint">
            3 to 50 lowercase letters, digits or underscores. Meta shows this name, so keep it stable once it is in use.
          </p>
          <FieldError id={nameErrorId} text={nameError ?? clash} />
        </div>

        <fieldset className="space-y-2">
          <legend className="ui-label mb-1">Type</legend>
          <div className="ui-segment" role="group" aria-label="Type">
            {(['POSITIVE', 'NEGATIVE'] as const).map((type) => (
              <button
                key={type}
                type="button"
                className="ui-segment-btn"
                aria-pressed={draft.type === type}
                onClick={() => setField('type', type)}
              >
                {type === 'POSITIVE' ? 'Positive (moving forward)' : 'Negative (lost or dropped)'}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="min-w-0 space-y-2" aria-describedby={`${uid}-stages-hint ${errors.stages || stageClash ? `${uid}-stages-error` : ''}`.trim()}>
          <legend className="ui-label mb-1">SEEAKK stages</legend>
          <p id={`${uid}-stages-hint`} className="text-xs text-ink-faint">
            A stage can be used by one funnel event only. Tick a whole stage, or single substages.
          </p>
          <ul className="max-h-72 space-y-1 overflow-y-auto rounded-control border border-line p-2">
            {stages.map((stage) => {
              const used = usage.get(stage.id);
              const wholeOn = isStageChoiceOn(draft.stages, stage.id, null);
              const reasonId = `${uid}-stage-${stage.id}-reason`;
              return (
                <li key={stage.id} className="space-y-1">
                  <label className={`flex items-center gap-2 rounded px-2 py-1.5 text-sm ${used ? 'text-ink-faint' : 'text-ink'}`}>
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-brand"
                      checked={wholeOn}
                      disabled={Boolean(used)}
                      aria-describedby={used ? reasonId : undefined}
                      onChange={(event) => setField('stages', toggleStageChoice(draft.stages, stage.id, null, event.target.checked))}
                    />
                    <span className="min-w-0 flex-1 truncate font-medium">{stage.name}</span>
                    {stage.isLOB ? <span className="text-xs text-ink-faint">LOB</span> : null}
                    {used ? (
                      <span id={reasonId} className="text-xs text-ink-faint">
                        Used by &ldquo;{used.ruleName}&rdquo;
                      </span>
                    ) : null}
                  </label>
                  {stage.substages.length > 0 ? (
                    <ul className="ml-6 space-y-0.5 border-l border-line pl-3">
                      {stage.substages.map((substage) => {
                        const on = isStageChoiceOn(draft.stages, stage.id, substage.id);
                        return (
                          <li key={substage.id}>
                            <label className={`flex items-center gap-2 rounded px-2 py-1 text-sm ${used ? 'text-ink-faint' : 'text-ink-soft'}`}>
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-brand"
                                checked={on}
                                disabled={Boolean(used)}
                                onChange={(event) =>
                                  setField('stages', toggleStageChoice(draft.stages, stage.id, substage.id, event.target.checked))
                                }
                              />
                              <span className="min-w-0 truncate">{substage.name}</span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {stages.length === 0 ? <p className="text-sm text-ink-soft">No stages are set up in SEEAKK yet.</p> : null}
          <FieldError id={`${uid}-stages-error`} text={(touched && errors.stages) || stageClash} />
        </fieldset>

        <details className="rounded-control border border-line px-3 py-2" data-testid="capi-rule-filters">
          <summary className="cursor-pointer text-sm font-medium text-ink">Filters (optional)</summary>
          <div className="mt-3 space-y-4">
            <p className="text-xs text-ink-faint">An empty group means no filter. Leads must match every group you choose.</p>
            <FilterGroup
              legend="Meta Pages"
              items={pages.map((page) => ({ id: page.metaPageId, label: page.pageName || 'Meta Page' }))}
              selected={draft.metaPageIds}
              onToggle={(id) => toggleIn('metaPageIds', id)}
              emptyText="No Meta Pages are connected to this connection."
            />
            <FilterGroup
              legend="Instant Forms"
              items={forms.map((form) => ({ id: form.metaFormId, label: form.formName || 'Instant Form' }))}
              selected={draft.metaFormIds}
              onToggle={(id) => toggleIn('metaFormIds', id)}
              emptyText="No Instant Forms have been imported for these Pages yet."
            />
            <FilterGroup
              legend="Lead sources"
              items={options.leadSources.map((source) => ({ id: source.id, label: source.name }))}
              selected={draft.leadSourceIds}
              onToggle={(id) => toggleIn('leadSourceIds', id)}
              emptyText="No lead sources are set up in SEEAKK."
            />
          </div>
        </details>

        {action.error && !clash && !stageClash ? <Notice tone="error" title={action.error} testId="capi-rule-error" /> : null}
      </div>
    </CapiDialog>
  );
};

const FilterGroup: React.FC<{
  legend: string;
  items: { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  emptyText: string;
}> = ({ legend, items, selected, onToggle, emptyText }) => (
  <fieldset className="min-w-0 space-y-1">
    <legend className="text-sm font-medium text-ink">{legend}</legend>
    {items.length === 0 ? (
      <p className="text-xs text-ink-faint">{emptyText}</p>
    ) : (
      <ul className="grid gap-1 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.id}>
            <label className="flex min-w-0 items-center gap-2 text-sm text-ink-soft">
              <input type="checkbox" className="h-4 w-4 accent-brand" checked={selected.includes(item.id)} onChange={() => onToggle(item.id)} />
              <span className="min-w-0 truncate">{item.label}</span>
            </label>
          </li>
        ))}
      </ul>
    )}
  </fieldset>
);

// ------------------------------------------------------------------------------------------------
// Editor
// ------------------------------------------------------------------------------------------------

const RulesEditor: React.FC<{
  options: CapiOptions;
  connections: CapiConnectionView[];
  connectionId: string | null;
  onSelectConnection: (id: string) => void;
  onChanged: () => void;
  headingId: string;
}> = ({ options, connections, connectionId, onSelectConnection, onChanged, headingId }) => {
  const connection = connections.find((item) => item.id === connectionId) ?? connections[0] ?? null;
  const rulesQuery = useQuery({
    queryKey: META_CAPI_V2_KEYS.rules(connection?.id ?? ''),
    queryFn: () => listCapiRules(connection!.id),
    enabled: Boolean(connection),
  });
  const [dialog, setDialog] = useState<{ rule: CapiRuleView | null; start: RuleDraft | null } | null>(null);
  const [removing, setRemoving] = useState<CapiRuleView | null>(null);
  const remove = useCapiAction();
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');

  if (!connection) {
    return <p className="text-sm text-ink-soft">Add a connection first. Funnel events belong to a connection.</p>;
  }

  const rules = rulesQuery.data ?? [];
  const names = netEventNames(rules);

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(copyTextFor(names));
      setCopied('done');
    } catch {
      setCopied('failed');
    }
    window.setTimeout(() => setCopied('idle'), 3000);
  };

  return (
    <section aria-labelledby={headingId} className="space-y-4" data-testid="capi-rules">
      {connections.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`${headingId}-connection`} className="ui-label">
            Connection
          </label>
          <select
            id={`${headingId}-connection`}
            className="ui-input h-9 w-auto min-w-48"
            value={connection.id}
            onChange={(event) => onSelectConnection(event.target.value)}
          >
            {connections.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-soft">
              Each funnel event tells Meta that a lead reached one or more SEEAKK stages. {rules.length} of {RULE_LIMIT} used.
            </p>
            <button
              type="button"
              className="ui-btn ui-btn-primary shrink-0"
              onClick={() => setDialog({ rule: null, start: null })}
              disabled={rules.length >= RULE_LIMIT}
            >
              <Plus size={14} aria-hidden="true" />
              Add funnel event
            </button>
          </div>

          {rulesQuery.isPending ? (
            <p className="flex items-center gap-2 text-sm text-ink-soft" role="status">
              <Spinner /> Loading funnel events…
            </p>
          ) : rulesQuery.isError ? (
            <Notice
              tone="error"
              title={describeCapiError(rulesQuery.error)}
              action={
                <button type="button" className="ui-btn ui-btn-secondary" onClick={() => rulesQuery.refetch()}>
                  Try again
                </button>
              }
            />
          ) : (
            <ul className="divide-y divide-line rounded-control border border-line" data-testid="capi-rule-list">
              <li className="flex flex-col gap-1 bg-gray-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-mono text-sm font-medium text-ink">{INITIAL_EVENT}</p>
                  <p className="text-xs text-ink-soft">Sent automatically for every Meta lead routed to this connection. Not editable.</p>
                </div>
                <span className="text-xs text-ink-faint">Fixed</span>
              </li>
              {rules.map((rule) => (
                <li key={rule.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-medium break-all text-ink">{rule.eventName}</span>
                      <span className={`ui-chip border-transparent ${rule.type === 'POSITIVE' ? 'bg-accent-soft text-emerald-800' : 'bg-gray-100 text-gray-700'}`}>
                        {rule.type === 'POSITIVE' ? 'Positive' : 'Negative'}
                      </span>
                    </div>
                    <p className="text-xs text-ink-soft">{ruleCoverageSummary(rule)}</p>
                    <p className="text-xs text-ink-faint">{ruleFilterSummary(rule.filters)}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button type="button" className="ui-btn ui-btn-secondary" onClick={() => setDialog({ rule, start: null })} aria-label={`Edit ${rule.eventName}`}>
                      <Pencil size={14} aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="ui-btn ui-btn-secondary text-red-700 hover:bg-red-50 hover:text-red-800"
                      onClick={() => {
                        remove.clearError();
                        setRemoving(rule);
                      }}
                      aria-label={`Delete ${rule.eventName}`}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </li>
              ))}
              {rules.length === 0 ? (
                <li className="p-4 text-sm text-ink-soft" data-testid="capi-rules-empty">
                  <p className="font-medium text-ink">No funnel events yet.</p>
                  <p className="mt-1">Start from a template, or add your own name. Stages can be used by one event only.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {RULE_TEMPLATES.slice(0, 3).map((template) => (
                      <button
                        key={template.key}
                        type="button"
                        className="ui-btn ui-btn-secondary h-8 px-3 text-xs"
                        onClick={() =>
                          setDialog({ rule: null, start: { ...emptyRuleDraft(), eventName: template.eventName, type: template.type } })
                        }
                      >
                        {template.label}
                      </button>
                    ))}
                  </div>
                </li>
              ) : null}
            </ul>
          )}
        </div>

        <aside className="ui-surface ui-solid min-w-0 space-y-4 p-4" aria-labelledby={`${headingId}-names`} data-testid="capi-names-panel">
          <div>
            <h4 id={`${headingId}-names`} className="text-sm font-semibold text-ink">
              Event names Meta will receive
            </h4>
            <p className="text-xs text-ink-faint">In this order. These are the names to use in Events Manager.</p>
          </div>
          <ol className="space-y-1 text-sm">
            {names.map((name, index) => (
              <li key={name} className="flex min-w-0 items-center gap-2">
                <span className="w-5 shrink-0 text-right text-xs text-ink-faint tabular-nums">{index + 1}.</span>
                <span className="min-w-0 truncate font-mono text-ink">{name}</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="ui-btn ui-btn-secondary" onClick={copyAll}>
              <ListChecks size={14} aria-hidden="true" />
              Copy all
            </button>
            <span role="status" aria-live="polite" className="text-xs text-ink-soft" data-testid="capi-copy-status">
              {copied === 'done' ? (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                  <CheckCircle2 size={14} aria-hidden="true" /> Copied {names.length} names.
                </span>
              ) : copied === 'failed' ? (
                'Copy is not available in this browser. Select the names and copy them.'
              ) : null}
            </span>
          </div>
          <div className="border-t border-line pt-3 text-sm text-ink-soft">
            <p className="font-medium text-ink">Where to paste</p>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>In Meta, open Events Manager, choose your dataset, then Configure sales funnel.</li>
              <li>Order the positive stages, from first to last, using the names above.</li>
              <li>Remove the negative stages from the funnel.</li>
              <li>Choose the stage you want Meta to optimise for.</li>
            </ol>
          </div>
        </aside>
      </div>

      {dialog ? (
        <RuleDialog
          connection={connection}
          options={options}
          rules={rules}
          editing={dialog.rule}
          start={dialog.start}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            onChanged();
          }}
        />
      ) : null}

      {removing ? (
        <ConfirmDialog
          title={`Delete "${removing.eventName}"?`}
          confirmLabel="Delete funnel event"
          danger
          busy={remove.pending}
          error={remove.error}
          onCancel={() => setRemoving(null)}
          onConfirm={async () => {
            const done = await remove.run(() => deleteCapiRule(removing.id));
            if (done) {
              setRemoving(null);
              toast.success('Funnel event deleted.');
              onChanged();
            }
          }}
        >
          <p>Meta will no longer receive this event name from SEEAKK. Remove it from Events Manager too if you no longer need it.</p>
        </ConfirmDialog>
      ) : null}
    </section>
  );
};

export default RulesEditor;
