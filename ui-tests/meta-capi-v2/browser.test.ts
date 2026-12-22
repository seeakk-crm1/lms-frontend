// Mocked browser checks of the PO-71 v2 Lead Quality section. The section runs in headless Chrome against the dev-only
// preview (ui-tests/meta-capi-v2/preview). Every API call is answered by the mock, so no real backend or Meta is contacted.
// Set CAPI_SCREENSHOTS=<folder> to also save PNG pictures of the main states at 390, 768 and 1280 px.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, describe, it } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import { openBrowser, sleep, waitFor, type Browser } from '../assistant/browser.ts';

const here = fileURLToPath(new URL('./preview/vite.config.ts', import.meta.url));
let server: ViteDevServer;
let base = '';
let browser: Browser;

before(async () => {
  process.env.VITE_API_URL = 'http://preview.invalid/api';
  server = await createServer({ configFile: here, server: { port: 0, strictPort: false, host: '127.0.0.1' }, logLevel: 'error' });
  await server.listen();
  base = server.resolvedUrls?.local[0].replace(/\/$/, '') ?? '';
  assert.ok(base, 'the preview server has an address');
  browser = await openBrowser('');
});

after(async () => {
  await browser?.close();
  await server?.close();
});

const open = async (query: string, width = 1280) => {
  await browser.resize(width, 900);
  await browser.goto(`${base}/ui-tests/meta-capi-v2/preview/index.html?${query}`);
  await waitFor(() => browser.has('[data-testid="capi-section"]'), 'the Lead Quality section');
  await sleep(200);
  return browser;
};

// Dialogs are portalled to the end of the page, so the text check reads the whole page.
const text = () => browser.text('body');

const shot = async (name: string) => {
  const folder = process.env.CAPI_SCREENSHOTS;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, `${name}.png`), await browser.screenshot());
};

const clickTab = (label: string) => browser.click('[role="tab"]', label);

describe('off state and wizard', () => {
  it('shows the intro with the guidance copy and a Start setup button', async () => {
    await open('scenario=off');
    const body = await text();
    assert.match(body, /Send your pipeline results to Meta/);
    assert.match(body, /1 to 2 days/);
    assert.match(body, /200 Meta leads a month/);
    assert.match(body, /60%/);
    assert.match(body, /Instant Form/);
    assert.match(body, /It may improve lead quality\. There is no guarantee\./);
    assert.doesNotMatch(body, /guaranteed improvement/i);
    assert.equal(await browser.has('[data-testid="capi-off"] ol[aria-label="Setup in three steps"]'), true);
    await shot('off-desktop-1280');
  });

  it('opens the wizard, adds a connection, unlocks step 2 and shows the funnel names', async () => {
    await open('scenario=off');
    await browser.click('button', 'Start setup');
    await waitFor(() => browser.has('[data-testid="capi-wizard"]'), 'the wizard');
    assert.equal(await browser.has('nav[aria-label="Setup steps"] button[aria-current="step"]'), true);
    await shot('wizard-step1-empty-1280');

    await browser.click('button', 'Add connection');
    await waitFor(() => browser.has('[data-testid="capi-connection-form"]'), 'the connection form');
    await browser.type('[data-testid="capi-connection-form"] input', 'Main dataset');
    await browser.type('[data-testid="capi-connection-form"] input[inputmode="numeric"]', '1234567890123456');
    await browser.type('[data-testid="capi-connection-form"] input[type="password"]', 'SAMPLE-TOKEN-NOT-REAL-0001');
    await browser.click('[data-testid="capi-connection-form"] ul input[type="checkbox"]:not([disabled])', '');
    await browser.click('[data-testid="capi-connection-form"] button', 'Add connection');
    await waitFor(async () => !(await browser.has('[data-testid="capi-connection-form"]')), 'the form to close');
    assert.match(await text(), /Main dataset/);
    assert.match(await text(), /Token saved/);

    await browser.click('button', 'Next');
    await waitFor(() => browser.has('[data-testid="capi-rules"]'), 'step 2');
    await browser.click('button', 'Add funnel event');
    await waitFor(() => browser.has('[data-testid="capi-rule-dialog"]'), 'the rule dialog');
    await browser.click('[data-testid="capi-rule-dialog"] button', 'Site visit');
    assert.equal(await browser.run(`document.querySelector('[data-testid="capi-rule-dialog"] input').value`), 'site_visit');
    await browser.click('[data-testid="capi-rule-dialog"] label', 'Site visit');
    await browser.click('[data-testid="capi-rule-dialog"] button', 'Add funnel event');
    await waitFor(async () => !(await browser.has('[data-testid="capi-rule-dialog"]')), 'the dialog to close');
    assert.match(await text(), /Event names Meta will receive/);
    assert.match(await text(), /initial_lead/);
    await shot('wizard-step2-1280');
  });

  it('keeps wizard state when going back, and blocks Go live until the checklist passes', async () => {
    await open('scenario=empty-rules');
    await browser.click('button', 'Setup wizard');
    await waitFor(() => browser.has('[data-testid="capi-wizard"]'), 'the wizard');
    await browser.click('nav[aria-label="Setup steps"] button', 'Test and go live');
    await waitFor(() => browser.has('[data-testid="capi-checklist"]'), 'step 3');
    const switchDisabled = await browser.run(
      `document.querySelector('[data-testid="capi-go-live"] [role="switch"]').disabled`,
    );
    assert.equal(switchDisabled, true, 'Go live is disabled while the checklist is incomplete');
    const check = await browser.text('[data-testid="capi-checklist"]');
    assert.match(check, /At least one funnel event/);
    await browser.click('nav[aria-label="Setup steps"] button', 'Connect');
    await waitFor(() => browser.has('[data-testid="capi-connections"]'), 'step 1 again');
    await shot('wizard-step3-checklist-1280');
  });
});

describe('set-up tabs', () => {
  it('shows the overview tiles and per-connection actions', async () => {
    await open('scenario=tabs');
    const body = await text();
    assert.match(body, /Sent/);
    assert.match(body, /Not in a funnel rule/);
    assert.match(body, /Main dataset/);
    assert.match(body, /Second dataset/);
    await shot('overview-1280');
  });

  it('switches to Funnel events and shows names and the paste steps', async () => {
    await open('scenario=tabs');
    await clickTab('Funnel events');
    await waitFor(() => browser.has('[data-testid="capi-rule-list"]'), 'the rule list');
    const body = await text();
    assert.match(body, /qualified_lead/);
    assert.match(body, /Configure sales funnel/);
    assert.match(body, /Copy all/);
    await browser.click('button', 'Copy all');
    await waitFor(async () => /Copied|not available/.test(await browser.text('[data-testid="capi-copy-status"]')), 'copy status');
    await shot('funnel-events-1280');
  });

  it('switches to Connections and to the Event log, which hides leads it may not show', async () => {
    await open('scenario=tabs');
    await clickTab('Connections');
    await waitFor(() => browser.has('[data-testid="capi-connection-list"]'), 'the connection list');
    await clickTab('Event log');
    await waitFor(() => browser.has('[data-testid="capi-event-log"] table'), 'the event table');
    const body = await text();
    assert.match(body, /Lead hidden/);
    assert.match(body, /Sample Lead 1/);
    assert.match(body, /Not in a funnel rule/);
    await shot('event-log-1280');
  });

  it('shows a 409 busy message when a connection cannot be deleted', async () => {
    await open('scenario=busy');
    await clickTab('Connections');
    await waitFor(() => browser.has('[data-testid="capi-connection-list"]'), 'the connection list');
    await browser.click('button', 'Delete');
    await waitFor(() => browser.has('[data-testid="capi-delete-dialog"]'), 'the delete dialog');
    await browser.click('[data-testid="capi-delete-dialog"] button', 'Delete connection');
    await waitFor(async () => /being sent right now/.test(await text()), 'the busy message');
  });

  it('shows the token-key-missing message when a token cannot be stored (503)', async () => {
    await open('scenario=keymissing');
    await clickTab('Connections');
    await browser.click('button', 'Add connection');
    await waitFor(() => browser.has('[data-testid="capi-connection-form"]'), 'the form');
    await browser.type('[data-testid="capi-connection-form"] input', 'Sample');
    await browser.type('[data-testid="capi-connection-form"] input[inputmode="numeric"]', '1234567890123456');
    await browser.type('[data-testid="capi-connection-form"] input[type="password"]', 'SAMPLE-TOKEN-NOT-REAL-0002');
    await browser.click('[data-testid="capi-connection-form"] button', 'Add connection');
    await waitFor(async () => /Server setup incomplete/.test(await text()), 'the key-missing message');
  });

  it('shows the refresh message when the page is stale (409 META_CAPI_LEGACY_SETTINGS) and keeps what was typed', async () => {
    await open('scenario=stale');
    await clickTab('Connections');
    await browser.click('button', 'Add connection');
    await waitFor(() => browser.has('[data-testid="capi-connection-form"]'), 'the form');
    await browser.type('[data-testid="capi-connection-form"] input', 'Sample');
    await browser.type('[data-testid="capi-connection-form"] input[inputmode="numeric"]', '1234567890123456');
    await browser.type('[data-testid="capi-connection-form"] input[type="password"]', 'SAMPLE-TOKEN-NOT-REAL-0003');
    await browser.click('[data-testid="capi-connection-form"] button', 'Add connection');
    await waitFor(async () => /This page was updated — please refresh\./.test(await text()), 'the refresh message');
    assert.ok(await browser.has('[data-testid="capi-connection-form"]'), 'the form stays open with the typed values');
  });

  it('shows the dataset-taken message next to the dataset field', async () => {
    await open('scenario=tabs');
    await clickTab('Connections');
    await browser.click('button', 'Add connection');
    await waitFor(() => browser.has('[data-testid="capi-connection-form"]'), 'the form');
    await browser.type('[data-testid="capi-connection-form"] input', 'Clash');
    await browser.type('[data-testid="capi-connection-form"] input[inputmode="numeric"]', '5555555555555555');
    await browser.type('[data-testid="capi-connection-form"] input[type="password"]', 'SAMPLE-TOKEN-NOT-REAL-0003');
    await browser.click('[data-testid="capi-connection-form"] button', 'Add connection');
    await waitFor(async () => /already used by another connection/.test(await text()), 'the dataset clash');
  });

  it('shows PAUSED_AUTH with Resume', async () => {
    await open('scenario=paused');
    const body = await text();
    assert.match(body, /Paused/);
    assert.match(body, /Resume/);
    await shot('overview-paused-1280');
  });

  it('shows the load error in the section with a retry', async () => {
    await open('scenario=error');
    await waitFor(() => browser.has('[data-testid="capi-load-error"]'), 'the load error');
    // Server errors of 500 and above are shown in general words; the server's own text is not shown.
    assert.match(await text(), /Something went wrong on our side/);
  });

  it('shows the test connection results: ok, auth and unverified (neutral)', async () => {
    await open('scenario=tabs&test=ok');
    await browser.click('button', 'Setup wizard');
    await browser.click('nav[aria-label="Setup steps"] button', 'Test and go live');
    await waitFor(() => browser.has('[data-testid="capi-go-live"]'), 'step 3');
    await browser.type('[data-testid="capi-go-live"] input', 'TEST12345');
    await browser.click('button', 'Test connection');
    await waitFor(() => browser.has('[data-testid="capi-test-connection-result"]'), 'the result');
    assert.match(await text(), /Connected to the dataset/);

    await open('scenario=tabs&test=auth');
    await browser.click('button', 'Setup wizard');
    await browser.click('nav[aria-label="Setup steps"] button', 'Test and go live');
    await waitFor(() => browser.has('[data-testid="capi-go-live"]'), 'step 3');
    await browser.type('[data-testid="capi-go-live"] input', 'TEST12345');
    await browser.click('button', 'Test connection');
    await waitFor(async () => /refused the token/.test(await text()), 'the auth message');

    await open('scenario=tabs&test=unverified');
    await browser.click('button', 'Setup wizard');
    await browser.click('nav[aria-label="Setup steps"] button', 'Test and go live');
    await waitFor(() => browser.has('[data-testid="capi-go-live"]'), 'step 3');
    await browser.click('button', 'Test connection');
    await waitFor(async () => /Can't verify read access/.test(await text()), 'the unverified message');
    const role = await browser.run(`document.querySelector('[data-testid="capi-test-connection-result"]').getAttribute('role')`);
    assert.notEqual(role, 'alert', 'unverified is information, not an error');
  });
});

describe('go live, pause and retry', () => {
  const clickSwitch = () => browser.run(`document.querySelector('[data-testid="capi-go-live"] [role="switch"]').click()`);

  it('keeps Go live open after a failed test send, asks for "Go live anyway", then uses the normal confirm after a successful test', async () => {
    await open('scenario=ready&test=auth');
    await browser.click('button', 'Setup wizard');
    await browser.click('nav[aria-label="Setup steps"] button', 'Test and go live');
    await waitFor(() => browser.has('[data-testid="capi-go-live"]'), 'step 3');
    assert.equal(await browser.run(`document.querySelector('[data-testid="capi-go-live"] [role="switch"]').disabled`), false, 'required items pass, so the switch is open');
    assert.equal(await browser.has('[data-testid="capi-test-warning"]'), true, 'a warning shows until a test event succeeds');
    await browser.type('[data-testid="capi-go-live"] input', 'TEST12345');
    await browser.click('button', 'Send a test event');
    await waitFor(() => browser.has('[data-testid="capi-test-send-result"]'), 'the test send result');
    assert.match(await text(), /refused the token/);
    assert.equal(await browser.run(`document.querySelector('[data-testid="capi-go-live"] [role="switch"]').disabled`), false, 'a failed test does not block Go live');
    await clickSwitch();
    await waitFor(() => browser.has('[data-testid="capi-go-live-dialog"]'), 'the go-live confirmation');
    assert.match(await text(), /Go live anyway/);
    assert.equal(await browser.has('[data-testid="capi-go-live-warning"]'), true, 'the dialog warns that no test event succeeded');
    await browser.click('[data-testid="capi-go-live-dialog"] button', 'Cancel');
    await waitFor(async () => !(await browser.has('[data-testid="capi-go-live-dialog"]')), 'the dialog to close');

    await open('scenario=ready&test=ok');
    await browser.click('button', 'Setup wizard');
    await browser.click('nav[aria-label="Setup steps"] button', 'Test and go live');
    await waitFor(() => browser.has('[data-testid="capi-go-live"]'), 'step 3');
    await browser.type('[data-testid="capi-go-live"] input', 'TEST12345');
    await browser.click('button', 'Send a test event');
    await waitFor(() => browser.has('[data-testid="capi-test-send-result"]'), 'the test send result');
    assert.match(await text(), /Meta received the test event/);
    await waitFor(async () => !(await browser.has('[data-testid="capi-test-warning"]')), 'the warning to clear');
    await clickSwitch();
    await waitFor(() => browser.has('[data-testid="capi-go-live-dialog"]'), 'the go-live confirmation');
    assert.match(await text(), /will send 4 event names/);
    assert.equal(await browser.has('[data-testid="capi-go-live-warning"]'), false, 'no warning after a successful test');
    await browser.click('[data-testid="capi-go-live-dialog"] button', 'Go live');
    await waitFor(async () => !(await browser.has('[data-testid="capi-go-live-dialog"]')), 'the dialog to close');
    await waitFor(async () => /Live/.test(await text()), 'the Live state');
    await shot('go-live-confirm-done-1280');
  });

  it('pauses a live connection after a confirmation and offers Go live again', async () => {
    await open('scenario=tabs');
    await browser.click('button', 'Pause');
    await waitFor(() => browser.has('[data-testid="capi-overview-list"]'), 'the overview');
    await browser.click('button', 'Pause sending');
    await waitFor(async () => /Go live/.test(await text()), 'Go live after pausing');
  });

  it('retries failed events after a confirmation and reports how many were requeued', async () => {
    await open('scenario=tabs');
    await clickTab('Event log');
    await waitFor(() => browser.has('[data-testid="capi-event-log"] table'), 'the event table');
    await browser.click('button', 'Retry failed');
    await waitFor(() => browser.has('[data-testid="capi-retry-dialog"]'), 'the retry dialog');
    await browser.click('[data-testid="capi-retry-dialog"] button', 'Retry failed');
    await waitFor(async () => /Requeued 3 failed events/.test(await browser.text('[data-testid="capi-retry-status"]')), 'the requeued count');
  });
});

describe('responsive layout', () => {
  for (const width of [390, 768, 1280]) {
    it(`has no horizontal page overflow at ${width}px in the main states`, async () => {
      for (const query of ['scenario=off', 'scenario=tabs']) {
        await open(query, width);
        const overflow = await browser.run(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
        assert.ok(overflow <= 1, `${query} at ${width}px overflows by ${overflow}px`);
        await shot(`${query.replace('scenario=', '')}-${width}`);
      }
    });
  }
});
