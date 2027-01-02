// The automation editor and runs page (PO-78, phases 1 and 2) in headless Chrome, with mocked data (preview/main.tsx).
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
  await waitFor(() => page.run(`document.body.innerText.includes('Workflow Details') || document.body.innerText.includes('Execution Runs Log') || document.body.innerText.includes('Trigger Event')`), 'the page', 30_000)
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

test('nothing is cut off on a phone', async () => {
  for (const query of ['', '?page=runs', '?page=edit&workflow=runif', '?page=edit&workflow=quiet']) {
    await open(query, 390)
    assert.ok(Number(await page.run('document.documentElement.scrollWidth - document.documentElement.clientWidth')) <= 0, query)
  }
})
