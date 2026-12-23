import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const app = process.env.APP_ORIGIN || 'http://127.0.0.1:8787'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const page = await browser.newPage()
page.setDefaultTimeout(12000)
const button = name => page.getByRole('button', { name, exact: true })
const frame = page.frameLocator('iframe')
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
  await page.locator('input[type=file]').setInputFiles({
    name: 'demo.html', mimeType: 'text/html', buffer: Buffer.from(html),
  })
  await page.getByText(/JavaScript detected/).waitFor()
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

async function usePalette() {
  await frame.getByText('No. 01').waitFor()
  await frame.getByRole('button', { name: /New palette/ }).click()
  await frame.getByText('No. 02').waitFor()
  assert.equal(await frame.locator('section span').count(), 5)
  await button('Stop').click()
}

try {
  if (!process.env.APP_ORIGIN) await checkSandbox()
  await page.goto(app + '/examples/palette')
  await button('Run interactive page').click()
  await usePalette()
  await page.getByRole('link', { name: /Use template/ }).click()
  await button('Run preview').click()
  await usePalette()
  await page.getByLabel('Expires in').selectOption('1h')
  const response = page.waitForResponse(r => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/pages')
  await button('Publish page').click()
  const result = await response
  assert.equal(result.status(), 201)
  published = await result.json()
  await page.getByText(/Visitors must choose/).waitFor()
  await page.setViewportSize({ width: 375, height: 780 })
  await page.goto(published.url)
  for (let i = 0; i < 2; i++) {
    await button('Run interactive page').waitFor()
    assert.equal(await page.locator('iframe').count(), 0)
    await button('Run interactive page').click()
    await button('Report page').waitFor()
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await usePalette()
  }
  console.log('Example, editor, publish, visitor consent, mobile interaction and reset passed.')
} finally {
  await browser.close()
  if (published) {
    const removed = await fetch(app + '/api/pages/' + published.id, {
      method: 'DELETE', headers: { Authorization: 'Bearer ' + published.token },
    })
    assert.equal(removed.status, 204)
  }
}
