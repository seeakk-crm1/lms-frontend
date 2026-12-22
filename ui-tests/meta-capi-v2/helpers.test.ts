// Pure helpers of the PO-71 v2 Lead Quality section. No browser, no network.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canGoLive,
  capiErrorCode,
  copyTextFor,
  dateRangeBounds,
  describeCapiError,
  draftFromRule,
  emptyRuleDraft,
  eventStatusTone,
  goLiveChecklist,
  goLiveWarnings,
  leadLinkTarget,
  INITIAL_EVENT,
  isStageChoiceOn,
  netEventNames,
  RULE_TEMPLATES,
  ruleBodyFromDraft,
  slugifyEventName,
  stageUsage,
  toggleStageChoice,
  validateRuleDraft,
  validateRuleEventName,
  zonedDayStartMs,
} from '../../src/utils/metaCapiV2.ts';

const rule = (id: string, eventName: string, type: 'POSITIVE' | 'NEGATIVE', stages: [string, string | null][] = []) => ({
  id,
  connectionId: 'c1',
  eventName,
  type,
  stages: stages.map(([stageId, substageId]) => ({ stageId, stageName: stageId, substageId, substageName: substageId })),
  filters: { metaPageIds: [], metaFormIds: [], leadSourceIds: [] },
  updatedAt: '2026-12-22T00:00:00.000Z',
});

describe('event names', () => {
  it('accepts lowercase letters, digits and underscores of 3 to 50 characters', () => {
    assert.equal(validateRuleEventName('qualified_lead'), null);
    assert.equal(validateRuleEventName('abc'), null);
    assert.equal(validateRuleEventName('a'.repeat(50)), null);
    assert.equal(validateRuleEventName('  site_visit_2  '), null);
  });

  it('rejects empty, short, long, badly formed and reserved names', () => {
    assert.match(validateRuleEventName('') ?? '', /Enter an event name/);
    assert.match(validateRuleEventName('ab') ?? '', /at least 3/);
    assert.match(validateRuleEventName('a'.repeat(51)) ?? '', /50 characters or fewer/);
    assert.match(validateRuleEventName('Site Visit') ?? '', /lowercase letters/);
    assert.match(validateRuleEventName('site-visit') ?? '', /lowercase letters/);
    assert.match(validateRuleEventName('visit!') ?? '', /lowercase letters/);
    assert.match(validateRuleEventName(INITIAL_EVENT) ?? '', /sent automatically/);
  });

  it('rejects a name another rule already uses in the same connection', () => {
    assert.match(validateRuleEventName('site_visit', ['site_visit']) ?? '', /already uses/);
    assert.equal(validateRuleEventName('site_visit', ['converted']), null);
  });

  it('slugifies labels into valid names or an empty string', () => {
    assert.equal(slugifyEventName('Site visit!'), 'site_visit');
    assert.equal(slugifyEventName('  Quotation   sent  '), 'quotation_sent');
    assert.equal(slugifyEventName('Café Lead'), 'cafe_lead');
    assert.equal(slugifyEventName('ab'), '');
    assert.equal(slugifyEventName('!!!'), '');
    assert.equal(slugifyEventName('x'.repeat(80)).length, 50);
    assert.equal(validateRuleEventName(slugifyEventName('Converted deal')), null);
  });
});

describe('stage conflicts', () => {
  const rules = [rule('r1', 'qualified_lead', 'POSITIVE', [['s-qual', null]]), rule('r2', 'site_visit', 'POSITIVE', [['s-visit', 'sub-a']])];

  it('reports each stage already used by another rule, with that rule', () => {
    const usage = stageUsage(rules, null);
    assert.deepEqual(usage.get('s-qual'), { ruleId: 'r1', ruleName: 'qualified_lead' });
    assert.deepEqual(usage.get('s-visit'), { ruleId: 'r2', ruleName: 'site_visit' });
    assert.equal(usage.has('s-new'), false);
  });

  it('leaves out the rule being edited, so its own stages stay selectable', () => {
    const usage = stageUsage(rules, 'r1');
    assert.equal(usage.has('s-qual'), false);
    assert.equal(usage.has('s-visit'), true);
  });

  it('treats any substage of a used stage as used', () => {
    const usage = stageUsage([rule('r2', 'site_visit', 'POSITIVE', [['s-visit', 'sub-a']])], null);
    assert.equal(usage.has('s-visit'), true);
  });
});

describe('stage choices inside a rule', () => {
  it('ticking a whole stage replaces its substages', () => {
    let choices = toggleStageChoice([], 's1', 'a', true);
    choices = toggleStageChoice(choices, 's1', 'b', true);
    assert.equal(choices.length, 2);
    choices = toggleStageChoice(choices, 's1', null, true);
    assert.deepEqual(choices, [{ stageId: 's1', substageId: null }]);
  });

  it('ticking a substage replaces the whole-stage choice of that stage only', () => {
    let choices = toggleStageChoice([], 's1', null, true);
    choices = toggleStageChoice(choices, 's2', null, true);
    choices = toggleStageChoice(choices, 's1', 'a', true);
    assert.equal(isStageChoiceOn(choices, 's1', null), false);
    assert.equal(isStageChoiceOn(choices, 's1', 'a'), true);
    assert.equal(isStageChoiceOn(choices, 's2', null), true);
  });

  it('unticking a substage keeps its siblings, unticking the stage clears all of it', () => {
    let choices = toggleStageChoice([], 's1', 'a', true);
    choices = toggleStageChoice(choices, 's1', 'b', true);
    choices = toggleStageChoice(choices, 's1', 'a', false);
    assert.deepEqual(choices, [{ stageId: 's1', substageId: 'b' }]);
    choices = toggleStageChoice(choices, 's1', null, false);
    assert.deepEqual(choices, []);
  });

  it('does not duplicate a choice that is ticked twice', () => {
    const once = toggleStageChoice([], 's1', 'a', true);
    assert.deepEqual(toggleStageChoice(once, 's1', 'a', true), once);
  });
});

describe('net event names', () => {
  it('lists initial_lead, then positive rules, then negative rules, each in given order', () => {
    const names = netEventNames([
      { eventName: 'lost', type: 'NEGATIVE' },
      { eventName: 'qualified_lead', type: 'POSITIVE' },
      { eventName: 'converted', type: 'POSITIVE' },
      { eventName: 'not_interested', type: 'NEGATIVE' },
    ]);
    assert.deepEqual(names, ['initial_lead', 'qualified_lead', 'converted', 'lost', 'not_interested']);
  });

  it('is just initial_lead when there are no rules', () => {
    assert.deepEqual(netEventNames([]), ['initial_lead']);
  });

  it('copy text is one name per line in the same order', () => {
    const names = netEventNames([{ eventName: 'converted', type: 'POSITIVE' }]);
    assert.equal(copyTextFor(names), 'initial_lead\nconverted');
  });
});

describe('rule drafts', () => {
  it('turns a draft into the request body with trimmed name and de-duplicated filters', () => {
    const draft = {
      ...emptyRuleDraft(),
      eventName: ' converted ',
      type: 'POSITIVE' as const,
      stages: [{ stageId: 's1', substageId: null }],
      metaPageIds: ['p1', 'p1'],
      metaFormIds: ['f1'],
      leadSourceIds: [],
    };
    assert.deepEqual(ruleBodyFromDraft('c1', draft), {
      connectionId: 'c1',
      eventName: 'converted',
      type: 'POSITIVE',
      stages: [{ stageId: 's1', substageId: null }],
      filters: { metaPageIds: ['p1'], metaFormIds: ['f1'], leadSourceIds: [] },
    });
  });

  it('round-trips a saved rule into a draft', () => {
    const saved = rule('r9', 'quotation_sent', 'POSITIVE', [['s3', 'x']]);
    const draft = draftFromRule(saved);
    assert.equal(draft.id, 'r9');
    assert.deepEqual(draft.stages, [{ stageId: 's3', substageId: 'x' }]);
  });

  it('validates name and stages; the rule being edited may keep its own name', () => {
    const others = [rule('r1', 'converted', 'POSITIVE')];
    const empty = validateRuleDraft({ ...emptyRuleDraft(), eventName: 'converted' }, others);
    assert.match(empty.eventName ?? '', /already uses/);
    assert.match(empty.stages ?? '', /at least one stage/);

    const editing = validateRuleDraft(
      { ...emptyRuleDraft(), id: 'r1', eventName: 'converted', stages: [{ stageId: 's1', substageId: null }] },
      others,
    );
    assert.deepEqual(editing, {});
  });

  it('templates prefill a name and type only, and the names are valid', () => {
    for (const template of RULE_TEMPLATES) {
      assert.equal(validateRuleEventName(template.eventName), null, template.key);
    }
    assert.equal(RULE_TEMPLATES.find((item) => item.key === 'lost')?.type, 'NEGATIVE');
  });
});

describe('go-live checklist', () => {
  const ready = { tokenSet: true, datasetId: '1234567890123456', allPages: false, metaPageIds: ['p1'], ruleCount: 2 };

  it('passes when every item is true', () => {
    const items = goLiveChecklist(ready, { testSendOk: true, tokenKeyConfigured: true });
    assert.equal(canGoLive(items), true);
  });

  it('blocks when any single blocking item fails', () => {
    assert.equal(canGoLive(goLiveChecklist({ ...ready, tokenSet: false }, { testSendOk: true, tokenKeyConfigured: true })), false);
    assert.equal(canGoLive(goLiveChecklist({ ...ready, datasetId: null }, { testSendOk: true, tokenKeyConfigured: true })), false);
    assert.equal(canGoLive(goLiveChecklist({ ...ready, metaPageIds: [] }, { testSendOk: true, tokenKeyConfigured: true })), false);
    assert.equal(canGoLive(goLiveChecklist({ ...ready, ruleCount: 0 }, { testSendOk: true, tokenKeyConfigured: true })), false);
    assert.equal(canGoLive(goLiveChecklist(ready, { testSendOk: true, tokenKeyConfigured: false })), false);
  });

  it('does not block on a missing test event; it only warns (Go live anyway)', () => {
    const items = goLiveChecklist(ready, { testSendOk: false, tokenKeyConfigured: true });
    assert.equal(canGoLive(items), true);
    assert.deepEqual(goLiveWarnings(items).map((item) => item.key), ['testSend']);
    assert.deepEqual(goLiveWarnings(goLiveChecklist(ready, { testSendOk: true, tokenKeyConfigured: true })), []);
  });

  it('marks the test event as non-blocking and the others as required', () => {
    const items = goLiveChecklist(ready, { testSendOk: false, tokenKeyConfigured: true });
    assert.equal(items.find((item) => item.key === 'testSend')?.required, false);
    assert.equal(items.filter((item) => item.required).length, 5);
  });

  it('links an event-log lead to the Leads list with the existing drawer state', () => {
    assert.deepEqual(leadLinkTarget({ id: 'lead_1' }), { to: '/leads', state: { openLeadId: 'lead_1' } });
  });

  it('counts "All Pages" as covered pages', () => {
    const items = goLiveChecklist({ ...ready, allPages: true, metaPageIds: [] }, { testSendOk: true, tokenKeyConfigured: true });
    assert.equal(items.find((item) => item.key === 'pages')?.ok, true);
  });
});

describe('errors and labels', () => {
  const apiError = (status: number, data: unknown) => ({ response: { status, data } });

  it('maps the connection and rule error codes to plain text', () => {
    assert.match(describeCapiError(apiError(422, { errorCode: 'META_CAPI_DATASET_TAKEN' })), /already used by another connection/);
    assert.match(describeCapiError(apiError(422, { errorCode: 'META_CAPI_PAGE_TAKEN' })), /Meta Pages/);
    assert.match(describeCapiError(apiError(422, { errorCode: 'META_CAPI_ALL_PAGES_TAKEN' })), /All Pages/);
    assert.match(describeCapiError(apiError(409, { errorCode: 'META_CAPI_CONNECTION_BUSY' })), /being sent right now/);
    assert.match(describeCapiError(apiError(422, { errorCode: 'META_CAPI_RULE_LIMIT' })), /up to 20/);
  });

  it('shows the key-missing text for 503 and falls back to the server message', () => {
    assert.match(describeCapiError(apiError(503, { errorCode: 'META_CAPI_TOKEN_KEY_MISSING' })), /Server setup incomplete/);
    assert.equal(describeCapiError(apiError(400, { message: 'Bad request text' })), 'Bad request text');
  });

  it('never echoes a token that might be in the request', () => {
    const error = { config: { data: '{"token":"EAAB-secret-token-value-123456"}' }, response: { status: 500, data: {} } };
    assert.equal(JSON.stringify(describeCapiError(error)).includes('secret'), false);
  });

  it('reads the error code only when it is a string', () => {
    assert.equal(capiErrorCode(apiError(409, { errorCode: 'META_CAPI_CONNECTION_BUSY' })), 'META_CAPI_CONNECTION_BUSY');
    assert.equal(capiErrorCode(apiError(500, {})), null);
  });

  it('gives the right tone to each event status', () => {
    assert.equal(eventStatusTone('SENT'), 'ok');
    assert.equal(eventStatusTone('FAILED'), 'bad');
    assert.equal(eventStatusTone('PENDING'), 'warn');
    assert.equal(eventStatusTone('SKIPPED_NOT_MAPPED'), 'neutral');
  });
});

describe('workspace time zone bounds', () => {
  it('finds midnight of a day in a named zone', () => {
    // 2026-12-22 00:00 in Asia/Kolkata (UTC+05:30) is 2026-12-21 18:30 UTC.
    assert.equal(new Date(zonedDayStartMs('2026-12-22', 'Asia/Kolkata') as number).toISOString(), '2026-12-21T18:30:00.000Z');
    assert.equal(new Date(zonedDayStartMs('2026-12-22', 'UTC') as number).toISOString(), '2026-12-22T00:00:00.000Z');
    assert.equal(zonedDayStartMs('22/12/2026', 'UTC'), null);
  });

  it('covers the whole last day inclusively', () => {
    const bounds = dateRangeBounds('2026-12-01', '2026-12-03', 'Asia/Kolkata');
    assert.equal(bounds.from, '2026-11-30T18:30:00.000Z');
    assert.equal(bounds.to, '2026-12-03T18:29:59.999Z');
  });

  it('leaves an open side undefined', () => {
    assert.deepEqual(dateRangeBounds('', '', 'UTC'), { from: undefined, to: undefined });
  });

  it('falls back to UTC for an unknown zone name', () => {
    assert.equal(new Date(zonedDayStartMs('2026-12-22', 'Not/AZone') as number).toISOString(), '2026-12-22T00:00:00.000Z');
  });
});
