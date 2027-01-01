// Runs the built CRM in Chrome against a pretend backend.
// No real backend, database or AI is ever contacted.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import { build } from 'vite'
import { openBrowser, sleep, waitFor } from './browser.ts'
import type { Browser } from './browser.ts'
import { serveFolder, signInScript, startCrm, USER } from './servers.ts'

// A pretend microphone and voice. Like Chrome, stop() delivers the last words
// once more before it ends.
const FAKE_SPEECH = `
window.spoken = []
window.voices = []
window.SpeechRecognition = window.webkitSpeechRecognition = class {
  start() { window.mic = this }
  stop() {
    setTimeout(() => {
      if (this.last) this.hear(this.last)
      setTimeout(() => this.onend?.(), 10)
    }, 10)
  }
  abort() { this.aborted = true; setTimeout(() => this.onend?.(), 10) }
  hear(...parts) {
    this.last = parts.join(' ')
    this.onresult?.({ results: parts.map((transcript) => [{ transcript }]) })
  }
  finish(text) { this.hear(text); this.stop() }
}
Object.defineProperty(window, 'speechSynthesis', { value: {
  cancel() { clearTimeout(this.timer) },
  getVoices() { return window.voices },
  speak(u) {
    window.spoken.push(u.text)
    window.spokenLang = u.lang
    this.timer = setTimeout(() => { u.onstart?.(); this.timer = setTimeout(() => u.onend?.(), 150) }, 5)
  },
} })
`

describe('assistant in the CRM', () => {
  let api: Awaited<ReturnType<typeof startCrm>>
  let site: Awaited<ReturnType<typeof serveFolder>>
  let page: Browser
  const folder = mkdtempSync(join(tmpdir(), 'seeakk-crm-build-'))

  before(async () => {
    api = await startCrm()
    process.env.VITE_API_URL = `${api.url}/api`
    process.env.VITE_GOOGLE_CLIENT_ID = 'test'
    process.env.VITE_ASSISTANT_MODE = 'live'
    await build({
      logLevel: 'error',
      build: { outDir: folder, emptyOutDir: true },
    })
    site = await serveFolder(folder)
    page = await openBrowser(FAKE_SPEECH + signInScript())
  })

  after(async () => {
    await page?.close()
    site?.stop()
    api?.stop()
    rmSync(folder, { recursive: true, force: true })
  })

  const openPage = (path = '/dashboard') => page.goto(site.url + path)
  const robotShown = () => waitFor(() => page.has('.robot-button'), 'the robot')

  async function openPopup() {
    await openPage()
    await robotShown()
    await page.click('.robot-button')
    await waitFor(() => page.has('.chat-window'), 'the popup')
    await sleep(80)
  }

  beforeEach(async () => {
    api.reset()
    page.pageErrors.length = 0
    await page.resize(1200, 800)
    await openPopup()
  })

  afterEach(() => assert.deepEqual(page.pageErrors, []))

  const answered = (count = 1) =>
    waitFor(
      async () => (await page.count('.ai-message')) >= count,
      'the answer'
    )
  const inputValue = () =>
    page.run(`document.querySelector('.chat-input textarea').value`)
  const spoken = () => page.run('window.spoken') as Promise<string[]>

  async function openChat(title: string) {
    if (!(await page.has('.conversation-sidebar'))) {
      await page.click('.menu-button')
    }
    await page.click('.conversation-select', title)
    await waitFor(
      async () => !(await page.has('.conversation-sidebar')),
      'the chat to open'
    )
  }

  async function speak(text: string) {
    await page.click('.mic-button')
    await page.run(`mic.finish(${JSON.stringify(text)})`)
  }

  describe('typing', () => {
    it('sends with Enter and adds a line with Shift+Enter', async () => {
      await page.type('.chat-input textarea', 'first line')
      await page.press('Enter', 13, 8)
      assert.match(await inputValue(), /^first line\n/)
      assert.equal(api.sent(), 0)

      await page.press('Enter', 13)
      await answered()
      assert.equal(api.sent(), 1)
      assert.equal(await inputValue(), '')
      assert.equal(await page.text('.ai-message strong'), 'New Lead')
    })

    it('never speaks the answer to a typed question', async () => {
      await page.type('.chat-input textarea', 'How do I add a lead?')
      await page.click('.send-button')
      await answered()
      await sleep(150)
      assert.deepEqual(await spoken(), [])
    })

    it('grows with long text, up to a limit', async () => {
      const height = () =>
        page.run(
          `document.querySelector('.chat-input textarea').offsetHeight`
        ) as Promise<number>
      const single = await height()
      await page.type('.chat-input textarea', 'word '.repeat(300))
      assert.equal(await height(), 120)
      await page.type('.chat-input textarea', '')
      assert.equal(await height(), single)
    })

    it('sends only once when submitted repeatedly', async () => {
      api.delayMs = 200
      await page.type('.chat-input textarea', 'Once only')
      await page.run(
        `(() => { const f = document.querySelector('.chat-input'); for (let i = 0; i < 4; i++) f.requestSubmit() })()`
      )
      await answered()
      assert.equal(api.sent(), 1)
    })

    it('fills in a suggestion and places the cursor in the box', async () => {
      await page.click('.suggestions button', 'LOB')
      assert.equal(await inputValue(), 'What does LOB mean?')
      assert.equal(await page.run('document.activeElement.tagName'), 'TEXTAREA')
    })
  })

  describe('answers', () => {
    it('has no rating or edit buttons', async () => {
      await openChat('Lead assignment')
      const text = await page.text('.chat-body')
      assert.match(text, /Choose Assign/)
      assert.deepEqual(
        await page.run(
          `[...document.querySelectorAll('.chat-message button')].map((b) => b.innerText)`
        ),
        ['Copy']
      )
    })

    it('never renders HTML or loads images from an answer', async () => {
      api.answer =
        '<img src=x onerror="window.hacked=1"> ![pic](https://example.com/x.png) [go](javascript:alert(1))'
      await page.type('.chat-input textarea', 'test')
      await page.press('Enter', 13)
      await answered()
      assert.equal(await page.run('window.hacked'), undefined)
      assert.equal(await page.count('.ai-message img'), 0)
      assert.equal(await page.count('.ai-message a[href^="javascript"]'), 0)
    })

    it('names the company documents it used, and only those', async () => {
      api.extra = {
        sources: [
          { title: 'Leads', page: 4 },
          { title: 'Leave', page: 5, document: 'Handbook <b>2026</b>' },
          { title: 'Travel', page: 2, document: 'Handbook <b>2026</b>' },
          { title: 'Notes', page: null, document: 'Rules' },
        ],
      }
      await page.type('.chat-input textarea', 'How many days of leave?')
      await page.press('Enter', 13)
      await answered()
      assert.equal(await page.count('.message-references li'), 2)
      assert.equal(
        await page.text('.message-references li'),
        'Handbook <b>2026</b>, pages 2, 5'
      )
      assert.equal(await page.has('.message-references b'), false)

      // Answers from the built-in guide show no list
      api.extra = { sources: [{ title: 'Leads', page: 4 }] }
      await page.type('.chat-input textarea', 'How do I add a lead?')
      await page.press('Enter', 13)
      await answered(2)
      assert.equal(await page.count('.message-references'), 1)
    })

    it('keeps the question after a failure and retries it', async () => {
      api.mode = 'fail'
      await page.type('.chat-input textarea', 'Will fail')
      await page.press('Enter', 13)
      await waitFor(() => page.has('.failed-details'), 'the error')
      assert.match(await page.text('.failed-details'), /busy/)

      api.mode = 'ok'
      await page.click('.retry-button')
      await answered()
      assert.equal(await page.has('.failed-details'), false)
      assert.equal(await page.count('.user-message'), 1)
    })

    it('copies an answer even without the clipboard API', async () => {
      await openChat('Lead assignment')
      await page.run(
        `Object.defineProperty(navigator, 'clipboard', { value: undefined }); document.addEventListener('copy', () => { window.copied = document.getSelection().toString() || document.activeElement.value })`
      )
      await page.click('.copy-button')
      await waitFor(
        async () => (await page.text('.copy-button')).includes('Copied'),
        'Copied'
      )
      assert.match(await page.run('window.copied'), /Choose \*\*Assign\*\*/)
    })
  })

  describe('conversations', () => {
    it('does not save empty chats', async () => {
      for (let i = 0; i < 3; i++) {
        await page.click('.menu-button')
        await page.click('.new-chat-button')
      }
      assert.ok(
        !api.requests.some((r) => r === 'POST /api/assistant/conversations')
      )
      assert.equal(api.chats.length, 3)
    })

    it('starts a separate chat after New chat', async () => {
      await openChat('Lead assignment')
      await page.click('.menu-button')
      await page.click('.new-chat-button')
      assert.equal(await page.count('.chat-message'), 0)
      await page.type('.chat-input textarea', 'A new topic')
      await page.press('Enter', 13)
      await answered()
      assert.equal(api.chats.length, 4)
      assert.equal(api.chats.at(1)?.messages.length, 2)
    })

    it('searches and renames', async () => {
      await page.click('.menu-button')
      await page.type('.conversation-search input', 'attendance')
      await waitFor(
        async () => (await page.count('.conversation-item')) === 1,
        'search results'
      )
      await page.click('.rename-conversation')
      await page.type('.rename-input', 'Monthly attendance')
      await page.press('Enter', 13)
      await waitFor(
        () => api.chats.some(({ title }) => title === 'Monthly attendance'),
        'the new name'
      )
    })

    it('deletes only after confirming inside the popup', async () => {
      await page.click('.menu-button')
      await page.click('.delete-conversation')
      assert.equal(await page.run('document.activeElement.innerText'), 'Cancel')
      await page.press('Escape', 27)
      assert.equal(await page.has('.confirm-delete'), false)
      assert.equal(await page.has('.conversation-sidebar'), true)
      assert.equal(api.chats.length, 3)

      await page.click('.delete-conversation')
      await page.click('.confirm-delete .confirm-button')
      await waitFor(
        async () => (await page.count('.conversation-item')) === 2,
        'the chat to disappear'
      )
      assert.ok(!api.chats.some(({ title }) => title.startsWith('Lead')))
    })

    it('does not show a late answer in another chat', async () => {
      api.delayMs = 400
      await page.type('.chat-input textarea', 'Slow question')
      await page.press('Enter', 13)
      await openChat('Lead assignment')
      await sleep(600)
      assert.doesNotMatch(await page.text('.chat-body'), /Slow question/)
      assert.equal(await page.count('.ai-message'), 1)
    })
  })

  describe('voice', () => {
    it('sends the question once and speaks the answer', async () => {
      await speak('How do I add a lead')
      await answered()
      await waitFor(async () => (await spoken()).length > 0, 'speech')
      assert.equal(api.sent(), 1)
      assert.deepEqual(await spoken(), ['Click New Lead, then save.'])
    })

    it('speaks every part of a long answer, and can be stopped', async () => {
      api.answer = 'This is one complete sentence of the answer. '.repeat(12)
      await speak('long')
      await waitFor(async () => (await spoken()).length >= 2, 'a second part')
      await page.click('.speech-playback-control button')
      const count = (await spoken()).length
      await sleep(400)
      assert.equal((await spoken()).length, count)
    })

    it('sends once when Send is pressed while listening', async () => {
      await page.click('.mic-button')
      await page.run(`mic.hear('voice words')`)
      await page.click('.send-button')
      await sleep(2300)
      assert.equal(api.sent(), 1)
      assert.equal(await page.has('.speech-status'), false)
    })

    it('discards the recording when the popup is closed', async () => {
      await page.click('.mic-button')
      await page.run(`mic.hear('half a sentence')`)
      await page.click('.close-button')
      await sleep(2300)
      assert.equal(api.sent(), 0)
      assert.equal(await page.run('mic.aborted'), true)
    })

    it('does not send words to a different chat', async () => {
      await page.click('.mic-button')
      await page.run(`mic.hear('for the first chat')`)
      await openChat('Attendance')
      await sleep(2300)
      assert.equal(api.sent(), 0)
    })

    it('stays silent after closing, and for Malayalam without a voice for it', async () => {
      api.delayMs = 300
      await speak('question')
      await waitFor(() => api.sent() === 1, 'the question')
      await page.click('.close-button')
      await sleep(600)
      assert.deepEqual(await spoken(), [])

      await page.click('.robot-button')
      api.answer = 'New Lead ക്ലിക്ക് ചെയ്യുക.'
      await speak('lead engane')
      await answered(2)
      await sleep(150)
      assert.deepEqual(await spoken(), [])
    })

    it('reads Malayalam aloud if the browser has a voice for it', async () => {
      // Chrome accepts only its own voices, so this one cannot be a plain object
      await page.run(`
        Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { set() {}, configurable: true })
        window.voices = [{ lang: 'en-US' }, { lang: 'ml-IN' }]
      `)
      api.answer = 'New Lead ക്ലിക്ക് ചെയ്യുക.'
      await speak('lead engane')
      await waitFor(async () => (await spoken()).length > 0, 'the voice')
      assert.deepEqual(await spoken(), ['New Lead ക്ലിക്ക് ചെയ്യുക.'])
      assert.equal(await page.run('window.spokenLang'), 'ml-IN')
    })

    it('explains a blocked microphone', async () => {
      await page.click('.mic-button')
      await page.run(`mic.onerror({ error: 'not-allowed' }); mic.onend()`)
      await waitFor(() => page.has('.speech-error'), 'the message')
      assert.match(await page.text('.speech-error'), /blocked/)
    })
  })

  const ask = async (text: string) => {
    await page.type('.chat-input textarea', text)
    await page.press('Enter', 13)
    await answered()
  }
  const requested = (request: string) =>
    api.requests.filter((item) => item === request).length
  const openPanel = async (name: string) => {
    await page.click('.menu-button')
    await page.click('.sidebar-links button', name)
    await waitFor(() => page.has('.chat-panel'), 'the panel')
  }

  describe('changes', () => {
    const propose = async () => {
      api.extra = { action: api.createAction() }
      await ask('move the meeting with Asha')
      await waitFor(() => page.has('.action-card'), 'the card')
    }
    const confirm = () => page.click('.action-card .primary-button', 'Confirm')

    it('shows the recipient and the whole WhatsApp message, and sends it only after Confirm', async () => {
      const action = api.createAction()
      const text = `Hello Asha,\n${'The quotation is ready. '.repeat(30)}\nLast line`
      api.extra = {
        action: {
          ...action,
          card: {
            title: 'Send a WhatsApp message',
            lead: 'Asha Nair',
            changes: [
              { label: 'To', to: 'Asha Nair (+919000000001)' },
              { label: 'Message', to: text },
            ],
            fields: [],
            warning: 'The customer gets this message as soon as you press Confirm.',
          },
        },
      }
      await ask('send a WhatsApp message to Asha')
      await waitFor(() => page.has('.action-card'), 'the card')
      const card = await page.text('.action-card')
      assert.ok(card.includes('+919000000001'))
      assert.ok(card.includes('Last line') && card.includes('as soon as you press Confirm'))
      assert.equal(
        await page.run(`getComputedStyle(document.querySelector('.action-card dd')).whiteSpace`),
        'pre-wrap'
      )
      assert.deepEqual(api.confirmed, [])
      await confirm()
      await waitFor(() => page.has('.action-result.done'), 'the result')
      assert.deepEqual(api.confirmed, [{}])
    })

    it('shows what will change and sends it only after Confirm', async () => {
      await propose()
      const card = await page.text('.action-card')
      for (const part of [
        'Asha Nair',
        'Kochi Foods',
        'Monday',
        'Tuesday',
        'check the time',
      ]) {
        assert.ok(card.includes(part), part)
      }
      assert.deepEqual(api.confirmed, [])

      // The reason is required, so nothing is sent without it
      await confirm()
      assert.deepEqual(api.confirmed, [])

      await page.type('.action-card textarea', 'They are travelling')
      api.delayMs = 200
      await confirm()
      await page.run(`document.querySelector('.action-card').requestSubmit()`)
      await waitFor(() => page.has('.action-result.done'), 'the result')
      assert.deepEqual(api.confirmed, [
        { scheduledAt: '2030-01-15T11:00', reason: 'They are travelling' },
      ])
      assert.match(await page.text('.action-result.done'), /was moved/)
      assert.equal(await page.has('.action-card .primary-button'), false)
    })

    it('lets the user choose the type of a meeting in its row', async () => {
      const action = api.createAction()
      const options = ['Call', 'Visit', 'Meeting'].map((label) => ({
        value: label.toUpperCase(),
        label,
      }))
      api.extra = {
        action: {
          ...action,
          card: {
            ...action.card,
            title: 'Schedule meeting',
            changes: [
              { label: 'Type', to: 'Meeting', fieldId: 'type' },
              { label: 'For', to: 'Anita' },
            ],
            fields: [
              {
                id: 'type',
                label: 'Type',
                type: 'select',
                required: false,
                value: 'MEETING',
                options,
              },
              action.card.fields[0],
            ],
          },
        },
      }
      await ask('meet Asha')
      await waitFor(() => page.has('.action-card dd select'), 'the dropdown')
      const select = `document.querySelector('.action-card dd select')`
      assert.equal(await page.run(`${select}.value`), 'MEETING')
      assert.equal(await page.count('.action-card select'), 1)
      assert.equal(await page.count('.action-field'), 1)

      await page.run(`(() => {
        const select = ${select}
        select.value = 'VISIT'
        select.dispatchEvent(new Event('change', { bubbles: true }))
      })()`)
      await confirm()
      await waitFor(() => page.has('.action-result.done'), 'the result')
      assert.deepEqual(api.confirmed, [
        { type: 'VISIT', scheduledAt: '2030-01-15T11:00' },
      ])
    })

    it('cancels without sending a confirmation', async () => {
      await propose()
      await page.click('.action-card .secondary-button', 'Cancel')
      await waitFor(() => page.has('.action-card.cancelled'), 'the end')
      assert.match(await page.text('.action-card'), /Nothing was changed/)
      assert.deepEqual(api.confirmed, [])
    })

    it('never shows success for a refused or failed change', async () => {
      await propose()
      await page.type('.action-card textarea', 'Reason')
      api.confirmReply = [422, { success: false, message: 'Not a work day.' }]
      await confirm()
      await waitFor(() => page.has('.action-result.failed'), 'the message')
      assert.match(await page.text('.action-card'), /Not a work day/)
      assert.equal(await page.has('.action-result.done'), false)

      // It can be corrected and confirmed again
      const failed = api.createAction('FAILED', 'This record has changed.')
      api.confirmReply = [200, { success: true, data: failed }]
      await confirm()
      await waitFor(() => page.has('.action-card.failed'), 'the failure')
      assert.match(await page.text('.action-card'), /has changed/)
      assert.equal(await page.has('.action-result.done'), false)
      assert.equal(await page.has('.action-card .primary-button'), false)
    })

    it('shows the state of a change when a chat is opened again', async () => {
      api.chats[0].messages[1].action = api.createAction('EXPIRED')
      await openChat('Lead assignment')
      assert.match(await page.text('.action-card'), /Not confirmed in time/)
      assert.equal(await page.has('.action-card .primary-button'), false)
    })
  })

  describe('reports', () => {
    it('shows figures and tables, with names as plain text', async () => {
      api.extra = { report: api.createReport('2026-12-16', '2026-12-16') }
      await ask('my report')
      await waitFor(() => page.has('.report'), 'the report')
      assert.match(await page.text('.report-figures'), /1,234/)
      assert.equal(await page.count('.report details'), 1)
      await page.run(`document.querySelector('.report summary').click()`)
      assert.match(await page.text('.report'), /<img src=x/)
      assert.match(await page.text('.report'), /Showing 1 of 1,234/)
      assert.equal(await page.has('.report img'), false)
    })

    it('offers files only with the permission, and explains a refusal', async () => {
      api.extra = {
        report: api.createReport('2026-12-16', '2026-12-16', false),
      }
      await ask('my report')
      await waitFor(() => page.has('.report'), 'the report')
      assert.equal(await page.has('.report-export'), false)

      await openPanel('Reports')
      await page.click('.period-buttons button', 'Today')
      await waitFor(() => page.has('.chat-panel .report-export'), 'the buttons')
      await page.click('.report-export button', 'PDF')
      await waitFor(
        async () => /may not export/.test(await page.text('.chat-panel')),
        'the refusal'
      )
    })

    it('opens any period, and keeps the chat behind it', async () => {
      await ask('hello')
      await openPanel('Reports')
      await waitFor(() => page.has('.period-dates'), 'the dates')
      await page.click('.period-buttons button', 'This month')
      await waitFor(() => page.has('.chat-panel .report'), 'the report')
      const [from, to] = await page.run(
        `[...document.querySelectorAll('.period-dates input')].map((e) => e.value)`
      )
      assert.match(from, /-01$/)
      assert.ok(to > from)
      await page.click('.panel-heading button', 'Back')
      assert.equal(await page.has('.chat-panel'), false)
      assert.match(await page.text('.chat-body'), /hello/)
    })

    it('turns the automatic report on for a chosen hour', async () => {
      api.daily.latest = '2026-12-15'
      await openPanel('Reports')
      await page.click('.daily-report [role="switch"]')
      await waitFor(() => page.has('.daily-report select'), 'the time')
      assert.equal(api.daily.enabled, true)
      assert.equal(
        await page.run(`document.querySelector('.daily-report select').value`),
        '18'
      )
      await page.click('.daily-report button', '2026-12-15')
      await waitFor(() => page.has('.chat-panel .report'), 'the report')
      assert.equal(requested('GET /api/assistant/reports/daily'), 1)
    })

    it('loads a saved report only when asked', async () => {
      api.chats[0].messages[1].reportDays = {
        from: '2026-12-01',
        to: '2026-12-02',
      }
      await openChat('Lead assignment')
      assert.equal(requested('GET /api/assistant/reports'), 0)
      await page.click('.chat-body .secondary-button', 'Show report')
      await waitFor(() => page.has('.report'), 'the report')
    })
  })

  describe('AI usage', () => {
    it('is shown to administrators', async () => {
      await openPanel('AI usage')
      await waitFor(() => page.has('.chat-panel .report'), 'the usage')
      const usage = await page.text('.chat-panel')
      for (const part of ['45,000', '$0.0245', 'Anu Thomas', '300 questions']) {
        assert.ok(usage.includes(part), part)
      }
    })

    it('is not offered to others', async () => {
      const role = { id: 'role-2', name: 'Sales', status: 'ACTIVE' }
      const permissions = ['LEADS_VIEW_OWN', 'ASSISTANT_USE']
      api.user = { ...USER, role, permissions }
      await openPopup()
      await page.click('.menu-button')
      assert.match(await page.text('.sidebar-links'), /Reports/)
      assert.doesNotMatch(
        await page.text('.sidebar-links'),
        /AI usage|Documents/
      )
    })
  })

  describe('company documents', () => {
    const choose = (...names: string[]) =>
      page.run(`(() => {
        const input = document.querySelector('.chat-panel input[type=file]')
        const files = new DataTransfer()
        for (const name of ${JSON.stringify(names)}) files.items.add(new File(['Twelve days.'], name))
        input.files = files.files
        input.dispatchEvent(new Event('change', { bubbles: true }))
      })()`)
    const shows = (text: string) =>
      waitFor(
        async () => (await page.text('.chat-panel')).includes(text),
        `"${text}"`
      )

    it('uploads files, names the ones that fail, and asks before deleting', async () => {
      await openPanel('Documents')
      await shows('then ask about them')
      await choose('leave.md', 'virus.exe')
      await shows('virus.exe: Only PDF, TXT and MD files.')
      await shows('leave.md')
      assert.match(api.uploads[0], /Twelve days\./)
      assert.equal(await page.count('.document-item'), 1)

      await page.click('.document-item .delete-conversation')
      assert.ok(!api.requests.some((item) => item.startsWith('DELETE')))
      await page.click('.confirm-delete .confirm-button')
      await waitFor(
        async () => (await page.count('.document-item')) === 0,
        'the file to go'
      )
      assert.equal(page.pageErrors.length, 0)
    })

    it('shows the state of each file and follows it until it is ready', async () => {
      const file = { id: 'a', status: 'READY', pageCount: 2, errorMessage: null }
      api.documents = [
        { ...file, fileName: '<b>a</b>.pdf', status: 'PROCESSING' },
        { ...file, id: 'b', fileName: 'b.pdf', search: 'words' },
        {
          ...file,
          id: 'c',
          fileName: `${'long name '.repeat(20)}.pdf`,
          status: 'FAILED',
          errorMessage: 'No text was found.',
        },
      ]
      await openPanel('Documents')
      await shows('<b>a</b>.pdf')
      await shows('Reading the file')
      await shows('2 pages · Ready, found by exact words only')
      await shows('No text was found.')
      assert.equal(
        await page.run(
          `(() => { const p = document.querySelector('.chat-panel'); return p.scrollWidth <= p.clientWidth })()`
        ),
        true
      )
      api.documents[0].status = 'READY'
      await waitFor(
        async () => !(await page.text('.chat-panel')).includes('Reading'),
        'the new state'
      )
    })
  })

  it('offers nothing that the server has switched off', async () => {
    api.features = { actions: false, reports: false, documents: false }
    await openPopup()
    assert.doesNotMatch(await page.text('.suggestions'), /report|meeting/i)
    await page.click('.menu-button')
    assert.doesNotMatch(
      await page.text('.sidebar-links'),
      /Reports|Documents/
    )
  })

  it('fits cards, reports and panels on a phone', async () => {
    const fits = () =>
      page.run(`(() => {
        const popup = document.querySelector('.chat-window').getBoundingClientRect()
        const area = document.querySelector('.chat-panel, .chat-body')
        return popup.left >= 0 && popup.right <= innerWidth &&
          area.scrollWidth <= area.clientWidth + 1
      })()`)
    await page.resize(360, 740, true)
    await openPopup()
    api.extra = {
      action: api.createAction(),
      report: api.createReport('2026-12-16', '2026-12-16'),
    }
    await ask('both')
    await waitFor(() => page.has('.report'), 'the report')
    await page.run(`document.querySelector('.report summary').click()`)
    assert.equal(await fits(), true)

    await openPanel('Reports')
    await waitFor(() => page.has('.period-dates'), 'the dates')
    assert.equal(await fits(), true)
    await page.click('.panel-heading button', 'Back')
    await openPanel('AI usage')
    await waitFor(() => page.has('.chat-panel .report'), 'the usage')
    assert.equal(await fits(), true)
  })

  it('shows when the backend cannot be reached, and recovers', async () => {
    assert.match(await page.text('.header-info'), /Online/)
    api.mode = 'down'
    await page.type('.chat-input textarea', 'Anyone there?')
    await page.press('Enter', 13)
    await waitFor(
      async () => (await page.text('.header-info')).includes('Not connected'),
      'Not connected'
    )
    api.mode = 'ok'
    await page.click('.retry-button')
    await answered()
    await waitFor(
      async () => (await page.text('.header-info')).includes('Online'),
      'Online'
    )
  })

  describe('small screens', () => {
    const sizes = [
      [320, 568],
      [360, 640],
      [390, 844],
      [390, 420], // keyboard open
      [844, 390],
      [768, 1024], // tablet
      [1024, 768],
    ]

    for (const [width, height] of sizes) {
      it(`fits ${width}×${height}`, async () => {
        await page.resize(width, height, true)
        await openPopup()
        api.answer = `${'verylongword'.repeat(30)}\n\n| A | B | C | D |\n|-|-|-|-|\n| ${'cell '.repeat(9)} | b | c | d |`
        await page.type('.chat-input textarea', 'x'.repeat(300))
        await page.press('Enter', 13)
        await answered()

        const check = () =>
          page.run(`(() => {
            const p = document.querySelector('.chat-window').getBoundingClientRect()
            const bad = []
            if (document.documentElement.scrollWidth > innerWidth) bad.push('page scrolls sideways')
            if (p.left < 0 || p.top < 0 || p.right > innerWidth || p.bottom > innerHeight) bad.push('popup outside screen')
            const b = document.querySelector('.chat-body')
            if (b.scrollWidth > b.clientWidth) bad.push('messages scroll sideways')
            for (const e of document.querySelectorAll('.chat-window :is(button, textarea, input, select)')) {
              const r = e.getBoundingClientRect()
              if (r.width && (r.left < p.left || r.right > p.right + 0.5)) bad.push(e.className + ' is cut off')
              if (e.closest('.chat-header, .chat-input, .conversation-item') && r.width && (r.height < 38 || r.width < 38)) bad.push(e.className + ' is too small: ' + r.width + 'x' + r.height)
              if (e.matches('textarea, input, select') && parseFloat(getComputedStyle(e).fontSize) < 16 && innerWidth <= 500) bad.push('focus zooms the page')
            }
            const send = document.querySelector('.send-button').getBoundingClientRect()
            if (send.bottom > p.bottom) bad.push('send button hidden')
            return bad
          })()`)

        assert.deepEqual(await check(), [])
        await page.click('.menu-button')
        assert.deepEqual(await check(), [])
        if (process.env.SCREENSHOTS) {
          writeFileSync(
            join(process.env.SCREENSHOTS, `${width}x${height}.png`),
            await page.screenshot()
          )
        }
      })
    }
  })

  it('changes the theme of the popup only, and remembers it', async () => {
    const background = () =>
      page.run(
        `getComputedStyle(document.querySelector('.chat-window')).backgroundColor`
      )
    const crmBackground = () =>
      page.run(`getComputedStyle(document.body).backgroundColor`)
    const crm = await crmBackground()

    const choose = async (name: string) => {
      if (!(await page.has('.conversation-sidebar'))) {
        await page.click('.menu-button')
      }
      await page.run(`document.querySelector('[aria-label="${name}"]').click()`)
      await sleep(300)
    }
    await choose('Light theme')
    const light = await background()
    await choose('Dark theme')
    const dark = await background()
    assert.notEqual(dark, light)
    assert.equal(await crmBackground(), crm, 'the CRM keeps its own colours')

    await openPopup()
    assert.equal(await background(), dark, 'kept after a reload')
    await choose('Light theme')
  })

  it('works when its settings cannot be stored', async () => {
    const { result } = await page.command(
      'Page.addScriptToEvaluateOnNewDocument',
      {
        source: `const real = Storage.prototype.getItem
          Storage.prototype.getItem = function (key) { if (key.startsWith('assistant-')) throw new Error('off'); return real.call(this, key) }
          const set = Storage.prototype.setItem
          Storage.prototype.setItem = function (key, value) { if (key.startsWith('assistant-')) throw new Error('off'); return set.call(this, key, value) }`,
      }
    )
    await openPopup()
    await page.click('.menu-button')
    await page.click('.theme-switch [aria-label="Dark theme"]')
    assert.equal(await page.has('.seeakk-assistant.dark-theme'), true)
    await page.command('Page.removeScriptToEvaluateOnNewDocument', result)
  })

  it('sends the login token with every request', async () => {
    await page.type('.chat-input textarea', 'hello')
    await page.press('Enter', 13)
    await answered()
    assert.equal(api.authorized, true)
  })

  it('greets the signed-in user', async () => {
    assert.match(await page.text('.welcome-message'), /Hello, Anu!/)
  })

  it('shows errors in the popup only, and never resends by itself', async () => {
    api.mode = 'fail'
    await page.type('.chat-input textarea', 'Will fail')
    await page.press('Enter', 13)
    await waitFor(() => page.has('.failed-details'), 'the error')
    await sleep(1500)
    assert.equal(api.sent(), 1)
    assert.doesNotMatch(
      await page.run(
        `[...document.querySelectorAll('[role="status"]')].map((e) => e.innerText).join()`
      ),
      /busy/
    )
  })

  describe('access', () => {
    async function robotAfterLoading(path?: string) {
      await openPage(path)
      await sleep(900)
      return page.has('.robot-button')
    }

    it('is shown to a superadmin', async () => {
      assert.equal(await robotAfterLoading(), true)
    })

    it('is shown to another role only with the permission', async () => {
      const role = { id: 'role-2', name: 'Sales', status: 'ACTIVE' }
      api.user = { ...USER, role, permissions: ['LEADS_VIEW_OWN'] }
      assert.equal(await robotAfterLoading(), false)

      api.user = {
        ...USER,
        role,
        permissions: ['LEADS_VIEW_OWN', 'ASSISTANT_USE'],
      }
      assert.equal(await robotAfterLoading(), true)
    })

    it('is hidden while overdue follow-ups lock the user', async () => {
      api.overdue = [{ id: 'f1', leadId: 'l1', scheduledAt: '2026-01-01' }]
      assert.equal(await robotAfterLoading(), false)
      page.pageErrors.length = 0 // The pretend follow-up is incomplete
    })

    it('is hidden while leads without a follow-up lock the user', async () => {
      api.mandatory = [{ leadId: 'l1', leadName: 'A' }]
      assert.equal(await robotAfterLoading(), false)
      page.pageErrors.length = 0
    })

    it('stays hidden if the lock cannot be checked', async () => {
      api.lockCheckFails = true
      assert.equal(await robotAfterLoading(), false)
    })

    it('is hidden on public pages', async () => {
      assert.equal(await robotAfterLoading('/privacy-policy'), false)
    })

    it('disappears after signing out', async () => {
      await page.click('.close-button')
      await page.run(`document.querySelector('header [aria-haspopup="menu"]').click()`)
      const signOut = `[...document.querySelectorAll('header button')].find((b) => /sign out/i.test(b.innerText))`
      await waitFor(() => page.run(`!!${signOut}`), 'the profile menu')
      await page.run(`${signOut}.click()`)
      await waitFor(
        async () => !(await page.has('.robot-button')),
        'the robot to disappear'
      )
      await page.run('sessionStorage.clear()') // Signs in again next time
    })
  })

  describe('layers', () => {
    /** What a click in the middle of the robot would reach */
    const robotIsOnTop = () =>
      page.run(`(() => {
        const r = document.querySelector('.robot-button').getBoundingClientRect()
        return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.robot-button')
      })()`) as Promise<boolean>

    async function dragRobot(x: number, y: number) {
      const [fromX, fromY] = await page.run(
        `(() => { const r = document.querySelector('.robot-button').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`
      )
      await page.mouse('mousePressed', fromX, fromY)
      for (let i = 1; i <= 5; i++) {
        await page.mouse(
          'mouseMoved',
          fromX + ((x - fromX) * i) / 5,
          fromY + ((y - fromY) * i) / 5
        )
        await sleep(20)
      }
      await page.mouse('mouseReleased', x, y, 0)
      await sleep(250)
    }

    beforeEach(async () => {
      await page.click('.close-button')
    })

    it('stays above the page, header and sidebar', async () => {
      assert.equal(await robotIsOnTop(), true)
      await dragRobot(1000, 60) // top edge, over the header
      assert.equal(await robotIsOnTop(), true)
      await dragRobot(60, 400) // left edge, over the sidebar
      assert.equal(await robotIsOnTop(), true)
    })

    it('moves behind the header menus while they are open', async () => {
      await dragRobot(950, 90) // Where both menus open
      for (const menu of ['dialog', 'menu']) {
        const button = `header [aria-haspopup="${menu}"]`
        await page.run(`document.querySelector('${button}').click()`)
        await sleep(400)
        assert.equal(await robotIsOnTop(), false, menu)
        await page.run(`document.querySelector('${button}').click()`)
        await sleep(400)
        assert.equal(await robotIsOnTop(), true, menu)
      }
    })

    it('stays below the mobile menu', async () => {
      await page.resize(390, 844, true)
      await openPage()
      await robotShown()
      await page.run(
        `document.querySelector('[aria-controls="mobile-dashboard-sidebar"]').click()`
      )
      await sleep(600)
      assert.equal(await robotIsOnTop(), false)
    })
  })

  it('keeps its place and its chat while moving between pages', async () => {
    await openChat('Lead assignment')
    await page.run(
      `(() => { history.pushState({}, '', '/settings/automations'); dispatchEvent(new PopStateEvent('popstate')) })()`
    )
    await sleep(500)
    assert.match(await page.text('.chat-body'), /Choose Assign/)
  })
})
