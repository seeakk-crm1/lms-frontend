// The Team Performance section on the real dashboard page, in headless Chrome, with mocked data (preview/mockApi.ts).
//   node --test ui-tests/team-performance/teamPerformance.test.ts
// SCREENSHOTS=<folder> also saves pictures.
import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { openBrowser, sleep, waitFor, type Browser } from '../assistant/browser.ts'

const SECTION = 'section[aria-label="Team performance"]'
const PAGE = '/ui-tests/team-performance/preview/index.html'
const pictures = process.env.SCREENSHOTS
let vite: ChildProcess
let site = ''
let page: Browser

const section = () => page.text(SECTION)
const waitText = (text: string | RegExp) =>
  waitFor(async () => (typeof text === 'string' ? (await section()).includes(text) : text.test(await section())), String(text), 5_000)
const open = async (query = '', width = 1440, height = 1000) => {
  await page.resize(width, height, width < 700)
  await page.goto(`${site}${PAGE}${query}`, 60_000)
}
const names = () =>
  page.run(`[...document.querySelectorAll('${SECTION} [data-user-id]')].map((e) => e.getAttribute('aria-label').replace('. Show details', ''))`) as Promise<string[]>
const filter = async (patch: object) => {
  await page.run(`void window.dashboardStore.getState().fetchDashboardData(${JSON.stringify(patch)})`)
  await sleep(500)
}
const lastQuery = () => page.run('window.mock.calls.at(-1).query')
const settle = () => sleep(1100)
const shot = async (name: string) => {
  if (!pictures) return
  await page.run(`document.querySelector('${SECTION}').scrollIntoView({ block: 'start', behavior: 'instant' })`)
  await sleep(150)
  mkdirSync(pictures, { recursive: true })
  writeFileSync(join(pictures, `${name}.png`), await page.screenshot())
}
const overflow = () => page.run('document.documentElement.scrollWidth - document.documentElement.clientWidth')

before(async () => {
  const probe = createServer()
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', resolve))
  const { port } = probe.address() as { port: number }
  await new Promise((resolve) => probe.close(resolve))
  site = `http://127.0.0.1:${port}`
  vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--config', 'ui-tests/team-performance/preview/vite.config.ts', '--port', String(port), '--strictPort'], { stdio: 'ignore' })
  await waitFor(async () => fetch(site + PAGE).then(({ ok }) => ok, () => false), 'Vite', 60_000)
  page = await openBrowser('')
  await open() // The first visit compiles the app
})
after(async () => {
  await page?.close()
  vite?.kill()
})

test('opens with the top 3 by revenue for this month', async () => {
  await open()
  await waitText('Asha Menon')
  await settle()
  assert.deepEqual(await names(), ['Asha Menon: ₹18,45,000', 'Ravi Kumar: ₹12,30,500', 'Fathima Noor: ₹9,87,000'])
  assert.match(await section(), /This month · /)
  assert.match(await section(), /without an assigned user are not included/)
  assert.match(await section(), /Revenue here is counted by closing date; the Revenue card above currently counts by lead creation date\./)
  assert.deepEqual(await lastQuery(), { view: 'revenue' })
  // Ravi's picture is broken: initials instead
  await waitText('RK')
  await shot('top3-revenue-1440')
})

test('view all: everybody high to low, zero last, scrolls sideways', async () => {
  await page.click(`${SECTION} button`, 'View all users (14)')
  await settle()
  const all = await names()
  assert.equal(all.length, 14)
  assert.deepEqual(all.slice(-2), ['New Joiner: ₹0', 'Test User Without Deals: ₹0'])
  assert.ok(await page.run(`(() => { const e = document.querySelector('${SECTION} .overflow-x-auto'); return e.scrollWidth > e.clientWidth })()`))
  assert.equal(await overflow(), 0)
  await shot('all-revenue-1440')
})

test('target %: no target comes last, real 100% is full height', async () => {
  await page.click(`${SECTION} .ui-segment-btn`, 'Target %')
  await waitText('No target')
  await settle()
  assert.doesNotMatch(await section(), /Revenue card above/)
  const all = await names()
  assert.deepEqual([all[0], all[1]], ['Ravi Kumar: 100%', 'Asha Menon: 88.1%'])
  assert.deepEqual(all.slice(-3).map((name) => name.split(': ')[1]), ['No target', 'No target', 'No target'])
  assert.equal(all.at(-4), 'Divya R: 0%')
  const below = `(() => { const e = document.querySelector('${SECTION} [data-user-id="user-11"]'); return e.querySelector('.ui-avatar').getBoundingClientRect().bottom - e.lastElementChild.getBoundingClientRect().top })()`
  assert.ok((await page.run(below)) <= 0, 'a photo at 0% stays above the line')
  await shot('all-target-1440')
  await page.click(`${SECTION} button`, 'Show top 3')
  assert.equal((await names()).length, 3)
})

test('details and back; a hidden lead has no name; a visible one opens the lead', async () => {
  await page.click(`${SECTION} [data-user-id]`, 'Asha Menon')
  await waitText('Overall target completion')
  await settle()
  const text = await section()
  for (const part of ['Sales Manager · Kochi', '88.1%', '11.9% remaining', /\d\d-day cycle · 1 /, 'Leads: Contacted', '130%', 'Achieved 52 of 40 assigned', 'Counted by the Targets module', 'Lead hidden', 'Green Valley Solar', '₹18,45,000', 'Total · 3 deals']) {
    assert.ok(typeof part === 'string' ? text.includes(part) : part.test(text), `${part} in ${text}`)
  }
  await shot('details-1440')
  await page.click(`${SECTION} button`, 'Back to team')
  assert.equal(await page.run('document.activeElement.dataset.userId'), 'user-1', 'focus returns to the column')
  await page.click(`${SECTION} [data-user-id]`, 'Asha Menon')
  await waitText('Green Valley Solar')
  await page.click(`${SECTION} td button`, 'Green Valley Solar')
  await waitFor(async () => (await page.text('main')).includes('lead-0-0'), 'the lead link')
})

test('follows the main filters; the default period returns when the dates are cleared', async () => {
  await open()
  await waitText('Asha Menon')
  await filter({ officeId: 'office-2', stageId: 'stage-1', sourceId: 'source-1', status: 'CLOSED' })
  assert.deepEqual(await lastQuery(), { view: 'revenue', officeId: 'office-2', stageId: 'stage-1', sourceId: 'source-1', status: 'CLOSED' })
  assert.equal((await names())[0], 'Ravi Kumar: ₹12,30,500')
  await filter({ dateFrom: '2026-11-01', dateTo: '2026-11-30' })
  await waitText('1 Nov 2026 – 30 Nov 2026')
  await filter({ range: '30d' })
  assert.equal((await lastQuery()).range, undefined)
  await page.run('window.dashboardStore.getState().clearFilters()')
  await waitText('This month')
  await page.click(`${SECTION} [data-user-id]`, 'Asha Menon')
  await waitText('Back to team')
  await filter({ officeId: 'office-2' })
  assert.ok(!(await section()).includes('Back to team'), 'an open user closes when the office changes')
})

test('without the permission there is no section and no request', async () => {
  await open('?perm=LEADS_VIEW_ALL,SYSTEM_CONFIG,VIEW_TOTAL_REVENUE')
  await waitFor(() => page.has('.ui-stat'), 'the dashboard')
  assert.equal(await page.has(SECTION), false)
  assert.equal(await page.run('window.mock.calls.length'), 0)
})

test('without revenue permission: target view only, no amounts', async () => {
  await open('?perm=DASHBOARD_TEAM_PERFORMANCE')
  await waitText('Ravi Kumar')
  assert.equal(await page.has(`${SECTION} .ui-segment`), false)
  assert.equal((await lastQuery()).view, 'target')
  await page.click(`${SECTION} [data-user-id]`, 'Asha Menon')
  await waitText('Amounts are hidden for your role')
  assert.doesNotMatch(await section(), /₹|Revenue deals/)
  await shot('details-no-revenue-1440')
})

test('loading, empty and error states; an error is never 0', async () => {
  await open('?scenario=slow')
  await waitFor(() => page.has(`${SECTION} [role=status]`), 'the skeleton')
  await shot('loading-1440')
  await open('?scenario=empty')
  await waitText('No closed deals with an amount in this period.')
  await shot('empty-1440')
  await page.click(`${SECTION} .ui-segment-btn`, 'Target %')
  await waitText('Nobody has a target in this period.')
  await open('?scenario=nobody')
  await waitText('No users match these filters.')
  await open('?scenario=error')
  await waitText("Couldn't load team performance.")
  assert.doesNotMatch(await section(), /₹|\b0\b/)
  await shot('error-1440')
  await page.run("window.mock.scenario = 'ok'")
  await page.click(`${SECTION} button`, 'Retry')
  await waitText('Asha Menon')
})

test('three widths: nothing runs off the page', async () => {
  for (const width of [1440, 820, 390]) {
    await open('', width, width === 390 ? 844 : 1000)
    await waitText('Asha Menon')
    await settle()
    assert.equal(await overflow(), 0, `${width} top 3`)
    if (width < 1440) await shot(`top3-revenue-${width}`)
    await page.click(`${SECTION} button`, 'View all users')
    await sleep(300)
    assert.equal(await overflow(), 0, `${width} all`)
    await page.click(`${SECTION} [data-user-id]`, 'Asha Menon')
    await waitText('Total · 3 deals')
    await settle()
    assert.equal(await overflow(), 0, `${width} details`)
    if (width < 1440) await shot(`details-${width}`)
  }
})

test('motion: figures count up once; with reduced motion they are there at once', async () => {
  const counting = `document.querySelectorAll('${SECTION} [data-user-id] .sr-only').length`
  await open()
  await waitFor(() => page.run(`${counting} > 0`), 'counting')
  await settle()
  assert.equal(await page.run(counting), 0)
  await page.command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await open()
  await waitFor(() => page.has(`${SECTION} [data-user-id]`), 'the columns')
  assert.equal(await page.run(counting), 0)
  assert.ok(await page.run(`parseFloat(getComputedStyle(document.querySelector('${SECTION} .animate-grow-up')).animationDuration) < 0.001`))
  await page.command('Emulation.setEmulatedMedia', { features: [] })
})

test('no errors on the page', () => assert.deepEqual(page.pageErrors, []))
