import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

const api = (process.env.APP_ORIGIN || 'http://127.0.0.1:8787') + '/api/pages'
const limit = 1024 * 1024
const digest = text => createHash('sha256').update(text).digest('hex')
const headers = { 'Content-Type': 'text/html; charset=utf-8' }

function document(version) {
  const title = `<h1>Tagmoth · Café ${version}</h1>`
  const suffix = '<!-- </script> -->'
  const gap = limit - Buffer.byteLength(title + suffix)
  const html = title + 'x'.repeat(gap) + suffix
  assert.equal(Buffer.byteLength(html), limit)
  return html
}

async function check(label, url, options, expected) {
  const start = performance.now()
  const response = await fetch(url, {
    ...options, headers: { ...options.headers, 'X-Tagmoth-Check': 'size' },
  })
  const bytes = await response.arrayBuffer()
  console.log(`${label} · ${response.status} · ${bytes.byteLength} bytes · ${Math.round(performance.now() - start)} ms`)
  assert.equal(response.status, expected, label)
  return new TextDecoder().decode(bytes)
}

const body = document(1)
await check('Oversize upload', api, { method: 'POST', headers, body: body + '!' }, 413)
if (!process.env.APP_ORIGIN) {
  // Exercise the no-Content-Length path and a split UTF-8 character locally.
  async function* chunks(extra) {
    yield Buffer.alloc(limit - 2, 97)
    yield Uint8Array.of(0xc3)
    yield Uint8Array.of(0xa9, ...extra)
  }
  const stream = extra => ({ method: 'POST', headers, body: chunks(extra), duplex: 'half' })
  await check('Oversize stream', api, stream([33]), 413)
  const result = JSON.parse(await check('Full stream', api + '?ttl=7d', stream([]), 201))
  try {
    assert(Math.abs(result.expires - Date.now() / 1000 - 604800) < 120)
  } finally {
    await check('Delete stream fixture', api + '/' + result.id, {
      method: 'DELETE', headers: { Authorization: 'Bearer ' + result.token },
    }, 204)
  }
}
const { id, token, url, expires } = JSON.parse(await check('Publish', api, { method: 'POST', headers, body }, 201))
const endpoint = api + '/' + id
const auth = { ...headers, Authorization: 'Bearer ' + token }
const match = n => ({ ...auth, 'If-Match': String(n) })

async function verifyViewer(version) {
  const text = await check('Viewer v' + version, url, {}, 200)
  const prefix = 'id="shared-page" type="application/json">'
  const start = text.indexOf(prefix) + prefix.length
  const end = text.indexOf('</script>', start)
  assert(start >= prefix.length && end > start)
  const payload = JSON.parse(text.slice(start, end))
  assert.equal(digest(payload.html), digest(document(version)))
  assert.equal(payload.expires, expires)
}

try {
  assert(Math.abs(expires - Date.now() / 1000 - 86400) < 120)
  await verifyViewer(1)
  await check('Oversize edit', endpoint, { method: 'PUT', headers: match(1), body: body + '!' }, 413)
  for (let version = 2; version <= 5; version++) {
    await check('Save v' + version, endpoint, {
      method: 'PUT', headers: match(version - 1), body: document(version),
    }, 204)
  }
  await check('Sixth version', endpoint, { method: 'PUT', headers: match(5), body }, 409)
  const history = await check('Five-version history', endpoint, { headers: auth }, 200)
  assert(Buffer.byteLength(history) < limit + 2048)
  const { revisions, active, generation } = JSON.parse(history)
  assert.equal(active, 5)
  assert.equal(revisions.length, 5)
  assert.equal(revisions.filter(row => row.html !== null).length, 1)
  assert.equal(digest(revisions.find(row => row.version === active).html), digest(document(5)))
  await verifyViewer(5)
  await check('Restore', endpoint + '?version=1', { method: 'PATCH', headers: match(generation) }, 204)
  await verifyViewer(1)
} finally {
  await check('Delete test page', endpoint, { method: 'DELETE', headers: auth }, 204)
}
await check('Deleted viewer', url, {}, 404)
