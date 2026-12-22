// Controls an installed Chrome directly, so no testing package is needed.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms))

const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((path) => path && existsSync(path))

export async function waitFor<T>(
  check: () => Promise<T> | T,
  what: string,
  timeoutMs = 6000
): Promise<NonNullable<T>> {
  const end = Date.now() + timeoutMs
  for (;;) {
    const result = await check()
    if (result) return result
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`)
    await sleep(40)
  }
}

interface Reply {
  id?: number
  method?: string
  // Shapes differ per command; each caller knows its own.
  params?: any
  result?: any
}

/** `extraArgs`: more Chrome flags, such as a fake microphone for the WhatsApp voice tests */
export async function openBrowser(initScript: string, extraArgs: string[] = []) {
  if (!CHROME) throw new Error('Chrome not found. Set CHROME_PATH.')

  const profile = mkdtempSync(join(tmpdir(), 'seeakk-ui-'))
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      // Only this computer can be reached, so no test can contact a real server
      '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1',
      ...extraArgs,
      'about:blank',
    ],
    { stdio: 'ignore' }
  )
  const portFile = join(profile, 'DevToolsActivePort')
  const port = await waitFor(
    () => existsSync(portFile) && readFileSync(portFile, 'utf8').split('\n')[0],
    'Chrome to start',
    20_000
  )
  const target = await waitFor(async () => {
    const list = (await (
      await fetch(`http://127.0.0.1:${port}/json`)
    ).json()) as { type: string; webSocketDebuggerUrl: string }[]
    return list.find(({ type }) => type === 'page')
  }, 'a Chrome tab')

  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve) => (socket.onopen = resolve))

  let lastId = 0
  const waiting = new Map<number, (reply: Reply) => void>()
  const pageErrors: string[] = []

  socket.onmessage = ({ data }) => {
    const reply = JSON.parse(String(data)) as Reply
    if (reply.id) waiting.get(reply.id)?.(reply)
    // The CRM asks before leaving a page that is locked by follow-ups
    if (reply.method === 'Page.javascriptDialogOpening') {
      void command('Page.handleJavaScriptDialog', { accept: true })
    }
    if (reply.method === 'Runtime.exceptionThrown') {
      const { exception, text } = reply.params.exceptionDetails
      pageErrors.push(exception?.description ?? text)
    }
    if (
      reply.method === 'Log.entryAdded' &&
      /Content Security/.test(reply.params.entry.text)
    ) {
      pageErrors.push(reply.params.entry.text)
    }
  }

  function command(method: string, params: object = {}) {
    return new Promise<Reply>((resolve) => {
      const id = ++lastId
      waiting.set(id, (reply) => {
        waiting.delete(id)
        resolve(reply)
      })
      socket.send(JSON.stringify({ id, method, params }))
    })
  }

  async function run(expression: string): Promise<any> {
    const { result } = await command('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
      userGesture: true,
    })
    if (result.exceptionDetails) {
      throw new Error(
        `${expression.slice(0, 120)}: ${result.exceptionDetails.exception?.description}`
      )
    }
    return result.result.value
  }

  for (const domain of ['Runtime', 'Page', 'Log']) {
    await command(`${domain}.enable`)
  }
  // Answered in advance, or the CRM opens its own dialog about it
  await command('Browser.setPermission', {
    permission: { name: 'geolocation' },
    setting: 'denied',
  })
  await command('Emulation.setFocusEmulationEnabled', { enabled: true })
  await command('Page.addScriptToEvaluateOnNewDocument', { source: initScript })

  const quote = JSON.stringify
  const has = (selector: string) =>
    run(`!!document.querySelector(${quote(selector)})`) as Promise<boolean>
  const text = (selector: string) =>
    run(
      `document.querySelector(${quote(selector)})?.innerText ?? ''`
    ) as Promise<string>

  async function mouse(type: string, x: number, y: number, buttons = 1) {
    await command('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      button: 'left',
      buttons,
      clickCount: 1,
    })
  }

  async function click(selector: string, containing = '') {
    const found = `[...document.querySelectorAll(${quote(selector)})].find((e) => e.innerText.includes(${quote(containing)}) && !e.disabled)`
    await waitFor(() => run(`!!${found}`), `${selector} ${containing}`)
    await run(`${found}.click()`)
    await sleep(60)
  }

  return {
    pageErrors,
    command,
    run,
    has,
    text,
    mouse,
    click,
    count: (selector: string) =>
      run(
        `document.querySelectorAll(${quote(selector)}).length`
      ) as Promise<number>,
    /** Replaces the text in a field, as typing or pasting does */
    async type(selector: string, value: string) {
      await run(
        `(() => { const e = document.querySelector(${quote(selector)}); e.focus(); e.select() })()`
      )
      if (value) await command('Input.insertText', { text: value })
      else await this.press('Backspace', 8)
      await sleep(40)
    },
    async press(key: string, code: number, modifiers = 0) {
      const typed = key === 'Enter' ? { text: '\r' } : {}
      const event = { key, code: key, windowsVirtualKeyCode: code, modifiers }
      await command('Input.dispatchKeyEvent', {
        type: 'keyDown',
        ...typed,
        ...event,
      })
      await command('Input.dispatchKeyEvent', { type: 'keyUp', ...event })
      await sleep(60)
    },
    async resize(width: number, height: number, touch = false) {
      await command('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: touch,
      })
      await command('Emulation.setTouchEmulationEnabled', { enabled: touch })
      await sleep(120)
    },
    /**
     * The first visit to a cold Vite dev server compiles the app on demand and can take far longer than a
     * warm one, so callers pass a longer timeout for that visit.
     */
    async goto(url: string, timeoutMs = 30_000) {
      await command('Page.navigate', { url })
      await waitFor(() => has('#root main, #root form, #root nav'), 'the page', timeoutMs)
      // The CRM covers the page with its logo for the first second
      await waitFor(
        async () => !(await has('#root > .fixed.inset-0.bg-white')),
        'the loading screen to close',
        timeoutMs
      )
      await sleep(150)
    },
    async screenshot() {
      const { result } = await command('Page.captureScreenshot')
      return Buffer.from(result.data, 'base64')
    },
    async close() {
      const closed = new Promise((resolve) => chrome.once('exit', resolve))
      void command('Browser.close')
      await Promise.race([closed, sleep(4000)])
      chrome.kill()
      rmSync(profile, { recursive: true, force: true, maxRetries: 10 })
    },
  }
}

export type Browser = Awaited<ReturnType<typeof openBrowser>>
