// Dev-only mock of the PO-71 v2 Conversions API, used by the preview page and the browser checks.
// It answers the axios instance of the app through a custom adapter, so no request leaves the browser.
// All data is invented ("Sample Page", dataset 1234567890123456). No real Meta or SEEAKK backend is contacted.
import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

type Json = Record<string, any>;

export interface MockOptions {
  /** off | tabs (default) | paused | empty-rules | keymissing | stale | busy | error | slow | no-events */
  scenario: string;
  /** ok | auth | unverified | no-lead (the result of test connection and test send) */
  test: string;
}

const readOptions = (): MockOptions => {
  const params = new URLSearchParams(window.location.search);
  return { scenario: params.get('scenario') ?? 'tabs', test: params.get('test') ?? 'ok' };
};

const PAGES = [
  { metaPageId: '1000000000000001', pageName: 'Sample Page A' },
  { metaPageId: '1000000000000002', pageName: 'Sample Page B' },
  { metaPageId: '1000000000000003', pageName: 'Sample Page C' },
];

const STAGES = [
  { id: 'st-new', name: 'New', isLOB: false, isClosed: false, order: 1, substages: [] },
  {
    id: 'st-contacted',
    name: 'Contacted',
    isLOB: false,
    isClosed: false,
    order: 2,
    substages: [
      { id: 'sub-call', name: 'Call back' },
      { id: 'sub-meet', name: 'Meeting set' },
    ],
  },
  { id: 'st-visit', name: 'Site visit', isLOB: false, isClosed: false, order: 3, substages: [] },
  { id: 'st-quote', name: 'Quotation sent', isLOB: false, isClosed: false, order: 4, substages: [] },
  { id: 'st-won', name: 'Closed won', isLOB: false, isClosed: true, order: 5, substages: [] },
  { id: 'st-lost', name: 'Lost', isLOB: true, isClosed: false, order: 6, substages: [] },
];

const emptyFilters = () => ({ metaPageIds: [], metaFormIds: [], leadSourceIds: [] });

const stageName = (stageId: string) => STAGES.find((stage) => stage.id === stageId)?.name ?? stageId;

const makeState = (scenario: string) => {
  const connections: Json[] = [];
  const rules: Record<string, Json[]> = {};
  if (scenario !== 'off') {
    connections.push({
      id: 'conn-1',
      name: 'Main dataset',
      datasetId: '1234567890123456',
      tokenSet: true,
      tokenUpdatedAt: '2026-12-20T09:30:00.000Z',
      allPages: false,
      metaPageIds: ['1000000000000001'],
      enabled: scenario !== 'empty-rules' && scenario !== 'ready',
      enabledAt: '2026-12-21T10:00:00.000Z',
      sendStatus: scenario === 'paused' ? 'PAUSED_AUTH' : 'ACTIVE',
      pausedAt: scenario === 'paused' ? '2026-12-22T04:10:00.000Z' : null,
      rateLimitedUntil: null,
      lastSuccessAt: scenario === 'paused' ? '2026-12-21T18:00:00.000Z' : '2026-12-22T06:00:00.000Z',
      lastError: scenario === 'paused' ? 'Meta refused the token for this dataset.' : null,
      ruleCount: scenario === 'empty-rules' ? 0 : 3,
      updatedAt: '2026-12-22T06:00:00.000Z',
    });
    connections.push({
      id: 'conn-2',
      name: 'Second dataset',
      datasetId: '9876543210987654',
      tokenSet: true,
      tokenUpdatedAt: '2026-12-19T08:00:00.000Z',
      allPages: false,
      metaPageIds: ['1000000000000002'],
      enabled: false,
      enabledAt: null,
      sendStatus: 'ACTIVE',
      pausedAt: null,
      rateLimitedUntil: null,
      lastSuccessAt: null,
      lastError: null,
      ruleCount: 0,
      updatedAt: '2026-12-19T08:00:00.000Z',
    });
    rules['conn-1'] =
      scenario === 'empty-rules'
        ? []
        : [
            {
              id: 'rule-1',
              connectionId: 'conn-1',
              eventName: 'qualified_lead',
              type: 'POSITIVE',
              stages: [{ stageId: 'st-contacted', stageName: 'Contacted', substageId: 'sub-meet', substageName: 'Meeting set' }],
              filters: emptyFilters(),
              updatedAt: '2026-12-21T10:00:00.000Z',
            },
            {
              id: 'rule-2',
              connectionId: 'conn-1',
              eventName: 'site_visit',
              type: 'POSITIVE',
              stages: [{ stageId: 'st-visit', stageName: 'Site visit', substageId: null, substageName: null }],
              filters: { metaPageIds: ['1000000000000001'], metaFormIds: ['2000000000000001'], leadSourceIds: [] },
              updatedAt: '2026-12-21T10:00:00.000Z',
            },
            {
              id: 'rule-3',
              connectionId: 'conn-1',
              eventName: 'lost',
              type: 'NEGATIVE',
              stages: [{ stageId: 'st-lost', stageName: 'Lost', substageId: null, substageName: null }],
              filters: emptyFilters(),
              updatedAt: '2026-12-21T10:00:00.000Z',
            },
          ];
    rules['conn-2'] = [];
  }
  return { connections, rules, nextId: 10 };
};

const sampleEvents = (count: number, scenario: string) =>
  Array.from({ length: count }, (_, index) => {
    const statuses = ['SENT', 'SENT', 'FAILED', 'PENDING', 'SKIPPED_NOT_MAPPED', 'SKIPPED_TOO_OLD'];
    const status = scenario === 'no-events' ? 'SENT' : statuses[index % statuses.length];
    const visible = index % 4 !== 3;
    return {
      id: `evt-${index + 1}`,
      connectionId: 'conn-1',
      connectionName: 'Main dataset',
      metaLeadId: `11111111${String(1000 + index)}`,
      eventName: index % 3 === 0 ? 'qualified_lead' : index % 3 === 1 ? 'site_visit' : 'initial_lead',
      status,
      attempts: status === 'FAILED' ? 3 : 1,
      eventTime: new Date(Date.UTC(2026, 11, 22, 6, index)).toISOString(),
      sentAt: status === 'SENT' ? new Date(Date.UTC(2026, 11, 22, 6, index, 5)).toISOString() : null,
      traceId: status === 'SENT' ? `trace-sample-${index + 1}` : null,
      eventsReceived: status === 'SENT' ? 1 : null,
      skipReason: status === 'SKIPPED_NOT_MAPPED' ? 'No funnel rule for this stage' : null,
      lastError: status === 'FAILED' ? 'Meta did not accept the event. Sample error text.' : null,
      leadVisible: visible,
      lead: visible ? { id: `lead-${index + 1}`, name: `Sample Lead ${index + 1}` } : null,
    };
  });

const overviewFor = (state: ReturnType<typeof makeState>, scenario: string) => {
  const live = state.connections.filter((item) => item.enabled && item.sendStatus === 'ACTIVE').length;
  const paused = state.connections.filter((item) => item.enabled && item.sendStatus !== 'ACTIVE').length;
  return {
    configured: state.connections.some((item) => item.datasetId && item.tokenSet),
    liveConnections: live,
    pausedConnections: paused,
    senderEnabled: scenario !== 'sender-off',
    tokenKeyConfigured: scenario !== 'keymissing',
    countsLast30Days: { PENDING: 2, SENDING: 0, SENT: 128, FAILED: scenario === 'paused' ? 7 : 3, SKIPPED_TOO_OLD: 1, SKIPPED_NOT_MAPPED: 14 },
    lastSuccessAt: '2026-12-22T06:00:00.000Z',
    lastError: scenario === 'paused' ? 'Meta refused the token for this dataset.' : null,
    connections: state.connections.map((item) => ({
      id: item.id,
      name: item.name,
      enabled: item.enabled,
      sendStatus: item.sendStatus,
      allPages: item.allPages,
      pageCount: item.metaPageIds.length,
      ruleCount: item.ruleCount,
      lastSuccessAt: item.lastSuccessAt,
      lastError: item.lastError,
    })),
  };
};

const testResultFor = (mode: string) => {
  if (mode === 'auth') {
    return { ok: false, kind: 'auth', verifiedBy: 'test_event', datasetName: null, error: 'Sample token has no access to this dataset.', traceId: null, testEvent: { sent: false, error: 'Sample token has no access to this dataset.' } };
  }
  if (mode === 'unverified') {
    return { ok: false, kind: 'unverified', verifiedBy: 'read', datasetName: null, error: null, traceId: null };
  }
  return { ok: true, kind: 'ok', verifiedBy: 'read', datasetName: 'Sample dataset', error: null, traceId: 'trace-connection-1', testEvent: { sent: false, error: null } };
};

const apiError = (config: InternalAxiosRequestConfig, status: number, body: Json) => {
  const response: AxiosResponse = { data: body, status, statusText: 'Error', headers: {}, config };
  return new AxiosError(body.message ?? 'Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, response);
};

const ok = (config: InternalAxiosRequestConfig, data: unknown): AxiosResponse => ({
  data: { success: true, data },
  status: 200,
  statusText: 'OK',
  headers: {},
  config,
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Installs the adapter on the app's axios instance. Call once, before the app renders. */
export const installMockCapi = (api: { defaults: { adapter?: unknown } }) => {
  const options = readOptions();
  const state = makeState(options.scenario);

  api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const method = (config.method ?? 'get').toUpperCase();
    const path = (config.url ?? '').split('?')[0].replace(/^\/?/, '/');
    const body: Json = typeof config.data === 'string' && config.data ? JSON.parse(config.data) : (config.data ?? {});
    const params: Json = (config.params ?? {}) as Json;
    await wait(options.scenario === 'slow' && path.endsWith('/connections') && method === 'GET' ? 60_000 : 120);

    const base = '/integrations/meta/capi';
    if (!path.startsWith(base)) return Promise.reject(apiError(config, 404, { message: 'Not mocked' }));
    const route = path.slice(base.length);

    if (method === 'GET' && route === '/overview') return ok(config, overviewFor(state, options.scenario));
    if (method === 'GET' && route === '/options') {
      return ok(config, { initialEvent: 'initial_lead', stages: STAGES, leadSources: [{ id: 'ls-meta', name: 'Meta Instant Form' }, { id: 'ls-web', name: 'Website' }], metaPages: PAGES, metaForms: [{ metaFormId: '2000000000000001', formName: 'Sample Form One', metaPageId: '1000000000000001' }, { metaFormId: '2000000000000002', formName: 'Sample Form Two', metaPageId: '1000000000000002' }] });
    }
    if (method === 'GET' && route === '/connections') {
      if (options.scenario === 'error') return Promise.reject(apiError(config, 500, { message: 'Sample server error.' }));
      return ok(config, { connections: state.connections });
    }
    if (method === 'POST' && route === '/connections') {
      if (options.scenario === 'keymissing') return Promise.reject(apiError(config, 503, { success: false, errorCode: 'META_CAPI_TOKEN_KEY_MISSING', message: 'key' }));
      // A page that was open before the v2 switch: the server answers with the refresh message (409).
      if (options.scenario === 'stale') return Promise.reject(apiError(config, 409, { success: false, errorCode: 'META_CAPI_LEGACY_SETTINGS', message: 'This page was updated — please refresh.' }));
      if (body.datasetId === '5555555555555555') return Promise.reject(apiError(config, 422, { success: false, errorCode: 'META_CAPI_DATASET_TAKEN', message: 'taken' }));
      const claimed = state.connections.flatMap((item) => item.metaPageIds);
      if (body.allPages && state.connections.some((item) => item.allPages)) return Promise.reject(apiError(config, 422, { success: false, errorCode: 'META_CAPI_ALL_PAGES_TAKEN', message: 'all' }));
      if ((body.metaPageIds ?? []).some((id: string) => claimed.includes(id))) return Promise.reject(apiError(config, 422, { success: false, errorCode: 'META_CAPI_PAGE_TAKEN', message: 'page' }));
      const id = `conn-${state.nextId++}`;
      const created = { id, name: body.name, datasetId: body.datasetId, tokenSet: Boolean(body.token), tokenUpdatedAt: body.token ? new Date().toISOString() : null, allPages: Boolean(body.allPages), metaPageIds: body.allPages ? [] : (body.metaPageIds ?? []), enabled: false, enabledAt: null, sendStatus: 'ACTIVE', pausedAt: null, rateLimitedUntil: null, lastSuccessAt: null, lastError: null, ruleCount: 0, updatedAt: new Date().toISOString() };
      state.connections.push(created);
      state.rules[id] = [];
      return ok(config, created);
    }

    const connMatch = /^\/connections\/([^/]+)(\/(enable|disable|resume|test))?$/.exec(route);
    if (connMatch) {
      const conn = state.connections.find((item) => item.id === connMatch[1]);
      if (!conn) return Promise.reject(apiError(config, 404, { success: false, errorCode: 'META_CAPI_NOT_FOUND', message: 'nf' }));
      const action = connMatch[3];
      if (!action && method === 'PUT') {
        if (body.clearToken) conn.tokenSet = false;
        if (body.token) { conn.tokenSet = true; conn.tokenUpdatedAt = new Date().toISOString(); }
        if (body.name) conn.name = body.name;
        if (body.datasetId) conn.datasetId = body.datasetId;
        conn.updatedAt = new Date().toISOString();
        return ok(config, conn);
      }
      if (!action && method === 'DELETE') {
        if (options.scenario === 'busy') return Promise.reject(apiError(config, 409, { success: false, errorCode: 'META_CAPI_CONNECTION_BUSY', message: 'busy' }));
        state.connections.splice(state.connections.indexOf(conn), 1);
        return ok(config, { deleted: true });
      }
      if (action === 'enable') {
        if (options.scenario === 'keymissing') return Promise.reject(apiError(config, 503, { success: false, errorCode: 'META_CAPI_TOKEN_KEY_MISSING', message: 'key' }));
        if ((state.rules[conn.id] ?? []).length === 0) return Promise.reject(apiError(config, 422, { success: false, errorCode: 'META_CAPI_SETTINGS_INCOMPLETE', message: 'incomplete' }));
        conn.enabled = true; conn.enabledAt = new Date().toISOString(); conn.sendStatus = 'ACTIVE';
        return ok(config, conn);
      }
      if (action === 'disable') { conn.enabled = false; return ok(config, conn); }
      if (action === 'resume') { conn.sendStatus = 'ACTIVE'; conn.pausedAt = null; return ok(config, conn); }
      if (action === 'test') return ok(config, testResultFor(options.test));
    }

    if (route === '/rules' && method === 'GET') return ok(config, { rules: state.rules[params.connectionId] ?? [] });
    if (route === '/rules' && method === 'POST') {
      const list = state.rules[body.connectionId] ?? [];
      if (list.length >= 20) return Promise.reject(apiError(config, 422, { success: false, errorCode: 'META_CAPI_RULE_LIMIT', message: 'limit' }));
      if (list.some((rule) => rule.eventName === body.eventName)) return Promise.reject(apiError(config, 422, { success: false, errorCode: 'META_CAPI_EVENT_NAME_TAKEN', message: 'taken' }));
      const usedStages = list.flatMap((rule) => rule.stages.map((stage: Json) => stage.stageId));
      if (body.stages.some((stage: Json) => usedStages.includes(stage.stageId))) return Promise.reject(apiError(config, 422, { success: false, errorCode: 'META_CAPI_STAGE_TAKEN', message: 'stage' }));
      const created = { id: `rule-${state.nextId++}`, connectionId: body.connectionId, eventName: body.eventName, type: body.type, stages: body.stages.map((stage: Json) => ({ stageId: stage.stageId, stageName: stageName(stage.stageId), substageId: stage.substageId, substageName: null })), filters: body.filters, updatedAt: new Date().toISOString() };
      list.push(created);
      state.rules[body.connectionId] = list;
      const owner = state.connections.find((item) => item.id === body.connectionId);
      if (owner) owner.ruleCount = list.length;
      return ok(config, created);
    }
    const ruleMatch = /^\/rules\/([^/]+)$/.exec(route);
    if (ruleMatch) {
      for (const [connId, list] of Object.entries(state.rules)) {
        const index = list.findIndex((rule) => rule.id === ruleMatch[1]);
        if (index < 0) continue;
        if (method === 'DELETE') {
          list.splice(index, 1);
          const owner = state.connections.find((item) => item.id === connId);
          if (owner) owner.ruleCount = list.length;
          return ok(config, { deleted: true });
        }
        const updated = { ...list[index], eventName: body.eventName, type: body.type, filters: body.filters, stages: body.stages.map((stage: Json) => ({ stageId: stage.stageId, stageName: stageName(stage.stageId), substageId: stage.substageId, substageName: null })) };
        list[index] = updated;
        return ok(config, updated);
      }
    }
    if (route === '/test-send' && method === 'POST') {
      if (options.test === 'no-lead') return Promise.reject(apiError(config, 422, { success: false, errorCode: 'META_CAPI_NO_TEST_LEAD', message: 'no lead' }));
      if (options.test === 'auth') return ok(config, { ok: false, kind: 'auth', eventName: body.eventName, eventsReceived: null, traceId: null, error: 'Sample token has no access to this dataset.', metaLeadId: null });
      return ok(config, { ok: true, kind: 'ok', eventName: body.eventName, eventsReceived: 1, traceId: 'trace-send-1', error: null, metaLeadId: '1111111111111111' });
    }
    if (route === '/events' && method === 'GET') {
      const items = sampleEvents(options.scenario === 'no-events' ? 0 : 30, options.scenario).filter((item) => (params.status ? item.status === params.status : true) && (params.connectionId ? item.connectionId === params.connectionId : true));
      const page = Number(params.page ?? 1);
      const pageSize = Number(params.pageSize ?? 25);
      return ok(config, { items: items.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: items.length });
    }
    if (route === '/events/retry-failed' && method === 'POST') return ok(config, { requeued: 3 });

    return Promise.reject(apiError(config, 404, { success: false, errorCode: 'META_CAPI_NOT_FOUND', message: 'Not mocked' }));
  };
};
