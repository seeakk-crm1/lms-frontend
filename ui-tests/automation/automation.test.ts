// The automation editor and runs page (PO-78, phases 1 to 3) in headless Chrome, with mocked data (preview/main.tsx).
//   node --test ui-tests/automation/automation.test.ts       SCREENSHOTS=<folder> also saves pictures.
import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { openBrowser, sleep, waitFor, type Browser } from '../assistant/browser.ts'

const PAGE = '/ui-tests/automation/preview/index.html'
const pictures = process.env.SCREENSHOTS
let vite: ChildProcess
let site = ''
let page: Browser

const open = async (query = '', width = 1440) => {
  await page.resize(width, 1000, width < 700)
  await page.goto(`${site}${PAGE}${query}`, 60_000)
  await waitFor(() => page.run(`document.body.innerText.includes('Workflow Details') || document.body.innerText.includes('Execution Runs Log') || document.body.innerText.includes('Trigger Event') || !!document.querySelector('[data-testid="workflow-messages-consent"], [data-testid="whatsapp-opt-out"]')`), 'the page', 30_000)
  await sleep(500)
}
const body = () => page.text('body')
// The select that has this option
const set = async (option: string, value = option, nth = 0) => {
  await page.run(`(() => {
    const e = [...document.querySelectorAll('select')].filter((s) => [...s.options].some((o) => o.text === ${JSON.stringify(option)}))[${nth}];
    const v = [...e.options].find((o) => o.text === ${JSON.stringify(value)}).value;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, v);
    e.dispatchEvent(new Event('change', { bubbles: true }));
  })()`)
  await sleep(200)
}
const type = async (selector: string, value: string) => {
  await page.run(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, ${JSON.stringify(value)}); e.dispatchEvent(new Event('input', { bubbles: true })) })()`)
  await sleep(150)
}
const press = async (label: string) => {
  await page.run(`[...document.querySelectorAll('button, summary')].find((e) => e.textContent.includes(${JSON.stringify(label)})).click()`)
  await sleep(250)
}
const save = async () => {
  await press('Save Workflow')
  await waitFor(() => page.run('window.saved.length > 0'), 'the save')
  return page.run('window.saved.at(-1)') as Promise<any>
}
const options = (having: string) =>
  page.run(`[...[...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.text === ${JSON.stringify(having)})).options].map((o) => o.text)`) as Promise<string[]>
const shot = async (name: string) => {
  if (!pictures) return
  mkdirSync(pictures, { recursive: true })
  writeFileSync(join(pictures, `${name}.png`), await page.screenshot())
}

before(async () => {
  const probe = createServer()
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve))
  const { port } = probe.address() as { port: number }
  await new Promise((resolve) => probe.close(resolve))
  site = `http://127.0.0.1:${port}`
  vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--config', 'ui-tests/team-performance/preview/vite.config.ts', '--port', String(port), '--strictPort'], { stdio: 'ignore' })
  await waitFor(async () => fetch(site + PAGE).then(({ ok }) => ok, () => false), 'Vite', 60_000)
  page = await openBrowser('')
  await open()
})
after(async () => {
  await page?.close()
  vite?.kill()
})

test('"Run only if" appears when added and is saved on the step, not inside its settings (AUTO-4)', async () => {
  await open()
  await type('input[placeholder^="e.g. Auto assign"]', 'Flow')
  await press('Add Action Step')
  await set('Add Remark')
  await press('Conditional Execution')
  await press('+ Add Condition Group')
  await set('Minutes since last activity (when this step runs)')
  await set('Between')
  await type('details input[placeholder="Min"]', '5')
  await type('details input[placeholder="Max"]', '60')
  await shot('run-only-if')
  const { actions } = await save()
  assert.deepEqual(JSON.parse(actions[0].runIfConfig), [{ rules: [{ field: 'minutesSinceLastActivity', operator: 'Between', value: ['5', '60'] }] }])
  assert.equal('runIfConfig' in actions[0].actionConfig, false)
})

test('saved "Run only if" is shown and can be removed', async () => {
  await open('?page=edit&workflow=runif')
  await press('Conditional Execution')
  assert.ok(await page.run(`[...document.querySelectorAll('details select')].some((s) => s.selectedOptions[0]?.text === 'Previous Stage')`))
  await page.run(`document.querySelector('details[open] button.lowercase').click()`)
  await sleep(200)
  assert.equal((await save()).actions[0].runIfConfig, null)
})

test('the empty rule older versions saved in the wrong place is dropped; unreadable rules say so', async () => {
  await open('?page=edit&workflow=misplaced')
  const { actions } = await save()
  assert.deepEqual([actions[0].actionConfig, actions[0].runIfConfig], [{ remarks: 'Hi' }, null])
  await open('?page=edit&workflow=unreadable')
  await press('Conditional Execution')
  assert.match(await body(), /could not be read, so this step is skipped/)
  assert.equal((await save()).actions[0].runIfConfig, null)
})

test('minutes and hours conditions carry the note; other conditions do not', async () => {
  await open()
  await press('Add OR Group')
  assert.doesNotMatch(await body(), /checked only when the trigger happens/)
  for (const field of ['Minutes since last activity (when the trigger happens)', 'Hours since last activity (when the trigger happens)']) {
    await set(field)
    assert.match(await body(), /only when the trigger happens\. For "no activity for X time", choose "Lead has no activity for…" under WHEN\./)
  }
  await shot('idle-note')
  await set('Hours since last activity (when the trigger happens)', 'Email')
  assert.doesNotMatch(await body(), /checked only when the trigger happens/)
})

test('warnings: a Loss of Business stage and a stage with required questions', async () => {
  await open()
  await press('Add Action Step')
  const warnings = () => page.run(`[...document.querySelectorAll('p.bg-amber-50')].map((e) => e.innerText)`) as Promise<string[]>
  await set('Select Stage', 'Open')
  assert.deepEqual(await warnings(), [])
  await set('Select Stage', 'Lost')
  assert.match((await warnings()).join(), /^"Lost" is a Loss of Business stage and needs a reason/)
  await shot('warning')
  await set('Select Stage', 'Quoted')
  assert.match((await warnings()).join(), /^"Quoted" has required questions/)
})

test('incoming-call triggers are not offered, but a workflow that has one keeps it (INT-4)', async () => {
  await open()
  assert.ok(!(await options('When a lead is created')).some((label) => /incoming call/.test(label)))
  await open('?page=edit&workflow=call')
  const offered = (await options('When a lead is created')).filter((label) => /incoming call/.test(label))
  assert.deepEqual(offered, ['When an incoming call is missed (not available yet)'])
  assert.equal((await save()).triggerType, 'telephony.incoming_missed')
})

test('switching on needs the permission; switching off does not (PERM-4)', async () => {
  const box = () => page.run(`(() => { const { checked, disabled } = document.querySelector('#active'); return { checked, disabled } })()`)
  await open('?perm=AUTOMATION_CREATE')
  assert.deepEqual(await box(), { checked: false, disabled: true })
  assert.match(await body(), /needs the "Activate" permission/)
  for (const perm of ['AUTOMATION_CREATE,AUTOMATION_ACTIVATE', 'SYSTEM_CONFIG']) {
    await open(`?perm=${perm}`)
    assert.deepEqual(await box(), { checked: false, disabled: false }, perm)
  }
  await open('?page=edit&workflow=on&perm=AUTOMATION_EDIT')
  assert.deepEqual(await box(), { checked: true, disabled: false })
  await page.run(`document.querySelector('#active').click()`)
  assert.equal((await save()).active, false)
})

test('runs page: steps have names, and reasons are not shown as errors', async () => {
  await open('?page=runs')
  assert.match(await body(), /Cancelled/)
  await page.run(`[...document.querySelectorAll('.cursor-pointer')].find((e) => e.textContent.includes('ancelled')).click()`)
  await sleep(300)
  let text = await body()
  assert.match(text, /Reason: CANCELLED — never ran: this run was waiting from before/)
  assert.match(text, /Change Lead Stage\s+Cancelled/)
  assert.match(text, /Reason: The lead was deleted\./)
  await shot('runs')
  await page.run(`[...document.querySelectorAll('.cursor-pointer')].find((e) => e.textContent.includes('Failed')).click()`)
  await sleep(300)
  text = await body()
  assert.match(text, /Reason: The "Run only if" conditions were not met\./)
  assert.match(text, /Error: No reason/)
  assert.match(text, /Reason: Not run: an earlier step failed\./)
})

const trigger = (label: string) => set('When a lead is created', label)
const amount = '#inactivity-amount'
test('the no-activity trigger: limits, help text and what is saved', async () => {
  await open()
  await type('input[placeholder^="e.g. Auto assign"]', 'Quiet')
  await press('Add Action Step')
  await set('Add Remark')
  assert.equal(await page.run(`!!document.querySelector('${amount}')`), false)
  await trigger('Lead has no activity for…')
  assert.equal(await page.run(`document.querySelector('${amount}').value`), '2')
  assert.match(await body(), /Minimum 10 minutes\. Checked every 5 minutes/)
  assert.match(await body(), /Runs once, and again only after new activity/)
  await shot('inactivity')
  await set('minutes')
  for (const [value, message] of [['9', /shortest time is 10 minutes/], ['', /whole number/], ['1.5', /whole number/]] as const) {
    await type(amount, value)
    assert.match(await body(), message)
    await press('Save Workflow')
    assert.equal(await page.run('window.saved.length'), 0, `saved ${value}`)
  }
  await type(amount, '10')
  assert.equal(await page.run(`document.querySelector('${amount}').getAttribute('aria-invalid')`), 'false')
  const sent = await save()
  assert.deepEqual([sent.triggerType, sent.triggerConfig], ['lead.inactive', { amount: 10, unit: 'minutes' }])
})

test('a saved limit is shown; another trigger drops it', async () => {
  await open('?page=edit&workflow=quiet')
  assert.deepEqual(await page.run(`[document.querySelector('${amount}').value, document.querySelector('[aria-label="Unit of time"]').value]`), ['45', 'minutes'])
  await trigger('When lead source is changed')
  assert.equal(await page.run(`!!document.querySelector('${amount}')`), false)
  assert.deepEqual((await save()).triggerConfig, {})
})

test('"Within X Days" takes a number of days, in IF and in "Run only if" (AUTO-14)', async () => {
  await open()
  await type('input[placeholder^="e.g. Auto assign"]', 'Days')
  await press('Add OR Group')
  await set('Created Date')
  await type('input[type="date"]', '2027-01-05')
  await set('Within Last X Days')
  const days = '[aria-label="Number of days"]'
  assert.deepEqual(await page.run(`[document.querySelectorAll('input[type="date"]').length, document.querySelector('${days}').value]`), [0, ''])
  await type(days, '7')
  await press('Add Action Step')
  await set('Add Remark')
  await press('Conditional Execution')
  await press('+ Add Condition Group')
  await set('Created Date', 'Next Follow-Up', 1)
  await set('Within Next X Days', 'Within Next X Days', 1)
  await press('Save Workflow')
  assert.equal(await page.run('window.saved.length'), 0, 'an empty number of days is not saved')
  assert.match(await body(), /whole number of days/)
  await type(`details ${days}`, '3')
  await shot('within-days')
  const sent = await save()
  assert.deepEqual(sent.conditionConfig, [{ rules: [{ field: 'createdAt', operator: 'Within Last X Days', value: '7' }] }])
  assert.deepEqual(JSON.parse(sent.actions[0].runIfConfig), [{ rules: [{ field: 'nextFollowUpAt', operator: 'Within Next X Days', value: '3' }] }])
  // A date saved by the old editor: shown as empty, to be filled in
  await open('?page=edit&workflow=olddays')
  assert.equal(await page.run(`document.querySelector('${days}').value`), '')
  await press('Save Workflow')
  assert.equal(await page.run('window.saved.length'), 0)
})

test('the list and the runs page name the no-activity trigger', async () => {
  await open('?page=list')
  assert.match(await body(), /No activity for 45 minutes/)
  assert.match(await body(), /Lead Created/)
  await open('?page=runs')
  assert.match(await body(), /No activity for 2 hours/)
  await shot('runs-inactivity')
})

// Phase 3: WhatsApp ---------------------------------------------------------------------------------------------
const choose = async (selector: string, value: string) => {
  await page.run(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, ${JSON.stringify(value)}); e.dispatchEvent(new Event('change', { bubbles: true })) })()`)
  await sleep(150)
}
const TEMPLATE = '[data-testid="whatsapp-step-template"]'
const value = (name: string) => `[aria-label="Value for {{${name}}}"]`
const preview = () => page.text('[data-testid="whatsapp-template-preview"]')
const changes = () => page.run('window.whatsAppChanges') as Promise<Array<{ route: string; body: any }>>

test('WhatsApp step: approved templates can be chosen, the others are greyed with reason and category', async () => {
  await open()
  await press('Add Action Step')
  await set('Send WhatsApp template')
  await waitFor(() => page.run(`document.querySelectorAll('${TEMPLATE} option').length > 1`), 'the templates')
  const rows = await page.run(`[...document.querySelectorAll('${TEMPLATE} option')].slice(1).map((o) => [o.value, o.disabled, o.text])`) as Array<[string, boolean, string]>
  assert.deepEqual(rows.map(([key, disabled]) => [key, disabled]), [['brochure|en', true], ['festival_offer|en', true], ['old_promo|en', true], ['payment_reminder|en', false], ['visit_thanks|en', false]])
  assert.match(rows[1][2], /Marketing · Waiting for Meta's approval/)
  assert.match(rows[3][2], /^payment_reminder \(en\) · Utility$/)
})

test('WhatsApp step: fields, fallback, live preview, and what is saved', async () => {
  await open()
  await type('input[placeholder^="e.g. Auto assign"]', 'Payment')
  await press('Add Action Step')
  await set('Send WhatsApp template')
  await waitFor(() => page.run(`document.querySelectorAll('${TEMPLATE} option').length > 1`), 'the templates')
  await press('Save Workflow')
  assert.match(await body(), /Choose a WhatsApp template\./)
  await choose(TEMPLATE, 'payment_reminder|en')
  assert.match(await preview(), /Hello \{\{1\}\}, thank you for choosing \{\{2\}\}/)
  await choose(value('1'), 'name')
  await type('[aria-label="If empty, use for {{1}}"]', 'Customer')
  await choose(value('2'), 'text')
  await press('Save Workflow')
  assert.match(await body(), /Choose what goes into \{\{2\}\}/)
  assert.equal(await page.run('window.saved.length'), 0)
  await type('[aria-label="Text for {{2}}"]', 'Nila Homes')
  await choose(value('3'), 'balance')
  assert.match(await preview(), /Payment\s+Hello Anjali Nair, thank you for choosing Nila Homes\. Your balance is ₹1,00,000\.\s+Reply STOP to stop these messages\s+Call us/)
  await page.run(`document.querySelector('[data-testid="whatsapp-step"]').scrollIntoView()`)
  await shot('whatsapp-step')
  const { actions } = await save()
  assert.deepEqual([actions[0].actionType, actions[0].actionConfig], ['send_whatsapp_template', {
    templateName: 'payment_reminder', language: 'en', variables: { 1: { source: 'name', fallback: 'Customer' }, 2: { source: 'text', text: 'Nila Homes' }, 3: { source: 'balance' } },
  }])
})

test('WhatsApp step: notes for a missing consent, a switch that is off and a template that is gone', async () => {
  await open('?page=edit&workflow=payment&consent=no&switch=off&templates=missing')
  await waitFor(async () => /Not found in Meta/.test(await page.text(TEMPLATE)), 'the templates')
  assert.match(await body(), /confirm in the WhatsApp settings that your customers agreed/)
  assert.match(await body(), /"WhatsApp automations" is switched off/)
  await open('?page=edit&workflow=payment')
  await waitFor(() => page.has('[data-testid="whatsapp-template-preview"]'), 'the preview')
  assert.doesNotMatch(await body(), /switched off|customers agreed/)
})

test('WhatsApp step: warns when the automatic Thank You is on and the workflow can start on a won lead', async () => {
  const warned = async () => { await sleep(400); return /The automatic Thank You message is also on — the customer may get two messages\./.test(await body()) }
  const chooseStage = (id: string) => page.run(`(() => { const e = [...document.querySelectorAll('select')].find((s) => s.options[0].text === 'Any Stage Changes'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, '${id}'); e.dispatchEvent(new Event('change', { bubbles: true })) })()`)
  await open('?page=edit&workflow=payment&thanks=on')
  await waitFor(() => page.has('[data-testid="whatsapp-template-preview"]'), 'the preview')
  assert.equal(await warned(), true, 'won stage')
  await page.run(`document.querySelector('[data-testid="whatsapp-step"]').scrollIntoView()`)
  await shot('whatsapp-thank-you')
  for (const [stage, expected] of [['open', false], ['lost', false], ['', true]] as const) {
    await chooseStage(stage)
    assert.equal(await warned(), expected, stage || 'any stage')
  }
  await open('?page=edit&workflow=payment')
  await waitFor(() => page.has('[data-testid="whatsapp-template-preview"]'), 'the preview')
  assert.equal(await warned(), false, 'Thank You is off')
})

test('WhatsApp step: without "System Config" it is shown, but cannot be chosen or changed', async () => {
  await open('?page=edit&workflow=payment&perm=AUTOMATION_EDIT,AUTOMATION_ACTIVATE')
  assert.match(await page.text('[data-testid="whatsapp-step-locked"]'), /payment_reminder.*needs the "System Config" permission/s)
  assert.equal(await page.has(TEMPLATE), false)
  await open('?perm=AUTOMATION_CREATE')
  await press('Add Action Step')
  assert.equal(await page.run(`[...document.querySelectorAll('option')].find((o) => o.text === 'Send WhatsApp template').disabled`), true)
})

test('WhatsApp settings: switch, consent with name and date, limit, words, refresh, template list', async () => {
  await open('?page=whatsapp&consent=no&switch=off')
  await waitFor(() => page.has('[data-testid="workflow-messages-templates"]'), 'the templates')
  assert.match(await body(), /cannot be switched on/)
  assert.match(await page.text('[data-testid="workflow-messages-templates"]'), /festival_offer.*Waiting for Meta's approval.*marketing · pending/s)
  await page.run(`document.querySelector('[data-testid="workflow-messages"]').scrollIntoView()`)
  await shot('whatsapp-settings')
  await page.click('[data-testid="workflow-messages-consent"]')
  await waitFor(async () => /Confirmed by Preview User on/.test(await body()), 'the consent')
  await page.click('[data-testid="workflow-messages-switch"]')
  await waitFor(() => page.run(`document.querySelector('[data-testid="workflow-messages-switch"]').getAttribute('aria-checked') === 'true'`), 'the switch')
  await type('#workflow-messages-cap', '0')
  assert.equal(await page.run(`document.querySelector('[data-testid="workflow-messages-save"]').disabled`), true)
  await type('#workflow-messages-cap', '50')
  await type('#workflow-messages-words', 'no more, വേണ്ട')
  await page.click('[data-testid="workflow-messages-save"]')
  await page.click('[data-testid="workflow-messages-refresh"]')
  await waitFor(async () => (await changes()).length === 4, 'all changes')
  assert.deepEqual((await changes()).map(({ route, body: sent }) => [route, sent]), [
    ['/workflow-messages', { consent: true }], ['/workflow-messages', { enabled: true }],
    ['/workflow-messages', { dailyCap: 50, optOutKeywords: ['no more', 'വേണ്ട'] }], ['/message-templates/refresh', {}],
  ])
})

test('switching the workflow on without consent is refused with the reason', async () => {
  await open('?page=list&consent=no')
  await page.click('[aria-label="Activate Payment reminder"]')
  await waitFor(async () => /confirm in Settings > WhatsApp/.test(await body()), 'the reason')
})

test('opt-out in the chat and on the lead: stopping is direct, allowing again asks first', async () => {
  for (const [where, route] of [['chats', '/conversations/c1/opt-out'], ['lead', '/leads/l1/opt-out']]) {
    await open(`?page=${where}`)
    await waitFor(() => page.has('[data-testid="whatsapp-opt-out"]'), where)
    if (where === 'chats') assert.doesNotMatch(await body(), /not supported/)
    await press('Stop automatic messages')
    await waitFor(async () => /the customer does not want them/.test(await body()), 'the change')
    await shot(`opt-out-${where}`)
    await press('Allow again')
    assert.match(await body(), /Allow automatic messages again\?/)
    await shot(`opt-out-${where}-confirm`)
    assert.equal(await page.run(`(() => { const r = [...document.querySelectorAll('button')].filter((e) => e.textContent === 'Allow again').at(-1).getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).textContent })()`), 'Allow again', 'the question is on top')
    assert.equal((await changes()).filter((change) => change.route === route).length, 1)
    await page.run(`[...document.querySelectorAll('[role="dialog"] button')].filter((e) => e.textContent === 'Allow again').at(-1).click()`)
    await waitFor(async () => /Automatic messages are allowed/.test(await body()), 'allowed again')
    assert.deepEqual((await changes()).filter((change) => change.route === route).map(({ body: sent }) => sent), [{ optedOut: true }, { optedOut: false }])
  }
})

test('runs page: a held or skipped WhatsApp step shows its reason, not an error', async () => {
  await open('?page=runs')
  await page.run(`[...document.querySelectorAll('.cursor-pointer')].find((e) => e.textContent.includes('unning')).click()`)
  await sleep(300)
  const text = await body()
  assert.match(text, /Send WhatsApp template/)
  assert.match(text, /Reason: Not sent: this customer does not want automatic messages\./)
  assert.match(text, /Reason: Waiting: WhatsApp messages go out from 9:00 to 20:00\./)
  await shot('runs-whatsapp')
})

test('nothing is cut off on a phone', async () => {
  for (const query of ['', '?page=runs', '?page=edit&workflow=runif', '?page=edit&workflow=quiet', '?page=edit&workflow=payment', '?page=whatsapp', '?page=chats', '?page=lead']) {
    await open(query, 390)
    assert.ok(Number(await page.run('document.documentElement.scrollWidth - document.documentElement.clientWidth')) <= 0, query)
  }
})
