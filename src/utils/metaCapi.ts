import type { MetaCapiSettingsView, MetaCapiStageView, MetaCapiTestResult } from '../services/metaCapi.api';

/** PO-71 Lead Quality (Conversions API): checks and wording for the Meta Ads settings section. */

export const KEY_MISSING_MESSAGE = 'Server setup incomplete — contact SEEAKK support.';

const DATASET_ID = /^\d{1,32}$/;
const TOKEN = /^[\x21-\x7e]+$/;
const TEST_EVENT_CODE = /^[A-Za-z0-9_-]{1,64}$/;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;

export const validateDatasetId = (value: string): string | null => {
  const text = value.trim();
  if (!text) return 'Enter the dataset ID.';
  if (!DATASET_ID.test(text)) return 'The dataset ID has digits only (up to 32).';
  return null;
};

/** Same limits as the backend (20 to 4,096 visible characters, no spaces). */
export const validateToken = (value: string): string | null => {
  const text = value.trim();
  if (!text) return 'Paste the access token.';
  if (text.length < 20) return 'This is too short for a Meta access token.';
  if (text.length > 4096) return 'This is too long for a Meta access token.';
  if (!TOKEN.test(text)) return 'The token cannot contain spaces or special characters.';
  return null;
};

export const validateTestEventCode = (value: string): string | null => {
  const text = value.trim();
  if (!text) return null;
  if (!TEST_EVENT_CODE.test(text)) return 'Use the code exactly as Events Manager shows it (letters and digits).';
  return null;
};

export const validateEventName = (value: string): string | null => {
  const text = value.trim();
  if (!text) return 'Enter an event name, or switch on "Don\'t send".';
  if (text.length > 100) return 'Use 100 characters or fewer.';
  if (CONTROL.test(text)) return 'Remove line breaks and tabs.';
  return null;
};

/** The name sent when a stage has no mapping: "Lost" for LOB stages, otherwise the stage's own name. */
export const defaultEventName = (stage: Pick<MetaCapiStageView, 'name' | 'isLOB'>, lobDefault: string): string =>
  stage.isLOB ? lobDefault : stage.name.trim();

export interface MappingRow {
  name: string;
  dontSend: boolean;
}

export const mappingRowsFrom = (view: Pick<MetaCapiSettingsView, 'stages' | 'defaultLobEventName'>): Record<string, MappingRow> =>
  Object.fromEntries(
    view.stages.map((stage) => [
      stage.id,
      {
        name: typeof stage.mapping === 'string' ? stage.mapping : defaultEventName(stage, view.defaultLobEventName),
        dontSend: stage.mapping === false,
      },
    ]),
  );

/**
 * The whole map is replaced on save. A name equal to the default is left out, so the stage keeps following its own
 * name (or "Lost") if it is renamed later. "Don't send" is stored as false.
 */
export const buildStageEventMap = (
  stages: MetaCapiStageView[],
  rows: Record<string, MappingRow>,
  lobDefault: string,
): Record<string, string | false> => {
  const map: Record<string, string | false> = {};
  for (const stage of stages) {
    const row = rows[stage.id];
    if (!row) continue;
    if (row.dontSend) {
      map[stage.id] = false;
      continue;
    }
    const name = row.name.trim();
    if (name && name !== defaultEventName(stage, lobDefault)) map[stage.id] = name;
  }
  return map;
};

export type MetaCapiState = 'active' | 'paused' | 'off';

export const metaCapiState = (view: Pick<MetaCapiSettingsView, 'enabled' | 'sendStatus'>): MetaCapiState => {
  if (!view.enabled) return 'off';
  return view.sendStatus === 'ACTIVE' ? 'active' : 'paused';
};

/** Plain message for a failed request. Only the server's own message is shown, never the request. */
export const describeMetaCapiError = (error: any): string => {
  const status = error?.response?.status;
  const data = error?.response?.data;
  if (status === 503 && data?.errorCode === 'META_CAPI_TOKEN_KEY_MISSING') return KEY_MISSING_MESSAGE;
  if (status === 403) return 'You do not have permission to change the Meta Ads settings.';
  if (status === 422 && data?.errors && typeof data.errors === 'object') {
    const first = Object.values(data.errors as Record<string, unknown>).flat().find((item) => typeof item === 'string');
    if (typeof first === 'string') return `Not saved: ${first}`;
  }
  if (status && status < 500 && typeof data?.message === 'string' && data.message) return data.message;
  if (!error?.response) return 'SEEAKK could not be reached. Check the connection and try again.';
  return 'Something went wrong on our side. Try again in a moment.';
};

export interface TestMessage {
  tone: 'success' | 'warning' | 'error' | 'info';
  title: string;
  detail: string | null;
}

export const TEST_UNVERIFIED_TITLE = "Can't verify read access — this is normal for Events Manager tokens.";
export const TEST_UNVERIFIED_DETAIL = 'Add a test event code to confirm sending.';
export const TEST_NOT_FOUND_TITLE = 'Meta did not find this dataset with this token. Check the dataset ID.';

const noLeadMessage = (result: MetaCapiTestResult): TestMessage[] =>
  result.testEvent && !result.testEvent.sent
    ? [
        {
          tone: 'warning',
          title: 'The test event was not sent.',
          detail: result.testEvent.error ? `Reason: ${result.testEvent.error}` : null,
        },
      ]
    : [];

export const describeTestResult = (result: MetaCapiTestResult): TestMessage[] => {
  const said = result.error ? `Meta said: ${result.error}` : null;
  const bySending = result.verifiedBy === 'test_event';

  if (bySending) {
    if (result.ok) {
      return [
        {
          tone: 'success',
          title: 'Test event sent. Sending works.',
          detail: 'Look for it under Test events in Meta Events Manager. It does not count as a real event.',
        },
      ];
    }
    const title =
      result.kind === 'auth'
        ? 'Meta refused the token for sending to this dataset.'
        : result.kind === 'not_found'
          ? TEST_NOT_FOUND_TITLE
          : result.kind === 'rate_limit'
            ? 'Meta is limiting requests right now. Try again in a few minutes.'
            : result.kind === 'transient'
              ? 'Meta could not be reached. Try again in a few minutes.'
              : 'Meta did not accept the test event.';
    return [{ tone: 'error', title, detail: said }];
  }

  if (result.kind === 'unverified') {
    return [{ tone: 'info', title: TEST_UNVERIFIED_TITLE, detail: TEST_UNVERIFIED_DETAIL }, ...noLeadMessage(result)];
  }
  if (!result.ok) {
    const title =
      result.kind === 'auth'
        ? 'Meta refused the token, or the token has no access to this dataset.'
        : result.kind === 'rate_limit'
          ? 'Meta is limiting requests right now. Try again in a few minutes.'
          : result.kind === 'transient'
            ? 'Meta could not be reached. Try again in a few minutes.'
            : TEST_NOT_FOUND_TITLE;
    return [{ tone: 'error', title, detail: said }, ...noLeadMessage(result)];
  }
  const messages: TestMessage[] = [
    {
      tone: 'success',
      title: result.datasetName ? `Connected to the dataset "${result.datasetName}".` : 'Connected to the dataset.',
      detail: 'Meta accepted the token.',
    },
  ];
  if (result.testEvent) {
    messages.push(
      result.testEvent.sent
        ? {
            tone: 'success',
            title: 'Test event sent.',
            detail: 'Look for it under Test events in Meta Events Manager. It does not count as a real event.',
          }
        : {
            tone: 'warning',
            title: 'The test event was not sent.',
            detail: result.testEvent.error ? `Reason: ${result.testEvent.error}` : null,
          },
    );
  }
  return messages;
};

export const formatInTimeZone = (value: string | null | undefined, timeZone: string, locale = 'en-IN'): string => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const options: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  };
  try {
    return new Intl.DateTimeFormat(locale, { ...options, timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat(locale, options).format(date);
  }
};

export const isFuture = (value: string | null | undefined, now = Date.now()): boolean =>
  Boolean(value) && new Date(value as string).getTime() > now;
