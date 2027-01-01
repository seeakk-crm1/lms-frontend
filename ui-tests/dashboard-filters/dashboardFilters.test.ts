// The dashboard's filter bar, cards and error states on the real page, in headless Chrome, with mocked data
// (../team-performance/preview/mockApi.ts).   node --test ui-tests/dashboard-filters/dashboardFilters.test.ts
// SCREENSHOTS=<folder> also saves pictures.
import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { openBrowser, sleep, waitFor, type Browser } from '../assistant/browser.ts'

const PAGE = '/ui-tests/team-performance/preview/index.html'
const pictures = process.env.SCREENSHOTS
let vite: ChildProcess
let site = ''
let page: Browser

const open = async (query = '', width = 1440, height = 1000) => {
  await page.resize(width, height, width < 700)
  await page.goto(`${site}${PAGE}${query}`, 60_000)
  await waitFor(() => page.run('window.mock.dashboard.length > 0'), 'the request')
  await sleep(600)
}
const body = () => page.text('body')
const requests = (path = '/dashboard/summary') =>
  page.run(`window.mock.dashboard.filter((call) => call.path === '${path}').map((call) => call.query)`) as Promise<Record<string, string>[]>
const lastRequest = async (path?: string) => (await requests(path)).at(-1)
// The select with this text: open it, then choose
const FIELDS = '.grid > div:has(> div > span)'
const openSelect = async (shown: string) => {
  await page.run(`[...document.querySelectorAll('${FIELDS} > div:first-child')].find((e) => e.textContent.trim() === ${JSON.stringify(shown)}).click()`)
  await sleep(250)
}
const options = () => page.run(`[...document.querySelectorAll('.ui-float .overflow-y-auto > div')].map((e) => e.textContent.trim())`) as Promise<string[]>
const choose = async (shown: string, option: string) => {
  await openSelect(shown)
  await page.run(`[...document.querySelectorAll('.ui-float .overflow-y-auto > div')].find((e) => e.textContent.trim() === ${JSON.stringify(option)}).click()`)
  await sleep(600)
}
const setDate = async (label: string, value: string) => {
  await page.run(`(() => { const e = document.querySelector('[aria-label="Dashboard date ${label}"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, '${value}'); e.dispatchEvent(new Event('input', { bubbles: true })) })()`)
  await sleep(600)
}
const cards = () => page.run(`[...document.querySelectorAll('.ui-stat')].map((e) => e.innerText.replace(/\\s+/g, ' ').trim())`) as Promise<string[]>
const overflow = () => page.run('document.documentElement.scrollWidth - document.documentElement.clientWidth')
const shot = async (name: string, selector = 'h1') => {
  if (!pictures) return
  await page.run(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: 'start', behavior: 'instant' })`)
  await sleep(900)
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

test('opens with this month and sends no hidden range', async () => {
  await open()
  assert.deepEqual(await requests(), [{}])
  assert.match(await body(), /Dashboard\s+This month · /)
  assert.equal(await page.has('[aria-label="Dashboard date from"]'), false)
})

test('every card says what its date means, and the two cards have their new names', async () => {
  const all = (await cards()).slice(0, 7)
  const expected = [["Today's Leads", 'Today'], ['Total Leads', 'Created in period'], ['Won deals', 'Won in period'], ['Open pipeline balance (today)', 'Today'], ['Revenue', 'Won in period'], ['Total Advance', 'Approved in period'], ['Active Users', 'Today']]
  assert.equal(all.length, 7)
  expected.forEach(([label, basis], i) => assert.ok(all[i].includes(label) && all[i].includes(basis), `${label}: ${all[i]}`))
  assert.doesNotMatch(all.join(), /Closed Leads|Expected Revenue/)
  assert.doesNotMatch(await body(), /Revenue card above/)
})

test('presets; custom starts with the dates on the screen; Clear Filters returns to this month', async () => {
  await openSelect('This month')
  assert.deepEqual(await options(), ['Today', 'This week', 'This month', 'Last month', 'This quarter', 'Custom'])
  await openSelect('This month') // closes it
  let shown = 'This month'
  for (const [label, period] of [['Today', 'today'], ['This week', 'this_week'], ['Last month', 'last_month'], ['This quarter', 'this_quarter']]) {
    await choose(shown, label)
    assert.deepEqual(await lastRequest(), { period })
    assert.ok((await body()).includes(`${label} · `), label)
    shown = label
  }
  await choose('This quarter', 'Last month')
  const before = await page.run('window.dashboardStore.getState().period')
  await choose('Last month', 'Custom')
  assert.deepEqual(await lastRequest(), { dateFrom: before.from, dateTo: before.to })
  await setDate('to', '2027-01-31')
  await setDate('from', '2026-12-01')
  assert.deepEqual(await lastRequest(), { dateFrom: '2026-12-01', dateTo: '2027-01-31' })
  assert.match(await body(), /1 Dec 2026 – 31 Jan 2027/)
  // Team Performance follows
  assert.deepEqual(await page.run('window.mock.calls.at(-1).query'), { view: 'revenue', dateFrom: '2026-12-01', dateTo: '2027-01-31' })
  await shot('after-1440')
  const sent = (await requests()).length
  await setDate('to', '2026-11-01')
  assert.match(await body(), /The end date is before the start date\./)
  assert.equal((await requests()).length, sent, 'wrong dates are not sent')
  await page.click('button', 'Clear Filters')
  await sleep(600)
  assert.deepEqual(await lastRequest(), {})
  assert.equal(await page.has('[aria-label="Dashboard date from"]'), false)
  assert.match(await body(), /This month · /)
})

test('the user list follows the office; a user outside it is dropped', async () => {
  await open()
  await openSelect('User')
  assert.equal((await options()).length, 15) // "All Users" and 14 people
  await openSelect('User')
  await choose('User', 'Asha Menon')
  assert.deepEqual(await lastRequest(), { userId: 'user-1' })
  await choose('Office Location', 'Kozhikode')
  assert.deepEqual(await lastRequest(), { officeId: 'office-2' })
  assert.deepEqual(await lastRequest('/dashboard/filter-users'), { officeId: 'office-2' })
  await openSelect('User')
  const people = await options()
  assert.equal(people.length, 8)
  assert.ok(people.includes('Ravi Kumar') && !people.includes('Asha Menon'))
  await shot('user-list-of-office-1440')
  await openSelect('User')
})

test('growth chart: no range of its own, a dot when there is one day', async () => {
  await open()
  assert.match(await body(), /New leads per day · This month/)
  assert.doesNotMatch(await body(), /12 Months/)
  await choose('This month', 'Today')
  assert.ok(await page.has('.recharts-area-dot'))
})

test("parts that fail say so, with Retry, and the rest stays", async () => {
  await open('?fail=parts,capacity,pipelines')
  const all = await cards()
  assert.match(all[4], /^Won in period Couldn't load Retry Revenue$/)
  assert.doesNotMatch(all[4], /₹|\b0\b/)
  assert.match(all[5], /₹31,000/)
  const text = await body()
  for (const what of ['the chart', 'the pipeline', 'the activity', 'the LOB analysis', "today's schedule", 'your follow-up capacity', 'your custom pipelines']) assert.ok(text.includes(`Couldn't load ${what}.`), what)
  assert.doesNotMatch(text, /No follow-ups scheduled|No LOB movement|Create Your Own Dashboard/)
  await shot('parts-failed-1440')
  await page.run('window.mock.fail = []')
  await page.click('.ui-stat button', 'Retry')
  await sleep(600)
  assert.match((await cards())[4], /₹3,70,000/)
  await page.run(`[...document.querySelectorAll('[role=alert]')].find((e) => e.textContent.includes('follow-up capacity')).querySelector('button').click()`)
  await sleep(300)
  assert.match(await body(), /You have 16 remaining follow-up slots/)
})

test('if everything fails there is no figure at all; the same request twice does not load forever', async () => {
  await open('?fail=all')
  assert.equal((await cards()).length, 0)
  assert.match(await body(), /Couldn't load the figures\./)
  await shot('all-failed-1440')
  await page.run('window.mock.fail = []')
  await page.click('[role=alert] button', 'Retry')
  await sleep(600)
  assert.equal((await cards()).length, 7)
  await page.run('(() => { const s = window.dashboardStore.getState(); void s.fetchDashboardData(); void s.fetchDashboardData() })()')
  await sleep(600)
  assert.equal(await page.run('window.dashboardStore.getState().isLoading'), false)
})

test('the schedule says how many follow-ups are not shown', async () => {
  await open()
  assert.match(await body(), /12 more today\. View full calendar/)
})

test('three widths: nothing runs off the page', async () => {
  for (const width of [1440, 820, 390]) {
    await open('', width, width === 390 ? 844 : 1000)
    await choose('This month', 'Custom')
    await setDate('from', '2026-12-01')
    await setDate('to', '2027-01-31')
    assert.equal(await overflow(), 0, `${width}`)
    if (width < 1440) await shot(`after-${width}`)
    if (width === 390) await shot('after-cards-390', '.ui-stats')
  }
})

test('no errors on the page', () => assert.deepEqual(page.pageErrors, []))
