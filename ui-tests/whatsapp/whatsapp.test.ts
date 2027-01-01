// Browser-level WhatsApp tests against a synthetic CRM API (mockApi.ts); no Meta or real customer data.
//   node --test ui-tests/whatsapp/whatsapp.test.ts      (npm run test:whatsapp)
import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer as createNetServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import { openBrowser, sleep, waitFor } from '../assistant/browser.ts'
import type { Browser } from '../assistant/browser.ts'
import { signInScript } from '../assistant/servers.ts'
import { SALES_USER, startMockWhatsAppApi, USER } from './mockApi.ts'

// A cold Vite server compiles the whole app on the first request; on a slow computer that takes minutes
const COLD_START_MS = 180_000
const STEP_MS = 15_000

let api: Awaited<ReturnType<typeof startMockWhatsAppApi>>
let viteProcess: ChildProcess | undefined
let siteUrl = ''
let page: Browser

const bodyText = () => page.text('body')
const waitForText = (text: string | RegExp, what = String(text)) =>
  waitFor(async () => {
    const body = await bodyText()
    return typeof text === 'string' ? body.includes(text) : text.test(body)
  }, what, STEP_MS)
const open = async (path: string) => {
  try {
    await page.goto(`${siteUrl}${path}`, STEP_MS)
  } catch (error) {
    console.error('WhatsApp UI navigation diagnostics', { path, pageErrors: page.pageErrors, pageText: await bodyText().catch(() => 'unavailable') })
    throw error
  }
}
/** Clicks a button inside the template card with this name */
const clickInCard = (name: string, label: string) =>
  page.run(`(() => {
    const card = document.querySelector('[data-template-name=${JSON.stringify(JSON.stringify(name)).slice(1, -1)}]')
    const button = card && card.querySelector('button[aria-label=${JSON.stringify(label)}]')
    if (!button) throw new Error('No ${label} button for ${name}')
    button.click()
  })()`)
const cardText = (name: string) =>
  page.run(`document.querySelector('[data-template-name=${JSON.stringify(JSON.stringify(name)).slice(1, -1)}]')?.innerText ?? ''`) as Promise<string>
const fillTemplateForm = async (name: string, category: string, message: string) => {
  await page.type('input[placeholder="e.g. Follow-up Reminder"]', name)
  await page.run(`(() => {
    const select = [...document.querySelectorAll('select')].find((element) => [...element.options].some((option) => option.value === 'Welcome'))
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
    setter.call(select, ${JSON.stringify(category)})
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })()`)
  await sleep(60)
  await page.type('textarea', message)
}

before(async () => {
  api = await startMockWhatsAppApi()
  process.env.VITE_API_URL = `${api.url}/api`
  process.env.VITE_SOCKET_URL = api.url
  process.env.VITE_GOOGLE_CLIENT_ID = 'synthetic-ui-test'
  const portProbe = createNetServer()
  await new Promise<void>((resolve) => portProbe.listen(0, '127.0.0.1', resolve))
  const address = portProbe.address()
  if (!address || typeof address === 'string') throw new Error('Could not allocate a local Vite port.')
  const port = address.port
  await new Promise<void>((resolve, reject) => portProbe.close((error) => error ? reject(error) : resolve()))
  siteUrl = `http://127.0.0.1:${port}`
  viteProcess = spawn(process.execPath, [join(process.cwd(), 'node_modules/vite/bin/vite.js'), '--config', 'ui-tests/whatsapp/vite.test.config.ts', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd: process.cwd(),
    env: process.env,
    stdio: 'ignore',
  })
  await waitFor(async () => {
    try { return (await fetch(siteUrl)).ok } catch { return false }
  }, 'Vite to start', COLD_START_MS)
  page = await openBrowser(signInScript({
    id: 'whatsapp-user', name: 'Test Agent', email: 'agent@example.test',
    role: { id: 'whatsapp-role', name: 'superadmin', status: 'ACTIVE' },
    permissions: ['WHATSAPP_CHAT_VIEW', 'WHATSAPP_CHAT_REPLY', 'WHATSAPP_CHAT_VIEW_UNMATCHED', 'LEADS_CREATE', 'LEADS_VIEW_ALL', 'WHATSAPP_TEMPLATES_VIEW', 'SYSTEM_CONFIG', 'WHATSAPP_CHAT_CLEAR'],
    isOnboarded: true, isActive: true, workspaceId: 'whatsapp-workspace',
    workspace: { id: 'whatsapp-workspace', companyName: 'Synthetic Workspace' },
  }), [
    // A made-up microphone (a tone) that needs no permission prompt, for the voice message tests
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--autoplay-policy=no-user-gesture-required',
  ])
  // Warm-up: the first page compiles every module the later tests need
  await page.goto(`${siteUrl}/leads/whatsapp?chat=wa-chat-1`, COLD_START_MS)
  await page.goto(`${siteUrl}/settings/whatsapp-templates`, COLD_START_MS)
  await page.goto(`${siteUrl}/leads`, COLD_START_MS)
})

after(async () => {
  await page?.close()
  viteProcess?.kill()
  api?.stop()
})

beforeEach(() => {
  api.reset()
  page.pageErrors.length = 0
})

afterEach(() => assert.deepEqual(page.pageErrors, []))

describe('WhatsApp replies in the existing chat view', () => {
  beforeEach(async () => {
    await open('/leads/whatsapp?chat=wa-chat-1')
    await waitFor(() => page.has('[data-testid="whatsapp-reply-input"]'), 'WhatsApp reply input', STEP_MS)
  })

  it('prevents empty replies and shows a successful sent state', async () => {
    assert.equal(await page.run('document.querySelector("[data-testid=whatsapp-send]").disabled'), true)
    await page.type('[data-testid="whatsapp-reply-input"]', 'Thanks, Asha')
    assert.equal(await page.run('document.querySelector("[data-testid=whatsapp-send]").disabled'), false)
    await page.click('[data-testid="whatsapp-send"]', 'Send')
    await waitFor(() => bodyText().then((text) => text.includes('Thanks, Asha') && text.includes('Sent')), 'the sent message')
    assert.deepEqual(api.replies, ['Thanks, Asha'])
  })

  it('offers the existing Add Lead flow for an unmatched customer', async () => {
    assert.ok(await page.has('[data-testid="whatsapp-add-lead"]'))
    assert.match(await bodyText(), /\+919000000001/)
  })

  it('shows the failed state and API policy error without losing the draft message', async () => {
    api.setFailure(true)
    await page.type('[data-testid="whatsapp-reply-input"]', 'A reply outside the window')
    await page.click('[data-testid="whatsapp-send"]', 'Send')
    await waitFor(() => bodyText().then((text) => text.includes('Failed to send')), 'the failed message state')
    assert.match(await bodyText(), /24-hour customer service window is closed/)
    assert.deepEqual(api.replies, [])
  })
})

describe('Welcome templates', () => {
  beforeEach(async () => {
    await open('/settings/whatsapp-templates')
    await waitForText('Welcome message:', 'the welcome status panel')
  })

  it('creates a Welcome template as inactive, then activates it', async () => {
    assert.match(await page.text('[data-testid="welcome-status"]'), /none active/)
    await page.click('button', 'Create Template')
    await fillTemplateForm('Greeting', 'Welcome', 'Hi {{lead_name}}, thanks for contacting us!')
    // The status cannot be set to active while creating a Welcome template
    assert.equal(await page.run(`document.querySelector('select[aria-label="Status"]').disabled`), true)
    await waitForText('Saved as inactive')
    await page.click('button[type="submit"]', 'Create')
    await waitFor(() => cardText('Greeting').then((text) => text.includes('Welcome')), 'the new template card', STEP_MS)
    assert.deepEqual(api.templates.map(({ name, category, status }) => [name, category, status]), [['Greeting', 'Welcome', 'INACTIVE']])
    assert.doesNotMatch(await cardText('Greeting'), /Active welcome reply/)

    await clickInCard('Greeting', 'Activate')
    await waitFor(() => cardText('Greeting').then((text) => text.includes('Active welcome reply')), 'the active badge', STEP_MS)
    assert.equal(api.templates[0].status, 'ACTIVE')
    assert.match(await page.text('[data-testid="welcome-status"]'), /"Greeting" is the active one.*if an administrator switched that on/)

    // A second Welcome template replaces the first only when it is activated
    await page.click('button', 'Create Template')
    await fillTemplateForm('Greeting two', 'Welcome', 'Hello again!')
    await page.click('button[type="submit"]', 'Create')
    await waitFor(() => cardText('Greeting two').then(Boolean), 'the second card', STEP_MS)
    assert.equal(api.templates.find(({ name }) => name === 'Greeting')?.status, 'ACTIVE')
    await clickInCard('Greeting two', 'Activate')
    await waitFor(() => cardText('Greeting two').then((text) => text.includes('Active welcome reply')), 'the second active badge', STEP_MS)
    await waitFor(() => cardText('Greeting').then((text) => !text.includes('Active welcome reply')), 'the first one deactivated', STEP_MS)
    assert.deepEqual(api.templates.filter(({ status }) => status === 'ACTIVE').map(({ name }) => name), ['Greeting two'])
  })

  it('edits the active Welcome template and deletes it', async () => {
    await page.click('button', 'Create Template')
    await fillTemplateForm('Hello', 'Welcome', 'Old welcome text')
    await page.click('button[type="submit"]', 'Create')
    await waitFor(() => cardText('Hello').then(Boolean), 'the card', STEP_MS)
    await clickInCard('Hello', 'Activate')
    await waitFor(() => cardText('Hello').then((text) => text.includes('Active welcome reply')), 'the active badge', STEP_MS)

    await clickInCard('Hello', 'Edit Template')
    await waitFor(() => page.has('textarea'), 'the edit form', STEP_MS)
    await page.type('textarea', 'New welcome text for {{lead_name}}')
    await page.click('button[type="submit"]', 'Save')
    await waitFor(() => Promise.resolve(api.templates[0]?.message === 'New welcome text for {{lead_name}}'), 'the saved text', STEP_MS)
    assert.equal(api.templates[0].status, 'ACTIVE')
    await waitFor(() => cardText('Hello').then((text) => text.includes('Active welcome reply')), 'still active after editing', STEP_MS)

    await clickInCard('Hello', 'Delete Template')
    await waitFor(() => Promise.resolve(api.templates.length === 0), 'the deletion', STEP_MS)
    await waitFor(() => page.text('[data-testid="welcome-status"]').then((text) => text.includes('none active')), 'no active welcome', STEP_MS)
  })
})

describe('Add Lead from an unmatched chat, and automatic matching', () => {
  const nameInput = 'input[placeholder="Enter lead or account name"]'

  it('opens the existing lead form with the WhatsApp name and number filled in', async () => {
    await open('/leads/whatsapp?chat=wa-chat-1')
    await page.click('[data-testid="whatsapp-add-lead"]', 'Add Lead')
    await waitFor(() => page.has(nameInput), 'the lead form', STEP_MS)
    await waitFor(() => page.run(`document.querySelector(${JSON.stringify(nameInput)}).value === 'Asha Nair'`), 'the prefilled name', STEP_MS)
    const hasNumber = await page.run(`[...document.querySelectorAll('input')].some((input) => input.value.replace(/\\D/g, '') === '9000000001')`)
    assert.equal(hasNumber, true)
    assert.match(await bodyText(), /\+91/)
    // The name stays editable
    await page.type(nameInput, 'Asha Nair Exports')
    assert.equal(await page.run(`document.querySelector(${JSON.stringify(nameInput)}).value`), 'Asha Nair Exports')
  })

  it('creating the lead links the chat and shows the lead name', async () => {
    await open('/leads/whatsapp?chat=wa-chat-1')
    await page.click('[data-testid="whatsapp-add-lead"]', 'Add Lead')
    await waitFor(() => page.run(`document.querySelector(${JSON.stringify(nameInput)})?.value === 'Asha Nair'`), 'the prefilled form', STEP_MS)
    await page.type(nameInput, 'Asha Nair Exports')
    await page.click('button[type="submit"]', '')
    await waitFor(() => Promise.resolve(api.createdLeadPayloads.length === 1), 'the lead to be created', STEP_MS)
    assert.equal(api.createdLeadPayloads[0].name, 'Asha Nair Exports')
    assert.equal(String(api.createdLeadPayloads[0].phone).replace(/\D/g, ''), '919000000001')
    // Back in the chat, now matched
    await waitFor(async () => (await page.run('location.pathname')) === '/leads/whatsapp', 'the chat to open again', STEP_MS)
    await waitFor(() => bodyText().then((text) => text.includes('Asha Nair Exports') && text.includes('Open lead')), 'the matched chat header', STEP_MS)
    assert.equal(await page.has('[data-testid="whatsapp-add-lead"]'), false)
  })

  it('a lead created elsewhere moves the chat out of Unmatched without a reload', async () => {
    await open('/leads/whatsapp')
    await page.click('button[aria-pressed]', 'Unmatched')
    await waitForText('Asha Nair', 'the unmatched chat')
    await waitFor(() => Promise.resolve(api.connectedSockets() > 0), 'the realtime connection', STEP_MS)
    const marker = await page.run('window.__noReload = Math.random()')
    api.matchFromElsewhere('Asha Nair Holdings')
    await waitForText('No unmatched chats.', 'the chat to leave the Unmatched filter')
    await page.click('button[aria-pressed]', 'Leads')
    await waitForText('Asha Nair Holdings', 'the CRM lead name')
    assert.equal(await page.run('window.__noReload'), marker)
  })
})

// ---------------------------------------------------------------- files, voice messages and unread counts

const FIXTURES = join(process.cwd(), 'ui-tests', 'whatsapp', 'fixtures')
const scratch = mkdtempSync(join(tmpdir(), 'seeakk-whatsapp-files-'))
after(() => rmSync(scratch, { recursive: true, force: true }))

/** Chooses a file in a file input, as the file picker does */
const chooseFile = async (selector: string, filePath: string) => {
  const { result: { root } } = await page.command('DOM.getDocument', { depth: 0 })
  const { result: { nodeId } } = await page.command('DOM.querySelector', { nodeId: root.nodeId, selector })
  assert.ok(nodeId, `no ${selector}`)
  await page.command('DOM.setFileInputFiles', { nodeId, files: [filePath] })
  await sleep(150)
}
const badges = () =>
  page.run(`[...document.querySelectorAll('[data-testid="whatsapp-unread"]')].map((badge) => badge.closest('[data-chat-id]').dataset.chatId + ':' + badge.textContent)`) as Promise<string[]>
const clickButton = (label: string, within = 'body') =>
  page.run(`(() => {
    const button = [...document.querySelectorAll(${JSON.stringify(within)} + ' button')].find((element) => element.getAttribute('aria-label') === ${JSON.stringify(label)} || element.innerText.trim() === ${JSON.stringify(label)})
    if (!button) throw new Error('No button ' + ${JSON.stringify(label)})
    button.click()
  })()`)
const openChat1 = async () => {
  await open('/leads/whatsapp?chat=wa-chat-1')
  await waitFor(() => page.has('[data-testid="whatsapp-attach"]'), 'the composer', STEP_MS)
}

describe('Files, voice messages and unread counts', () => {
  beforeEach(async () => {
    api.enableFiles()
    await page.resize(1280, 900)
  })

  it('shows each chat\'s unread count, 99+ above 99, in every filter, and clears it when the chat is read', async () => {
    api.setUnread('wa-chat-1', 3)
    api.setUnread('wa-chat-2', 120)
    await open('/leads/whatsapp')
    await waitFor(async () => (await badges()).length === 2, 'two unread badges', STEP_MS)
    assert.deepEqual(await badges(), ['wa-chat-1:3', 'wa-chat-2:99+'])
    assert.equal(await page.run(`document.querySelector('[data-testid="whatsapp-unread"]').getAttribute('aria-label')`), '3 unread messages')
    await clickButton('Unmatched')
    await waitFor(async () => (await page.run(`document.querySelector('[aria-label="Filter chats"] button[aria-pressed="true"]')?.innerText`)) === 'Unmatched', 'the Unmatched filter', STEP_MS)
    assert.deepEqual(await badges(), ['wa-chat-1:3', 'wa-chat-2:99+'])
    await clickButton('From ads')
    await waitFor(async () => (await badges()).join() === 'wa-chat-2:99+', 'the From ads filter', STEP_MS)
    await clickButton('All', '[aria-label="Filter chats"]')

    // Opening the chat reads it up to its newest customer message
    await page.click('[data-chat-id="wa-chat-1"] button')
    await waitFor(() => api.readCalls.some(({ chatId, throughMessageId }) => chatId === 'wa-chat-1' && throughMessageId === 'wa-in-1'), 'the chat to be read', STEP_MS)
    await waitFor(async () => (await badges()).join() === 'wa-chat-2:99+', 'the badge to disappear', STEP_MS)

    // A new message while the chat is not open: the badge comes back without a reload
    await page.click('[data-chat-id="wa-chat-2"] button')
    await waitFor(() => api.readCalls.some(({ chatId }) => chatId === 'wa-chat-2'), 'the second chat to be read', STEP_MS)
    api.setUnread('wa-chat-1', 1, true)
    await waitFor(async () => (await badges()).join() === 'wa-chat-1:1', 'the new unread message', STEP_MS)
  })

  it('shows a received photo and opens it full size', async () => {
    await open('/leads/whatsapp?chat=wa-chat-2')
    await waitFor(() => page.run(`(() => { const image = document.querySelector('[data-testid="whatsapp-image"]'); return Boolean(image?.complete && image.naturalWidth > 0) })()`), 'the photo', STEP_MS)
    await waitForText('Our shop front')
    await clickButton('Open the photo')
    await waitFor(() => page.has('[role="dialog"] img, [aria-labelledby^="photo-"] img'), 'the full photo', STEP_MS)
    await clickButton('Close')
    await waitFor(async () => !(await page.has('[aria-labelledby^="photo-"]')), 'the photo to close', STEP_MS)
  })

  it('plays a received video in the chat', async () => {
    await open('/leads/whatsapp?chat=wa-chat-2')
    await waitFor(() => page.has('[data-testid="whatsapp-video-placeholder"]'), 'the video', STEP_MS)
    await page.click('[data-testid="whatsapp-video-placeholder"]')
    await waitFor(() => page.run(`(document.querySelector('[data-testid="whatsapp-video"]')?.readyState ?? 0) >= 1`), 'the video to load', STEP_MS)
    const duration = await page.run(`document.querySelector('[data-testid="whatsapp-video"]').duration`)
    assert.ok(duration > 2.5 && duration < 4, `video length ${duration}`)
    await page.run(`(async () => { const video = document.querySelector('[data-testid="whatsapp-video"]'); video.muted = true; await video.play() })()`)
    await waitFor(() => page.run(`document.querySelector('[data-testid="whatsapp-video"]').currentTime > 0.3`), 'the video to play', STEP_MS)
  })

  it('plays a received voice message with play/pause, progress and its length', async () => {
    await open('/leads/whatsapp?chat=wa-chat-2')
    const player = '[data-message-id="wa-voice"] [data-testid="whatsapp-audio-player"]'
    await waitFor(() => page.has(player), 'the voice message', STEP_MS)
    assert.match(await page.text(player), /0:03/)
    await page.click(`${player} button`)
    await waitFor(() => page.run(`(document.querySelector('${player} audio')?.currentTime ?? 0) > 0.4`), 'the voice message to play', STEP_MS)
    assert.equal(await page.run(`document.querySelector('${player} button').getAttribute('aria-label')`), 'Pause voice message')
    assert.ok(Number(await page.run(`document.querySelector('${player} input[type=range]').value`)) > 0, 'progress moves')
    await page.click(`${player} button`)
    await waitFor(() => page.run(`document.querySelector('${player} audio').paused`), 'the voice message to pause', STEP_MS)
    assert.match(await page.text(player), /0:0\d \/ 0:03/)
  })

  it('shows documents as cards, and a file of unknown type only as a warned download', async () => {
    await open('/leads/whatsapp?chat=wa-chat-2')
    await waitFor(() => page.has('[data-message-id="wa-pdf"] [data-testid="whatsapp-document"]'), 'the document card', STEP_MS)
    assert.match(await page.text('[data-message-id="wa-pdf"]'), /Quotation December\.pdf[\s\S]*PDF · 671 B[\s\S]*Download[\s\S]*Price list/)
    assert.match(await page.text('[data-message-id="wa-unknown"]'), /invoice\.pdf[\s\S]*Unverified file[\s\S]*Open it only if you trust the sender/)
    assert.equal(await page.run(`document.querySelectorAll('[data-message-id="wa-unknown"] img, [data-message-id="wa-unknown"] iframe, [data-message-id="wa-unknown"] embed').length`), 0)
  })

  it('sends a document with a caption, showing upload progress and the sending state', async () => {
    api.delayUploads(1500)
    await openChat1()
    await chooseFile('[data-testid="whatsapp-document-input"]', join(FIXTURES, 'quotation.pdf'))
    await waitFor(() => page.has('[data-testid="whatsapp-attachment"] [data-testid="whatsapp-document"]'), 'the document to send', STEP_MS)
    assert.match(await page.text('[data-testid="whatsapp-attachment"]'), /quotation\.pdf[\s\S]*PDF · 671 B/)
    await page.type('[data-testid="whatsapp-reply-input"]', 'Price list for you')
    await page.click('[data-testid="whatsapp-send"]')
    await waitFor(() => page.has('[data-testid="whatsapp-upload-sending"], [data-testid="whatsapp-upload-progress"]'), 'the upload state', STEP_MS)
    await waitFor(() => page.has('[data-message-id="wa-file-1"] [data-testid="whatsapp-document"]'), 'the sent document', STEP_MS)
    assert.match(await page.text('[data-message-id="wa-file-1"]'), /quotation\.pdf[\s\S]*Price list for you[\s\S]*Mock only · not sent/)
    assert.equal(await page.has('[data-testid="whatsapp-attachment"]'), false)
    assert.deepEqual(
      (({ fileName, caption, voice }) => ({ fileName, caption, voice }))(api.uploads[0]),
      { fileName: 'quotation.pdf', caption: 'Price list for you', voice: false },
    )
    assert.equal(api.uploads[0].head.toString('latin1', 0, 5), '%PDF-')
  })

  it('previews a photo before sending; it can be removed and replaced by a video', async () => {
    await openChat1()
    await chooseFile('[data-testid="whatsapp-media-input"]', join(FIXTURES, 'photo.jpg'))
    await waitFor(() => page.run(`Boolean(document.querySelector('img[alt="Photo to send"]')?.naturalWidth)`), 'the photo preview', STEP_MS)
    assert.match(await page.text('[data-testid="whatsapp-attachment-name"]'), /photo\.jpg · 9 KB/)
    await clickButton('Remove the file')
    await waitFor(async () => !(await page.has('[data-testid="whatsapp-attachment"]')), 'the photo to be removed', STEP_MS)
    await chooseFile('[data-testid="whatsapp-media-input"]', join(FIXTURES, 'photo.jpg'))
    await waitFor(() => page.has('img[alt="Photo to send"]'), 'the photo again', STEP_MS)
    // Replace: the same button opens the picker; choosing in the input replaces the file
    await chooseFile('[data-testid="whatsapp-media-input"]', join(FIXTURES, 'video.mp4'))
    await waitFor(() => page.has('[data-testid="whatsapp-attachment"] video'), 'the video preview', STEP_MS)
    await page.click('[data-testid="whatsapp-send"]')
    await waitFor(() => api.uploads.length === 1, 'the video upload', STEP_MS)
    assert.deepEqual([api.uploads[0].fileName, api.uploads[0].contentType], ['video.mp4', 'video/mp4'])
    await waitFor(() => page.has('[data-message-id="wa-file-1"]'), 'the sent video', STEP_MS)
  })

  it('refuses unsupported and too large files before anything is uploaded', async () => {
    await openChat1()
    const program = join(scratch, 'setup.exe')
    writeFileSync(program, Buffer.from('MZ synthetic'))
    await chooseFile('[data-testid="whatsapp-document-input"]', program)
    await waitFor(() => page.has('[data-testid="whatsapp-composer-error"]'), 'the type error', STEP_MS)
    assert.match(await page.text('[data-testid="whatsapp-composer-error"]'), /Choose a PDF, Word, Excel, PowerPoint or text/)
    const big = join(scratch, 'big.jpg')
    writeFileSync(big, Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(6 * 1024 * 1024)]))
    await chooseFile('[data-testid="whatsapp-media-input"]', big)
    await waitFor(async () => /Photos can be up to 5 MB/.test(await page.text('[data-testid="whatsapp-composer-error"]')), 'the size error', STEP_MS)
    assert.equal(await page.has('[data-testid="whatsapp-attachment"]'), false)
    assert.equal(api.uploads.length, 0)
  })

  it('keeps the file after a failed upload, and Retry sends it', async () => {
    api.failUploads(1)
    await openChat1()
    await chooseFile('[data-testid="whatsapp-media-input"]', join(FIXTURES, 'photo.jpg'))
    await waitFor(() => page.has('img[alt="Photo to send"]'), 'the photo preview', STEP_MS)
    await page.click('[data-testid="whatsapp-send"]')
    await waitFor(() => page.has('[data-testid="whatsapp-upload-failed"]'), 'the failed upload', STEP_MS)
    assert.match(await page.text('[data-testid="whatsapp-upload-failed"]'), /Not sent\./)
    assert.equal(await page.has('img[alt="Photo to send"]'), true, 'the file is kept')
    await clickButton('Retry', '[data-testid="whatsapp-upload-failed"]')
    await waitFor(() => api.uploads.length === 1, 'the retried upload', STEP_MS)
    await waitFor(async () => !(await page.has('[data-testid="whatsapp-attachment"]')), 'the composer to clear', STEP_MS)
  })

  it('records a voice message: timer, stop, preview, then sends it as a voice note', async () => {
    await openChat1()
    await page.click('[data-testid="whatsapp-record"]')
    await waitFor(() => page.has('[data-testid="whatsapp-recording"]'), 'the recording', STEP_MS)
    assert.equal(await page.text('[data-testid="whatsapp-recording-time"]'), '0:00')
    await waitFor(async () => (await page.text('[data-testid="whatsapp-recording-time"]')) === '0:02', 'the timer to reach 0:02', STEP_MS)
    await clickButton('Stop')
    await waitFor(() => page.has('[data-testid="whatsapp-attachment"] [data-testid="whatsapp-audio-player"] audio'), 'the preview', STEP_MS)
    assert.match(await page.text('[data-testid="whatsapp-attachment-name"]'), /Voice message · 0:0[2-4]/)
    // The recording holds sound for (about) its whole length
    const recorded = await page.run(`(async () => {
      const blob = await (await fetch(document.querySelector('[data-testid="whatsapp-attachment"] audio').src)).blob()
      return (await new AudioContext().decodeAudioData(await blob.arrayBuffer())).duration
    })()`)
    assert.ok(recorded > 1.2, `recorded ${recorded} s of sound`)
    assert.equal(await page.run(`document.querySelector('[data-testid="whatsapp-reply-input"]').disabled`), true, 'no caption on voice')
    // Preview plays
    await page.click('[data-testid="whatsapp-attachment"] [data-testid="whatsapp-audio-player"] button')
    await waitFor(() => page.run(`document.querySelector('[data-testid="whatsapp-attachment"] audio').currentTime > 0.2`), 'the preview to play', STEP_MS)
    await page.click('[data-testid="whatsapp-send"]')
    await waitFor(() => api.uploads.length === 1, 'the voice upload', STEP_MS)
    const [upload] = api.uploads
    assert.equal(upload.voice, true)
    assert.ok(Number(upload.durationSec) >= 1)
    // Chrome records WebM/Opus (the backend turns it into OGG/Opus); Firefox records OGG directly
    if (upload.fileName === 'voice-message.webm') assert.deepEqual([...upload.head.subarray(0, 4)], [0x1a, 0x45, 0xdf, 0xa3])
    else assert.equal(upload.fileName, 'voice-message.ogg')
    await waitFor(() => page.has('[data-message-id="wa-file-1"] [data-testid="whatsapp-audio-player"]'), 'the sent voice message', STEP_MS)
  })

  it('cancels a recording without keeping it', async () => {
    await openChat1()
    await page.click('[data-testid="whatsapp-record"]')
    await waitFor(() => page.has('[data-testid="whatsapp-recording"]'), 'the recording', STEP_MS)
    await sleep(600)
    await clickButton('Cancel')
    await waitFor(async () => !(await page.has('[data-testid="whatsapp-recording"]')), 'the recording to stop', STEP_MS)
    await sleep(300)
    assert.equal(await page.has('[data-testid="whatsapp-attachment"]'), false)
    assert.equal(api.uploads.length, 0)
  })

  it('explains a blocked microphone instead of failing silently', async () => {
    await openChat1()
    // The browser refuses the microphone exactly as it does when the user blocks it (this Chrome runs with a
    // made-up microphone that is always allowed, so the refusal is made here)
    await page.run(`navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'))`)
    await page.click('[data-testid="whatsapp-record"]')
    await waitFor(() => page.has('[data-testid="whatsapp-composer-error"]'), 'the microphone error', STEP_MS)
    assert.match(await page.text('[data-testid="whatsapp-composer-error"]'), /Microphone access is blocked/)
    assert.equal(await page.has('[data-testid="whatsapp-recording"]'), false)
    // Without MediaRecorder: a clear message instead of a dead button
    await page.run(`delete window.MediaRecorder; window.MediaRecorder = undefined`)
    await page.click('[data-testid="whatsapp-record"]')
    await waitFor(async () => /cannot record voice messages/.test(await page.text('[data-testid="whatsapp-composer-error"]')), 'the unsupported message', STEP_MS)
  })

  it('keeps the reply box usable on a phone', async () => {
    await page.resize(360, 740, true)
    try {
      await openChat1()
      // Measured against the width the page lays out at (a notice of the app shell can make Chrome zoom the
      // window itself out, which is not the chat's layout)
      const layout = await page.run(`(() => {
        const width = document.documentElement.clientWidth
        const box = (selector) => document.querySelector(selector).getBoundingClientRect()
        const fits = (selector) => { const r = box(selector); return r.left >= 0 && r.right <= width + 0.5 }
        return {
          width,
          panelFits: fits('form:has([data-testid="whatsapp-reply-input"])'),
          buttons: ['[data-testid="whatsapp-attach"]', '[data-testid="whatsapp-record"]', '[data-testid="whatsapp-send"]'].map((selector) => fits(selector) && box(selector).width >= 44 && box(selector).height >= 44),
          input: box('[data-testid="whatsapp-reply-input"]').width,
        }
      })()`)
      assert.equal(layout.width, 360)
      assert.equal(layout.panelFits, true, 'the reply row fits the phone')
      assert.deepEqual(layout.buttons, [true, true, true], 'attach, microphone and send are whole 44 px touch targets: ' + JSON.stringify(await page.run(`['attach', 'record', 'send'].map((id) => { const r = document.querySelector('[data-testid="whatsapp-' + id + '"]').getBoundingClientRect(); return [id, Math.round(r.left), Math.round(r.right), Math.round(r.width), Math.round(r.height)] })`)))
      assert.ok(layout.input >= 150, `reply box ${layout.input}px wide`)
      // A chosen photo and its caption still fit
      await chooseFile('[data-testid="whatsapp-media-input"]', join(FIXTURES, 'photo.jpg'))
      await waitFor(() => page.has('img[alt="Photo to send"]'), 'the photo preview', STEP_MS)
      assert.equal(await page.run(`(() => { const r = document.querySelector('[data-testid="whatsapp-attachment"]').getBoundingClientRect(); return r.left >= 0 && r.right <= document.documentElement.clientWidth + 0.5 })()`), true)
    } finally {
      await page.resize(1280, 900)
    }
  })
})

const chooseOption = async (selector: string, value: string) => {
  await waitFor(() => page.run(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); return Boolean(e && !e.disabled && [...e.options].some((o) => o.value === ${JSON.stringify(value)})) })()`), `${selector} = ${value}`, STEP_MS)
  await page.run(`(() => {
    const select = document.querySelector(${JSON.stringify(selector)})
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, ${JSON.stringify(value)})
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })()`)
  await sleep(60)
}
const replyValue = () => page.run(`document.querySelector('[data-testid="whatsapp-reply-input"]').value`) as Promise<string>
const optionNames = () =>
  page.run(`[...document.querySelectorAll('[data-testid="whatsapp-template-option"]')].map((o) => o.querySelector('span span').textContent + (o.getAttribute('aria-selected') === 'true' ? '*' : ''))`) as Promise<string[]>
const CTRL = 2

describe('Saved replies (@), Clear Chat and automatic messages', () => {
  it('picks several Thank You templates with the keyboard and inserts them in picking order', async () => {
    await openChat1()
    await page.type('[data-testid="whatsapp-reply-input"]', 'Hi @th')
    await waitFor(async () => (await optionNames()).length === 2, 'the two matching templates', STEP_MS)
    assert.deepEqual(await optionNames(), ['Thanks short', 'Thanks long'])
    await page.press('ArrowDown', 40)
    await page.press('Enter', 13)
    await page.press('ArrowUp', 38)
    await page.press('Enter', 13)
    assert.deepEqual(await optionNames(), ['Thanks short*', 'Thanks long*'])
    await page.press('Enter', 13, CTRL)
    await waitFor(async () => !(await page.has('[data-testid="whatsapp-template-picker"]')), 'the menu to close', STEP_MS)
    assert.equal(await replyValue(), 'Hi Thanks for choosing us, Asha Nair. Call us any time.\n\nThank you Asha Nair!')
    assert.deepEqual(api.replies, [], 'nothing is sent until Send')
  })

  it('picks a template with the mouse; Escape closes the menu and keeps the text', async () => {
    await openChat1()
    await page.type('[data-testid="whatsapp-reply-input"]', '@')
    await waitFor(async () => (await optionNames()).length === 3, 'all three templates', STEP_MS)
    await page.click('[data-testid="whatsapp-template-option"]', 'Review request')
    assert.deepEqual(await optionNames(), ['Thanks short', 'Thanks long', 'Review request*'])
    await page.click('[data-testid="whatsapp-template-add"]', 'Add')
    await waitFor(async () => (await replyValue()) === 'Could you rate us, Asha Nair?', 'the inserted template', STEP_MS)

    await page.type('[data-testid="whatsapp-reply-input"]', 'See @zz')
    await waitForText('No Thank You template matches "zz".')
    await page.press('Escape', 27)
    await waitFor(async () => !(await page.has('[data-testid="whatsapp-template-picker"]')), 'the menu to close', STEP_MS)
    assert.equal(await replyValue(), 'See @zz')
  })

  it('Clear Chat asks first, removes the messages from SEEAKK only and shows the empty chat', async () => {
    await openChat1()
    await waitForText('Hello from the customer')
    await page.click('[data-testid="whatsapp-clear-chat"]')
    await waitFor(() => page.has('[data-testid="whatsapp-clear-dialog"]'), 'the confirmation', STEP_MS)
    assert.match(await page.text('[data-testid="whatsapp-clear-dialog"]'), /SEEAKK/)
    assert.deepEqual(api.clearCalls, [], 'nothing is removed before confirming')
    await page.click('[data-testid="whatsapp-clear-confirm"]')
    await waitFor(() => page.has('[data-testid="whatsapp-no-messages"]'), 'the empty chat', STEP_MS)
    assert.deepEqual(api.clearCalls, ['wa-chat-1'])
    assert.ok(!(await bodyText()).includes('Hello from the customer'))
    assert.ok(await page.has('[data-testid="whatsapp-retention-note"]'))
  })

  it('switches automatic messages and chooses the Thank You template', async () => {
    await open('/settings/whatsapp')
    await waitFor(() => page.has('[data-testid="automation-welcomeOnLeadCreated"]'), 'the automatic messages', STEP_MS)
    assert.equal(await page.run(`document.querySelector('[data-testid="automation-welcomeOnFirstMessage"]').getAttribute('aria-checked')`), 'false')
    assert.match(await bodyText(), /first message, they automatically get your active Welcome template/)
    await page.click('[data-testid="automation-welcomeOnLeadCreated"]')
    await waitFor(() => Promise.resolve(api.automationUpdates.length === 1), 'the saved switch', STEP_MS)
    await page.click('[data-testid="automation-thankYouOnLeadClosed"]')
    await waitFor(() => Promise.resolve(api.automationUpdates.length === 2), 'the second switch', STEP_MS)
    await chooseOption('[data-testid="automation-thank-you-template"]', 'tpl-thanks-2')
    await waitFor(() => Promise.resolve(api.automationUpdates.length === 3), 'the chosen template', STEP_MS)
    assert.deepEqual(api.automationUpdates, [{ welcomeOnLeadCreated: true }, { thankYouOnLeadClosed: true }, { thankYouTemplateId: 'tpl-thanks-2' }])
  })
})

describe('Templates that are sent automatically', () => {
  it('a user without the settings permission sees them but cannot change them or create new ones', async () => {
    const input = (name: string, category: string) => fetch(`${api.url}/api/whatsapp-templates`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, category, message: 'Hello' }) })
    await input('Greeting', 'Welcome')
    await input('Thanks', 'Thank You')
    await input('Plain', 'General')
    const editor = { ...USER, role: { ...USER.role, name: 'Sales' }, permissions: ['LEADS_VIEW_ALL', 'WHATSAPP_TEMPLATES_VIEW', 'WHATSAPP_TEMPLATES_EDIT'] }
    api.signInAs(editor)
    try {
      await page.run(`localStorage.setItem('user', ${JSON.stringify(JSON.stringify(editor))})`)
      await open('/settings/whatsapp-templates')
      await waitFor(() => cardText('Plain').then(Boolean), 'the templates', STEP_MS)
      assert.match(await cardText('Greeting'), /Only an administrator/)
      assert.match(await cardText('Thanks'), /Only an administrator/)
      assert.doesNotMatch(await cardText('Plain'), /Only an administrator/)
      assert.equal(await page.count('button[aria-label="Edit Template"]'), 1)
      assert.equal(await page.count('button[aria-label="Delete Template"]'), 1)
      await page.click('button', 'Create Template')
      await waitFor(() => page.has('button[type="submit"]'), 'the form', STEP_MS)
      const options = await page.run(`[...document.querySelectorAll('form option')].map(({ value }) => value).join()`)
      assert.match(String(options), /General/)
      assert.doesNotMatch(String(options), /Welcome|Thank You/)
    } finally {
      await page.run(`localStorage.setItem('user', ${JSON.stringify(JSON.stringify(USER))})`)
    }
  })
})

describe('Team inbox: assignment, the salesperson view and Embedded Signup', () => {
  it('a manager assigns and reassigns a chat and is told whether the customer was introduced', async () => {
    await openChat1()
    await waitFor(() => page.has('[data-testid="whatsapp-assignee-select"]'), 'the assignment control', STEP_MS)
    assert.match(await page.text('[data-testid="whatsapp-assignment-bar"]'), /Replies are sent from your company's WhatsApp number/)
    await chooseOption('[data-testid="whatsapp-assignee-select"]', 'user-asha')
    await waitForText('The customer was introduced to Asha Sales.')
    await waitFor(() => page.text('[data-chat-id="wa-chat-1"] [data-testid="whatsapp-chat-assignee"]').then((text) => text.includes('Asha Sales')), 'the list to show the salesperson', STEP_MS)
    await chooseOption('[data-testid="whatsapp-assignee-select"]', 'whatsapp-sales')
    await waitForText('Ravi Sales has no phone number in their SEEAKK profile, so no introduction was sent.')
    await chooseOption('[data-testid="whatsapp-assignee-select"]', '')
    await waitForText('The chat is back in the unassigned inbox.')
    assert.deepEqual(api.assignCalls, ['user-asha', 'whatsapp-sales', null])
  })

  it('filters the inbox by mine, unassigned and salesperson', async () => {
    api.assign('user-asha')
    await open('/leads/whatsapp')
    await waitFor(() => page.has('[data-chat-id="wa-chat-1"]'), 'the chat', STEP_MS)
    await page.click('[data-testid="whatsapp-scope-unassigned"]')
    await waitForText('Every chat has a salesperson.')
    assert.equal(api.listQueries.at(-1)?.scope, 'unassigned')
    await page.click('[data-testid="whatsapp-scope-all"]')
    await chooseOption('[data-testid="whatsapp-salesperson-filter"]', 'whatsapp-sales')
    await waitFor(() => Promise.resolve(api.listQueries.at(-1)?.assignedToId === 'whatsapp-sales'), 'the salesperson filter', STEP_MS)
    await waitFor(async () => !(await page.has('[data-chat-id="wa-chat-1"]')), 'Asha\'s chat to be hidden', STEP_MS)
    await chooseOption('[data-testid="whatsapp-salesperson-filter"]', 'user-asha')
    await waitFor(() => page.has('[data-chat-id="wa-chat-1"]'), 'Asha\'s chat', STEP_MS)
  })

  it('a salesperson sees who handles the chat, cannot assign, clear or see the unassigned inbox', async () => {
    api.signInAs(SALES_USER)
    api.assign('whatsapp-sales')
    await page.run(`localStorage.setItem('user', ${JSON.stringify(JSON.stringify(SALES_USER))})`)
    try {
      await open('/leads/whatsapp?chat=wa-chat-1')
      await waitFor(() => page.has('[data-testid="whatsapp-assignee"]'), 'the salesperson indicator', STEP_MS)
      assert.equal(await page.text('[data-testid="whatsapp-assignee"]'), 'Handled by Ravi Sales')
      assert.equal(await page.has('[data-testid="whatsapp-assignee-select"]'), false)
      assert.equal(await page.has('[data-testid="whatsapp-clear-chat"]'), false)
      assert.equal(await page.has('[data-testid="whatsapp-scope-unassigned"]'), false)
      assert.equal(await page.has('[data-testid="whatsapp-salesperson-filter"]'), false)
      await page.click('[data-testid="whatsapp-scope-mine"]')
      await waitFor(() => Promise.resolve(api.listQueries.at(-1)?.scope === 'mine'), 'the Mine filter', STEP_MS)
      await waitFor(() => page.has('[data-chat-id="wa-chat-1"]'), 'the assigned chat', STEP_MS)
    } finally {
      await page.run(`localStorage.setItem('user', ${JSON.stringify(JSON.stringify(USER))})`)
    }
  })

  it('connects a test number with Embedded Signup in mock mode and sets automatic assignment', async () => {
    await open('/settings/whatsapp')
    await waitFor(() => page.has('[data-testid="whatsapp-embedded-signup"]'), 'the signup', STEP_MS)
    await page.click('[data-testid="whatsapp-coexistence"]')
    await page.click('[data-testid="whatsapp-embedded-signup-start"]', 'Connect a test number')
    await waitForText('Yes (Coexistence)')
    assert.equal(api.signups.length, 1)
    assert.deepEqual([api.signups[0].code, api.signups[0].coexistence, 'pin' in api.signups[0]], ['mock-code', true, false])
    assert.match(String(api.signups[0].phoneNumberId), /^\d{15}$/)
    assert.match(await bodyText(), /Test mode/)

    await waitFor(() => page.has('[data-testid="assignment-mode"]'), 'the team inbox settings', STEP_MS)
    await chooseOption('[data-testid="assignment-mode"]', 'ROUND_ROBIN')
    await waitFor(async () => (await page.count('[data-testid="assignment-pool-user"]')) === 2, 'the salespeople', STEP_MS)
    assert.match(await page.text('[data-testid="whatsapp-assignment-settings"]'), /no phone number/)
    await page.click('[data-testid="assignment-pool-user"]')
    await waitFor(() => Promise.resolve(api.assignmentUpdates.length === 2), 'the pool', STEP_MS)
    // Off until an administrator switches it on; only then is there a text to write
    assert.equal(await page.run(`document.querySelector('[data-testid="assignment-intro-switch"]').getAttribute('aria-checked')`), 'false')
    assert.equal(await page.has('[data-testid="assignment-intro-text"]'), false)
    assert.match(await page.text('[data-testid="whatsapp-assignment-settings"]'), /name and phone number[\s\S]*Off unless you switch it on/)
    await page.click('[data-testid="assignment-intro-switch"]')
    await waitFor(() => page.has('[data-testid="assignment-intro-text"]'), 'the introduction text field', STEP_MS)
    await page.type('[data-testid="assignment-intro-text"]', 'Hi {{lead_name}}, {{salesperson_name}} will call you.')
    await page.click('[data-testid="assignment-intro-save"]')
    await waitFor(() => Promise.resolve(api.assignmentUpdates.length === 4), 'the introduction text', STEP_MS)
    assert.deepEqual(api.assignmentUpdates, [
      { autoAssignMode: 'ROUND_ROBIN' },
      { autoAssignUserIds: ['user-asha'] },
      { introOnAssign: true },
      { introTemplate: 'Hi {{lead_name}}, {{salesperson_name}} will call you.', introMetaTemplateName: null, introMetaTemplateLanguage: null },
    ])
  })
})
