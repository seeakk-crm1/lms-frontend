import type {
  CapiConnectionView,
  CapiOverview,
  CapiRuleFilters,
  CapiRuleInput,
  CapiRuleStage,
  CapiRuleType,
  CapiRuleView,
} from '../services/metaCapi.api';
import { describeMetaCapiError } from './metaCapi.ts';

/**
 * PO-71 v2 (professional funnel setup): pure helpers for the Lead Quality (Conversions API) section.
 * No React, no network: these run in the node test runner (ui-tests/meta-capi-v2) as well as in the app.
 */

export const INITIAL_EVENT = 'initial_lead';
export const RULE_LIMIT = 20;
const EVENT_NAME_PATTERN = /^[a-z0-9_]{3,50}$/;

// ------------------------------------------------------------------------------------------------
// Event names
// ------------------------------------------------------------------------------------------------

/** Live check of a rule's event name. `taken` lists the other rules' names in the same connection. */
export const validateRuleEventName = (value: string, taken: readonly string[] = []): string | null => {
  const name = value.trim();
  if (!name) return 'Enter an event name.';
  if (name.length < 3) return 'Use at least 3 characters.';
  if (name.length > 50) return 'Use 50 characters or fewer.';
  if (!EVENT_NAME_PATTERN.test(name)) return 'Use only lowercase letters, digits and underscores (a to z, 0 to 9, _).';
  if (name === INITIAL_EVENT) return '"initial_lead" is sent automatically for every lead. Choose another name.';
  if (taken.includes(name)) return 'Another rule in this connection already uses this name.';
  return null;
};

/** Suggests an event name from a label, e.g. "Site visit!" becomes "site_visit". Returns "" when nothing usable is left. */
export const slugifyEventName = (label: string): string => {
  const slug = label
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50)
    .replace(/_+$/, '');
  return slug.length >= 3 ? slug : '';
};

/**
 * The names Meta receives, in the order to paste them: initial_lead first, then the positive rules, then the negative
 * ones. Inside each group the rules keep the order they were given in.
 */
export const netEventNames = (rules: readonly { eventName: string; type: CapiRuleType }[]): string[] => [
  INITIAL_EVENT,
  ...rules.filter((rule) => rule.type === 'POSITIVE').map((rule) => rule.eventName),
  ...rules.filter((rule) => rule.type === 'NEGATIVE').map((rule) => rule.eventName),
];

/** Text for the clipboard: one name per line, in the order of `netEventNames`. */
export const copyTextFor = (names: readonly string[]): string => names.join('\n');

// ------------------------------------------------------------------------------------------------
// Stages inside a rule
// ------------------------------------------------------------------------------------------------

export interface StageUse {
  ruleId: string;
  ruleName: string;
}

/**
 * A stage (whole, or any of its substages) belongs to at most one rule per connection. Returns, for each stage
 * already used by another rule, which rule uses it. The rule being edited is left out.
 */
export const stageUsage = (
  rules: readonly Pick<CapiRuleView, 'id' | 'eventName' | 'stages'>[],
  exceptRuleId: string | null = null,
): Map<string, StageUse> => {
  const usage = new Map<string, StageUse>();
  for (const rule of rules) {
    if (rule.id === exceptRuleId) continue;
    for (const stage of rule.stages) {
      if (!usage.has(stage.stageId)) usage.set(stage.stageId, { ruleId: rule.id, ruleName: rule.eventName });
    }
  }
  return usage;
};

export interface StageChoice {
  stageId: string;
  substageId: string | null;
}

/**
 * Ticks or unticks a whole stage or one substage. A whole stage replaces its substages, and a substage replaces the
 * whole-stage choice, so one stage never holds both kinds inside one rule.
 */
export const toggleStageChoice = (
  choices: readonly StageChoice[],
  stageId: string,
  substageId: string | null,
  on: boolean,
): StageChoice[] => {
  const otherStages = choices.filter((choice) => choice.stageId !== stageId);
  const sameStage = choices.filter((choice) => choice.stageId === stageId);

  if (!on) {
    // Unticking the whole stage drops all of it; unticking one substage keeps its siblings.
    return substageId === null ? otherStages : [...otherStages, ...sameStage.filter((choice) => choice.substageId !== substageId)];
  }
  if (substageId === null) return [...otherStages, { stageId, substageId: null }];

  // Ticking a substage replaces a whole-stage choice of the same stage.
  const substages = sameStage.filter((choice) => choice.substageId !== null);
  const present = substages.some((choice) => choice.substageId === substageId);
  return [...otherStages, ...substages, ...(present ? [] : [{ stageId, substageId }])];
};

/** Whether a given choice (whole stage or substage) is ticked. */
export const isStageChoiceOn = (choices: readonly StageChoice[], stageId: string, substageId: string | null): boolean =>
  choices.some((choice) => choice.stageId === stageId && choice.substageId === substageId);

// ------------------------------------------------------------------------------------------------
// Rule drafts
// ------------------------------------------------------------------------------------------------

export interface RuleDraft {
  id: string | null;
  eventName: string;
  type: CapiRuleType;
  stages: StageChoice[];
  metaPageIds: string[];
  metaFormIds: string[];
  leadSourceIds: string[];
}

export const emptyRuleDraft = (): RuleDraft => ({
  id: null,
  eventName: '',
  type: 'POSITIVE',
  stages: [],
  metaPageIds: [],
  metaFormIds: [],
  leadSourceIds: [],
});

export const draftFromRule = (rule: CapiRuleView): RuleDraft => ({
  id: rule.id,
  eventName: rule.eventName,
  type: rule.type,
  stages: rule.stages.map((stage: CapiRuleStage) => ({ stageId: stage.stageId, substageId: stage.substageId })),
  metaPageIds: [...rule.filters.metaPageIds],
  metaFormIds: [...rule.filters.metaFormIds],
  leadSourceIds: [...rule.filters.leadSourceIds],
});

export const ruleBodyFromDraft = (connectionId: string, draft: RuleDraft): CapiRuleInput => {
  const filters: CapiRuleFilters = {
    metaPageIds: [...new Set(draft.metaPageIds)],
    metaFormIds: [...new Set(draft.metaFormIds)],
    leadSourceIds: [...new Set(draft.leadSourceIds)],
  };
  return {
    connectionId,
    eventName: draft.eventName.trim(),
    type: draft.type,
    stages: draft.stages.map((choice) => ({ stageId: choice.stageId, substageId: choice.substageId })),
    filters,
  };
};

/** Live validation of a whole rule form. Empty object = can be saved. */
export interface RuleDraftErrors {
  eventName?: string;
  stages?: string;
}

export const validateRuleDraft = (draft: RuleDraft, otherRules: readonly Pick<CapiRuleView, 'id' | 'eventName' | 'stages'>[]): RuleDraftErrors => {
  const errors: RuleDraftErrors = {};
  const taken = otherRules.filter((rule) => rule.id !== draft.id).map((rule) => rule.eventName);
  const nameError = validateRuleEventName(draft.eventName, taken);
  if (nameError) errors.eventName = nameError;
  if (draft.stages.length === 0) errors.stages = 'Choose at least one stage.';
  return errors;
};

/** Plain names of the templates. The owner can edit the name after choosing one. */
export const RULE_TEMPLATES: { key: string; label: string; eventName: string; type: CapiRuleType }[] = [
  { key: 'qualified_lead', label: 'Qualified lead', eventName: 'qualified_lead', type: 'POSITIVE' },
  { key: 'site_visit', label: 'Site visit', eventName: 'site_visit', type: 'POSITIVE' },
  { key: 'quotation_sent', label: 'Quotation sent', eventName: 'quotation_sent', type: 'POSITIVE' },
  { key: 'converted', label: 'Converted', eventName: 'converted', type: 'POSITIVE' },
  { key: 'lost', label: 'Lost', eventName: 'lost', type: 'NEGATIVE' },
];

// ------------------------------------------------------------------------------------------------
// Go-live checklist
// ------------------------------------------------------------------------------------------------

export interface ChecklistItem {
  key: 'token' | 'dataset' | 'pages' | 'rules' | 'testSend' | 'keyConfigured';
  label: string;
  ok: boolean;
  /** Blocking items must pass before "Go live" is allowed. Non-blocking items only warn (owner decision 2026-12-22). */
  required: boolean;
}

/**
 * Blocking: token and dataset saved, Pages covered (the server refuses to switch on without them), at least one funnel
 * event besides the automatic initial_lead, and the server's token key. Non-blocking: a successful test event in this
 * browser session. Without it the section warns and asks for "Go live anyway".
 */
export const goLiveChecklist = (
  connection: Pick<CapiConnectionView, 'tokenSet' | 'datasetId' | 'allPages' | 'metaPageIds' | 'ruleCount'>,
  { testSendOk, tokenKeyConfigured }: { testSendOk: boolean; tokenKeyConfigured: boolean },
): ChecklistItem[] => [
  { key: 'token', label: 'Token saved', ok: connection.tokenSet, required: true },
  { key: 'dataset', label: 'Dataset ID set', ok: Boolean(connection.datasetId), required: true },
  { key: 'pages', label: 'Meta Pages covered', ok: connection.allPages || connection.metaPageIds.length > 0, required: true },
  { key: 'rules', label: 'At least one funnel event', ok: connection.ruleCount > 0, required: true },
  { key: 'keyConfigured', label: 'Token encryption configured on the server', ok: tokenKeyConfigured, required: true },
  { key: 'testSend', label: 'Test event sent successfully (this session, recommended)', ok: testSendOk, required: false },
];

/** Only the blocking items decide whether "Go live" can be used. */
export const canGoLive = (items: readonly ChecklistItem[]): boolean => items.every((item) => !item.required || item.ok);

/** Non-blocking items that are not done yet. The section shows a warning for each. */
export const goLiveWarnings = (items: readonly ChecklistItem[]): ChecklistItem[] => items.filter((item) => !item.required && !item.ok);

/** Where a lead name in the event log goes: the Leads list with the existing drawer state (LeadsPage opens openLeadId). */
export const leadLinkTarget = (lead: { id: string }): { to: string; state: { openLeadId: string } } => ({
  to: '/leads',
  state: { openLeadId: lead.id },
});

// ------------------------------------------------------------------------------------------------
// Errors and labels
// ------------------------------------------------------------------------------------------------

const ERROR_TEXT: Record<string, string> = {
  META_CAPI_DATASET_TAKEN: 'This dataset ID is already used by another connection in this workspace. Each dataset can be connected once.',
  META_CAPI_PAGE_TAKEN: 'One of these Meta Pages already belongs to another connection. A Page can belong to one connection only.',
  META_CAPI_ALL_PAGES_TAKEN: 'Another connection already covers "All Pages". Only one connection can use it.',
  META_CAPI_CONNECTION_BUSY: 'Events for this connection are being sent right now. Try again in a few minutes.',
  META_CAPI_EVENT_NAME_INVALID: 'Use 3 to 50 lowercase letters, digits or underscores for the event name.',
  META_CAPI_EVENT_NAME_TAKEN: 'Another rule in this connection already uses this event name.',
  META_CAPI_STAGE_TAKEN: 'One of the chosen stages is already used by another rule in this connection.',
  META_CAPI_UNKNOWN_STAGE: 'A chosen stage no longer exists. Reload the section and choose again.',
  META_CAPI_UNKNOWN_SUBSTAGE: 'A chosen substage no longer exists. Reload the section and choose again.',
  META_CAPI_UNKNOWN_PAGE: 'A chosen Meta Page is no longer connected. Reload the section and choose again.',
  META_CAPI_RULE_LIMIT: `A connection can have up to ${RULE_LIMIT} funnel events.`,
  META_CAPI_SETTINGS_INCOMPLETE: 'Add the dataset ID, the token and at least one funnel event before turning this on.',
  META_CAPI_TOKEN_UNREADABLE: 'The saved token cannot be read. Paste the token again.',
  META_CAPI_NO_TEST_LEAD: 'There is no imported Meta lead to test with yet. Import a Meta lead first, then try again.',
  META_CAPI_TEST_CODE_REQUIRED: 'Enter the test event code from Events Manager first.',
  META_CAPI_NOT_FOUND: 'This item was not found. It may have been deleted. Reload the section.',
};

/** Shows the server's error code as plain text. Tokens and raw requests are never shown. */
export const describeCapiError = (error: unknown): string => {
  const code = (error as { response?: { data?: { errorCode?: unknown } } })?.response?.data?.errorCode;
  if (typeof code === 'string' && ERROR_TEXT[code]) return ERROR_TEXT[code];
  return describeMetaCapiError(error);
};

/** Error code of a failed request, or null. Used to pick the right inline message (for example 409 busy). */
export const capiErrorCode = (error: unknown): string | null => {
  const code = (error as { response?: { data?: { errorCode?: unknown } } })?.response?.data?.errorCode;
  return typeof code === 'string' ? code : null;
};

export const EVENT_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Waiting',
  SENDING: 'Sending',
  SENT: 'Sent',
  FAILED: 'Failed',
  SKIPPED_TOO_OLD: 'Too old to send',
  SKIPPED_NOT_MAPPED: 'Not in a funnel rule',
};

export type CapiTone = 'ok' | 'warn' | 'bad' | 'neutral';

export const eventStatusTone = (status: string): CapiTone => {
  if (status === 'SENT') return 'ok';
  if (status === 'FAILED') return 'bad';
  if (status === 'PENDING' || status === 'SENDING' || status === 'SKIPPED_TOO_OLD') return 'warn';
  return 'neutral';
};

export const eventStatusLabel = (status: string): string => EVENT_STATUS_LABEL[status] ?? status.replace(/_/g, ' ').toLowerCase();

/** Health counts for the Overview tiles, in a fixed order. */
export const HEALTH_TILES: { key: string; label: string }[] = [
  { key: 'SENT', label: 'Sent' },
  { key: 'PENDING', label: 'Waiting' },
  { key: 'SENDING', label: 'Sending' },
  { key: 'FAILED', label: 'Failed' },
  { key: 'SKIPPED_NOT_MAPPED', label: 'Not in a funnel rule' },
  { key: 'SKIPPED_TOO_OLD', label: 'Too old to send' },
];

// ------------------------------------------------------------------------------------------------
// Dates in the workspace time zone
// ------------------------------------------------------------------------------------------------

const offsetMs = (utcMs: number, timeZone: string): number => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(utcMs));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(utcMs / 1000) * 1000;
};

/** Midnight at the start of a calendar day (YYYY-MM-DD) in a time zone, as an epoch millisecond value. */
export const zonedDayStartMs = (ymd: string, timeZone: string): number | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return null;
  const naive = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  let zone = timeZone;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
  } catch {
    zone = 'UTC';
  }
  const first = naive - offsetMs(naive, zone);
  return naive - offsetMs(first, zone);
};

/** Filter bounds for a date range: start of the first day, and the last millisecond of the last day (inclusive). */
export const dateRangeBounds = (
  fromYmd: string,
  toYmd: string,
  timeZone: string,
): { from?: string; to?: string } => {
  const start = fromYmd ? zonedDayStartMs(fromYmd, timeZone) : null;
  const dayAfterEnd = toYmd ? zonedDayStartMs(addDays(toYmd, 1), timeZone) : null;
  return {
    from: start === null ? undefined : new Date(start).toISOString(),
    to: dayAfterEnd === null ? undefined : new Date(dayAfterEnd - 1).toISOString(),
  };
};

const addDays = (ymd: string, days: number): string => {
  const [year, month, day] = ymd.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
};

/** The overview's live and paused counts as one sentence, for the header of the section. */
export const connectionSummary = (overview: Pick<CapiOverview, 'liveConnections' | 'pausedConnections'>, total: number): string => {
  const parts = [`${total} ${total === 1 ? 'connection' : 'connections'}`];
  parts.push(`${overview.liveConnections} live`);
  if (overview.pausedConnections > 0) parts.push(`${overview.pausedConnections} paused`);
  return parts.join(' · ');
};
