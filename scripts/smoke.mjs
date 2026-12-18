import assert from 'node:assert/strict'

const base = process.env.APP_ORIGIN || 'http://127.0.0.1:8787'
const api = base + '/api/pages'
const first = '<h1>Tagmoth test A</h1><script>alert("unsafe")</script>'
const second = '<h1>Tagmoth test B</h1>'
const headers = { 'Content-Type': 'text/html' }
const create = (body, ttl = '1h') => fetch(api + '?ttl=' + ttl, { method: 'POST', headers, body })
const status = async (response, expected) => {
  if (response.status !== expected) {
    throw new Error(`Expected ${expected}, received ${response.status} at ${response.url}`)
  }
}

const examples = ['portfolio', 'invitation', 'menu', 'report', 'resume', 'alpine-days']
for (const path of ['/', '/editor', '/examples', '/manage', '/docs', ...examples.map(slug => '/examples/' + slug)]) {
  await status(await fetch(base + path), 200)
}
await status(await fetch(base + '/examples/missing'), 404)
await status(await create(' '), 400)
await status(await create(first, 'unlimited'), 400)
await status(await create('é'.repeat(524288) + 'x'), 413)

const created = await create(first)
await status(created, 201)
const { token, id, url, expires } = await created.json()
const endpoint = api + '/' + id
const owner = { ...headers, Authorization: 'Bearer ' + token }
const modify = (body, generation) => fetch(endpoint, {
  method: 'PUT', headers: { ...owner, 'If-Match': String(generation) }, body,
})

async function verify(content) {
  const response = await fetch(url)
  await status(response, 200)
  assert.match(response.headers.get('cache-control'), /no-store/)
  const text = await response.text()
  assert(!text.includes(token))
  assert(!text.includes(first))
  const payload = text.match(/id="shared-page" type="application\/json">(.+?)<\/script>/)
  assert(payload, 'Missing viewer payload')
  assert.deepEqual(JSON.parse(payload[1]), { html: content, expires })
}

try {
  assert.equal(new URL(url).pathname, '/p/' + id)
  assert.notEqual(new URL(url).origin, new URL(base).origin)
  assert(Math.abs(expires - Date.now() / 1000 - 3600) < 60)
  await verify(first)
  await status(await fetch(endpoint, { method: 'DELETE' }), 401)
  await status(await fetch(endpoint, { method: 'DELETE', headers: { Authorization: 'Bearer ' + '0'.repeat(64) } }), 404)
  const updates = await Promise.all([modify(second, 1), modify(second, 1)])
  assert.deepEqual(updates.map(r => r.status).sort(), [204, 409])
  await verify(second)
  const history = await fetch(endpoint, { headers: owner }).then(response => response.json())
  assert.equal(history.revisions.length, 2)
  await status(await fetch(endpoint + '?version=1', {
    method: 'PATCH', headers: { ...owner, 'If-Match': '2' },
  }), 204)
  await verify(first)
  await status(await modify(second, 2), 409)
} finally {
  await status(await fetch(endpoint, { method: 'DELETE', headers: owner }), 204)
}
await status(await fetch(url), 404)
console.log('Publish, viewer isolation, owner access, concurrent edits, rollback and deletion passed.')
