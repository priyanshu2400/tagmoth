import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const app = process.env.APP_ORIGIN || 'http://127.0.0.1:8787'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const page = await browser.newPage()
page.setDefaultTimeout(12000)
const button = name => page.getByRole('button', { name, exact: true })
const frame = page.frameLocator('iframe')
const interruptions = []
page.on('dialog', dialog => {
  interruptions.push(dialog.type())
  void dialog.dismiss()
})
let published

async function checkSandbox() {
  const requests = []
  // Chromium emits request events even for attempts rejected by CSP.
  // Only requests that reach the network layer should fail this check.
  await page.route('**/test-resource/**', route => {
    requests.push(route.request().url())
    return route.abort()
  })
  const html = `<!doctype html><p id="state">Off</p><canvas></canvas>
    <script>
      const denied = fn => { try { fn(); return false } catch { return true } }
      const checks = [
        self.origin === 'null',
        denied(() => parent.document),
        denied(() => localStorage.length),
        window.open('about:blank') === null,
        !!document.querySelector('canvas').getContext('2d'),
      ]
      fetch('/test-resource/api').then(() => false, () => true).then(blocked => {
        document.querySelector('#state').textContent = checks.every(Boolean) && blocked ? 'Running' : 'Failed'
      })
    </script>
    <img src="/test-resource/image">
    <script src="/test-resource/script"></script>
    <form action="/test-resource/form"><button>Submit</button></form>`
  await page.goto(app + '/editor')
  await page.locator('input[accept*=html]').setInputFiles({
    name: 'demo.html', mimeType: 'text/html', buffer: Buffer.from(html),
  })
  await page.locator('.checks').getByText(/JavaScript is turned off|things will not work/).first().waitFor()
  assert.equal(await button('Static').getAttribute('aria-pressed'), 'true')
  await frame.getByText('Off').waitFor()
  assert.equal(await frame.locator('script').count(), 0)
  await button('Interactive').click()
  await frame.getByText('Off').waitFor()
  await button('Run preview').click()
  await frame.getByText('Running').waitFor()
  await frame.getByText('Submit').click()
  await page.locator('.cm-content').press('Enter')
  await button('Run preview').waitFor()
  await frame.getByText('Off').waitFor()
  assert.deepEqual(requests, [])
  assert.equal(page.context().pages().length, 1)
  console.log('Static upload, opt-in preview, canvas, sandbox restrictions and stop on edit passed.')
}

async function checkLinks() {
  const dialog = page.locator('dialog.outbound')
  const action = dialog.getByRole('link')
  const target = 'https://bakery.example/order?cake=lemon'
  const contacts = [
    ['Instagram', 'https://www.instagram.com/example/'],
    ['WhatsApp', 'https://wa.me/12025550123?text=Hello%20there'],
    ['Email', 'mailto:cakes@example.com?subject=Order%20cake'],
    ['Phone', 'tel:+1 (202) 555-0123', 'tel:+12025550123'],
  ]
  const invalid = ['http://example.com/', 'https://user@example.com', 'mailto:a@example.com?bcc=b@example.com',
    'tel:123#456', 'mailto:a@example.com?subject=Order%0D%0ABcc:b@example.com', 'data:text/plain,Hi']
  const html = contacts.map(([name, href]) => `<p><a href="${href}" target="_blank">${name}</a></p>`).join('') +
    `<a href="${target}"><b>Order cake</b></a>` +
    invalid.map((href, i) => `<p><a href="${href}">Invalid ${i}</a></p>`).join('') +
    '<script>document.querySelector("a").click()</script>'
  const outbound = []
  await page.context().route('https://bakery.example/**', route => {
    outbound.push(route.request().headers().referer)
    return route.fulfill({ contentType: 'text/html', body: '<h1>Bakery</h1>' })
  })
  await page.goto(app + '/editor')
  await page.locator('input[accept*=html]').setInputFiles({
    name: 'cake.html', mimeType: 'text/html', buffer: Buffer.from(html),
  })
  await page.locator('.checks').getByText(/JavaScript is turned off|things will not work/).first().waitFor()
  for (const mode of ['static', 'interactive']) {
    if (mode === 'interactive') {
      await button('Interactive').click()
      await button('Run preview').click()
      await page.locator('iframe[title="Interactive page"]').waitFor()
    }
    await frame.getByText('Order cake').waitFor()
    if (mode === 'static') {
      assert.equal(await frame.locator('script').count(), 0)
      assert.equal(await page.locator('iframe').getAttribute('sandbox'), 'allow-same-origin')
    }
    for (const [i] of invalid.entries()) {
      await frame.getByText('Invalid ' + i).click()
      assert.equal(await dialog.count(), 0)
    }
    for (const [name, href, normalized] of contacts) {
      await frame.getByRole('link', { name }).click()
      assert.equal(await action.getAttribute('href'), normalized ?? href)
      await button('Cancel').click()
    }
    const count = outbound.length
    await frame.getByRole('link', { name: 'Order cake' }).press('Enter')
    assert.equal(await dialog.locator('strong').innerText(), 'bakery.example')
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'detached' })
    await frame.getByText('Order cake').click()
    assert.equal(await action.getAttribute('href'), target)
    assert.equal(outbound.length, count)
    const opened = page.waitForEvent('popup')
    await action.click()
    const tab = await opened
    await tab.getByText('Bakery').waitFor()
    assert.equal(await tab.evaluate(() => window.opener), null)
    assert.equal(tab.url(), target)
    await tab.close()
    assert.equal(outbound.length, count + 1)
    assert.equal(outbound[count], undefined)
  }
  console.log('Contact links, rejected schemes, cancellation, keyboard and isolated new tabs passed.')
}

async function checkHome() {
  await page.goto(app + '/')
  const game = page.locator('.demo-screen').frameLocator('iframe')
  assert.equal(await page.locator('.demo-screen iframe').count(), 0)
  await button('Play Cloud Hop').click()
  await game.getByRole('button', { name: /PLAY/ }).waitFor()
  for (const width of [1280, 820, 375, 320]) {
    await page.setViewportSize({ width, height: 800 })
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  assert(await page.evaluate(() => document.activeElement !== document.querySelector('.demo-screen iframe')))
  await game.getByRole('button', { name: /PLAY/ }).click()
  await page.keyboard.press('Space')
  await game.getByRole('button', { name: /PLAY AGAIN/ }).waitFor()
  await page.getByRole('link', { name: 'See the code' }).click()
  await frame.getByRole('button', { name: /PLAY/ }).waitFor()
  assert.equal(await button('Interactive').getAttribute('aria-pressed'), 'true')
  await button('Templates').click()
  await page.getByRole('button', { name: /Focus timer/ }).click()
  await frame.getByRole('button', { name: 'Start' }).click()
  await frame.getByRole('button', { name: 'Pause' }).click()
  await frame.getByRole('button', { name: 'Take a break' }).click()
  await frame.getByText('05:00').waitFor()
  await page.goto(app + '/examples?type=interactive')
  await button('Interactive').waitFor()
  assert.equal(await page.getByRole('article').count(), 3)
  await button('Static').click()
  assert.equal(await page.getByRole('article').count(), 6)
  await button('All').click()
  assert.equal(await page.getByRole('article').count(), 9)
  console.log('Homepage, mobile layout, game, timer and template filtering passed.')
}

async function checkBakery() {
  await page.setViewportSize({ width: 375, height: 760 })
  await page.goto(app + '/examples/menu')
  await frame.getByRole('link', { name: 'Email to order' }).waitFor()
  await page.route('https://www.google.com/maps/**', route => route.fulfill({
    contentType: 'text/html', body: '<h1>Map destination</h1>',
  }))
  await frame.getByText('View area').click()
  await page.getByText('Map destination').waitFor()
  assert.match(page.url(), /^https:\/\/www\.google\.com\/maps\//)
  await page.setViewportSize({ width: 1280, height: 720 })
  console.log('Mobile bakery contact and same-tab map link passed.')
}

async function checkViewer() {
  const viewport = page.viewportSize()
  assert.deepEqual(await page.locator('iframe').boundingBox(), { x: 0, y: 0, ...viewport })
  const interactive = await page.locator('iframe[title="Interactive page"]').count()
  assert.equal(await page.locator('.page-options :is(button, a)').count(), 1)
  assert.equal(await button('Stop').count(), 0)
  await button('Page options').click()
  await button('Report page').waitFor()
  assert.equal(await button('Stop').count(), interactive)
  assert.equal(await page.locator('dialog, [popover], .run-gate').count(), 0)
  await page.keyboard.press('Escape')
  await button('Report page').waitFor({ state: 'hidden' })
  await button('Page options').click()
  await page.mouse.click(8, 180)
  await button('Report page').waitFor({ state: 'hidden' })
}

async function checkSharedLinks() {
  const target = 'https://bakery.example/order'
  const body = `<a href="${target}" target="_blank">Contact bakery</a>
    <script>document.querySelector("a").click()</script>`
  await page.route(target, route => route.fulfill({ contentType: 'text/html', body: '<h1>Order received</h1>' }))
  for (const [index, mode] of ['static', 'interactive'].entries()) {
    const saved = await fetch(app + '/api/pages/' + published.id + '?mode=' + mode, {
      method: 'PUT', body,
      headers: { Authorization: 'Bearer ' + published.token, 'If-Match': String(index + 1), 'Content-Type': 'text/html' },
    })
    assert.equal(saved.status, 204)
    await page.goto(published.url)
    await frame.getByText('Contact bakery').waitFor()
    await checkViewer()
    assert.equal(page.url(), published.url)
    await page.route(published.url, route => route.fulfill({ status: 204 }), { times: 1 })
    await button('Page options').click()
    await button('Report page').click()
    await button('Send report').click()
    await page.getByText('Report received').waitFor()
    assert.equal(await button('Send report').count(), 0)
    assert(await page.locator('.report').evaluate(element => element === document.activeElement))
    await button('Page options').click()
    const link = frame.getByRole('link', { name: 'Contact bakery' })
    if (mode === 'interactive') await link.press('Enter')
    else await link.click()
    await page.getByText('Order received').waitFor()
    assert.equal(page.url(), target)
    assert.equal(page.context().pages().length, 1)
    assert.deepEqual(interruptions, [])
  }
  console.log('Contact links on shared static and interactive revisions passed.')
}

async function usePalette() {
  await frame.getByText('No. 01').waitFor()
  await frame.getByRole('button', { name: /New palette/ }).click()
  await frame.getByText('No. 02').waitFor()
  assert.equal(await frame.locator('section span').count(), 5)
  if (await button('Page options').count()) await button('Page options').click()
  await button('Stop').click()
}

try {
  if (!process.env.APP_ORIGIN) {
    await checkSandbox()
    await checkLinks()
  }
  await checkHome()
  await checkBakery()
  await page.goto(app + '/examples/palette')
  await usePalette()
  await page.getByRole('link', { name: /Use template/ }).click()
  await button('Stop').waitFor()
  await usePalette()
  await button('Publish page').click()
  await page.getByRole('radio', { name: '1 hour' }).check()
  await page.setViewportSize({ width: 375, height: 780 })
  const slug = 'palette-' + crypto.randomUUID().slice(0, 8)
  const address = page.getByLabel('Page address')
  await address.fill('editor')
  await page.getByText(/address is reserved/).waitFor()
  await address.fill(slug)
  await page.getByLabel('Page title').fill('Colors & shades')
  await page.getByLabel(/Sharing description/).fill('Pick your palette.')
  await page.getByText('Available', { exact: true }).waitFor()
  const response = page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/pages')
  await button('Publish now').click()
  const result = await response
  assert.equal(result.status(), 201)
  published = await result.json()
  assert.equal(new URL(published.url).pathname, '/' + slug)
  if (app === 'https://tagmoth-app.pages.dev') assert.equal(new URL(published.url).origin, 'https://tagmoth.pages.dev')
  // An unsaved key would hold the tab open, so save it before moving on.
  await page.getByRole('dialog', { name: 'Your page is live' }).waitFor()
  const saved = page.waitForEvent('download')
  await button('Download key').click()
  assert.equal((await saved).suggestedFilename(), 'tagmoth-key-' + slug + '.txt')
  await page.getByText('Private key saved').waitFor()
  await page.goto(published.url)
  assert.equal(await page.title(), 'Colors & shades')
  assert.equal(await page.locator('meta[property="og:description"]').getAttribute('content'), 'Pick your palette.')
  assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'), published.url)
  for (let i = 0; i < 2; i++) {
    if (i) await button('Restart').click()
    await frame.getByText('No. 01').waitFor()
    await checkViewer()
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await usePalette()
    await button('Restart').waitFor()
    assert.equal(await page.locator('iframe').count(), 0)
  }
  console.log('Example, editor, publish, automatic start, mobile interaction and restart passed.')
  await checkSharedLinks()
} finally {
  await browser.close()
  if (published) {
    const removed = await fetch(app + '/api/pages/' + published.id, {
      method: 'DELETE', headers: { Authorization: 'Bearer ' + published.token },
    })
    assert.equal(removed.status, 204)
  }
}
