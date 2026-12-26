import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

// Drafts, private keys and page management, through the interface. The local
// upload limit is shared with the other tests, so this saves three versions only.
const app = 'http://127.0.0.1:8787'
const viewer = 'http://127.0.0.1:8788'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const context = await browser.newContext({ acceptDownloads: true, colorScheme: 'light' })
await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: app })
const page = await context.newPage()
page.setDefaultTimeout(10000)
const warnings = []
const errors = []
page.on('dialog', dialog => { warnings.push(dialog.type()); void dialog.accept() })
page.on('pageerror', error => errors.push(error.message))
const button = name => page.getByRole('button', { name, exact: true })
const code = page.locator('.cm-content')
const frame = page.frameLocator('iframe')
const dialog = page.locator('dialog[open]')
const draftSaved = () => page.getByText(/saved in this browser/).waitFor()
let published

async function write(html) {
  await code.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(html)
}

async function checkDrafts() {
  await page.goto(app + '/editor')
  await write('<h1>First draft</h1>')
  await draftSaved()
  await page.reload()
  await page.getByText(/Your draft from .* is back/).waitFor()
  await frame.getByText('First draft').waitFor()

  // Leaving straight after typing must not lose the last words.
  await write('<h1>Second draft</h1>')
  await page.reload()
  await frame.getByText('Second draft').waitFor()

  // Another tab opens the same draft, then keeps its own.
  const other = await context.newPage()
  await other.goto(app + '/editor')
  await other.frameLocator('iframe').getByText('Second draft').waitFor()
  await other.locator('.cm-content').click()
  await other.keyboard.press('ControlOrMeta+a')
  await other.keyboard.insertText('<h1>Other tab</h1>')
  await other.getByText('Draft saved in this browser').waitFor()
  await other.waitForTimeout(500)
  await other.close()
  await page.reload()
  await frame.getByText('Second draft').waitFor()

  // Opening a template keeps the work it replaces.
  await page.goto(app + '/editor?template=menu')
  await frame.getByText('Crumb').first().waitFor()
  await button('Bring it back').click()
  await frame.getByText('Second draft').waitFor()
  assert.deepEqual(warnings, [])
  console.log('Draft restore, separate tabs and undoing a replacement passed.')
}

async function checkTools() {
  // A one-pixel PNG becomes part of the page.
  await page.locator('input[accept="image/*"]').setInputFiles({ name: 'red-dot.png', mimeType: 'image/png', buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64') })
  const image = frame.locator('img[alt="red dot"]')
  await image.waitFor({ state: 'attached' })
  assert.match(await image.getAttribute('src'), /^data:image\/png/)
  await button('Find in code').click()
  await page.locator('.cm-search [name=search]').waitFor()
  await page.keyboard.press('Escape')

  await write('<h1>Second draft</h1><button onclick="go()">Go</button><img src="https://a.example/b.png"><script src="https://a.example/c.js"></script>')
  await page.getByText('3 things will not work once published').click()
  await page.getByText('An image will not load').waitFor()
  await button('Switch to Interactive').click()
  await page.getByText('An external script will not load').waitFor()
  await button('Static').click()
  await write('<h1>Second draft</h1>')
  await page.locator('.checks').waitFor({ state: 'detached' })

  await button('Phone width').click()
  await frame.getByText('Second draft').waitFor()
  assert.equal(await page.locator('iframe').evaluate(element => element.clientWidth), 390 - 4)
  await button('Fit the panel').click()

  await button('Theme: system').click()
  await button('Theme: light').click()
  await page.reload()
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark')
  await button('Theme: dark').click()
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), undefined)
  console.log('Pictures, search, publishing checks, device preview and theme passed.')
}

async function checkKey() {
  // A suggested address that is taken finds a free one by itself.
  await page.route('**/available?slug=second-draft', route => route.fulfill({ json: { available: false } }))
  await button('Publish page').click()
  await page.getByRole('radio', { name: '1 hour' }).check()
  await page.getByText('Available', { exact: true }).waitFor()
  assert.match(await page.getByLabel('Page address').inputValue(), /^second-draft-[0-9a-f]{4}$/)

  // A failed publish keeps the form and the draft.
  const upload = url => url.pathname === '/api/pages'
  await page.route(upload, route => route.abort(), { times: 1 })
  await button('Publish now').click()
  await dialog.getByRole('alert').waitFor()
  const response = page.waitForResponse(result => result.request().method() === 'POST' && upload(new URL(result.url())))
  await button('Publish now').click()
  published = await (await response).json()
  const key = published.id + '.' + published.token
  await page.getByRole('heading', { name: 'Save your private key' }).waitFor()
  assert.equal(await page.getByLabel('Public link', { exact: true }).inputValue(), published.url)
  await page.getByRole('img', { name: /QR code/ }).waitFor()

  // Closing asks once. A refresh warns, and still brings the key back.
  await page.keyboard.press('Escape')
  await dialog.getByText(/Without it you cannot change or delete this page/).waitFor()
  await button('Close without saving').click()
  await button('Save your key').waitFor()
  await page.reload()
  assert.deepEqual(warnings.splice(0), ['beforeunload'])
  await button('Save your key').click()
  assert.equal(await page.getByLabel('Private key', { exact: true }).inputValue(), key)
  const download = page.waitForEvent('download')
  await button('Download key').click()
  const file = await readFile(await (await download).path(), 'utf8')
  assert(file.includes(key) && file.includes(published.url))
  await page.getByRole('heading', { name: 'Private key saved' }).waitFor()
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'detached' })
  await page.reload()
  await button('Link and key').waitFor()
  assert.deepEqual(warnings, [])
  // Only the owner's tab holds the key until they choose to keep it.
  assert(!await page.evaluate(token => JSON.stringify(localStorage).includes(token), published.token))
  console.log('Failed publish, unsaved key warning, key download and session restore passed.')
  return file
}

async function checkManage(file) {
  const field = page.getByLabel('Private key', { exact: true })
  const attempt = async (value, message) => {
    await field.fill(value)
    await button('Open page').click()
    await page.getByRole('alert').getByText(message).waitFor()
    assert(await field.evaluate(element => element === document.activeElement))
  }
  await page.evaluate(() => sessionStorage.clear())
  await page.goto(app + '/manage')
  await attempt('hello', /not a whole private key/)
  await attempt(published.url, /That is the public link/)
  await attempt(published.id + '.' + '0'.repeat(64), /No live page matches this key/)
  await page.locator('input[type=file]').setInputFiles({ name: 'key.txt', mimeType: 'text/plain', buffer: Buffer.from(file) })
  await page.waitForURL(app + '/editor')
  await page.getByText('Version 1 is live').waitFor()
  await frame.getByText('Second draft').waitFor()

  // Unpublished changes to a live page survive a refresh.
  await write('<h1>New version</h1>')
  await draftSaved()
  await page.reload()
  await page.getByText('Your unsaved changes are back.').waitFor()
  await button('Save version').click()
  await button('Save new version').click()
  await page.getByText('Version 2 is live at the same link.').waitFor()
  assert((await fetch(published.url).then(result => result.text())).includes('New version'))

  await button('Versions').click()
  await button('Make version 1 live').click()
  await page.getByText('Version 1 is live again.').waitFor()
  await frame.getByText('Second draft').waitFor()

  // Someone else changes the live page before this tab saves.
  const moved = await fetch(app + '/api/pages/' + published.id + '?version=2', {
    method: 'PATCH', headers: { Authorization: 'Bearer ' + published.token, 'If-Match': '3' },
  })
  assert.equal(moved.status, 204)
  await write('<h1>Third version</h1>')
  await button('Save version').click()
  await button('Save new version').click()
  await dialog.getByText(/The page was changed somewhere else/).waitFor()
  await button('Save new version').click()
  await page.getByText('Version 3 is live at the same link.').waitFor()

  await button('Link and key').click()
  await page.getByLabel(/Keep the key in this browser/).check()
  await page.goto(app + '/manage')
  await page.getByRole('button', { name: /^Edit / }).click()
  await page.waitForURL(app + '/editor')
  await button('Delete page').click()
  await dialog.getByRole('button', { name: 'Delete page' }).click()
  await page.getByText('The page is deleted.').waitFor()
  await frame.getByText('Third version').waitFor()
  assert(await button('Publish page').isEnabled())
  await page.goto(app + '/manage')
  await page.getByText(/^Nothing yet/).waitFor()
  console.log('Key errors, key file, update, conflict, restore, kept pages and deletion passed.')
}

async function checkEnded() {
  const visit = async (url, title) => {
    const response = await page.goto(url)
    assert.equal(response.status(), 404)
    await page.getByRole('heading', { name: title }).waitFor()
    assert.equal(await page.getByRole('link', { name: 'Make a page' }).getAttribute('href'), '/editor')
    const plain = await fetch(url)
    assert.equal(plain.status, 404)
    assert(!(await plain.text()).includes('<'))
  }
  await visit(published.url, 'This page has ended')
  await visit(viewer + '/p/' + '0'.repeat(32), 'This page has ended')
  await visit(viewer + '/no-page-' + crypto.randomUUID().slice(0, 8), 'There is no page here')
  await visit(app + '/nope', 'There is no page here')
  // The next step works from the viewer's own address.
  await page.goto(published.url)
  await page.getByRole('link', { name: 'Browse templates' }).click()
  await page.waitForURL(app + '/examples')
  console.log('Ended and missing pages passed.')
}

try {
  await checkDrafts()
  await checkTools()
  await checkManage(await checkKey())
  await checkEnded()
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  if (published) await fetch(app + '/api/pages/' + published.id, {
    method: 'DELETE', headers: { Authorization: 'Bearer ' + published.token },
  })
}
