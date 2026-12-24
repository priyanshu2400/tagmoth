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

async function expectRejected(body, ttl, expected) {
  const response = await create(body, ttl)
  // During a rolling release an older Worker may still accept this request.
  // Remove the unexpected fixture before failing the check and retrying.
  if (response.status === 201) {
    const { id, token } = await response.json()
    await status(await fetch(api + '/' + id, {
      method: 'DELETE', headers: { Authorization: 'Bearer ' + token },
    }), 204)
  }
  await status(response, expected)
}

const examples = ['portfolio', 'invitation', 'menu', 'report', 'resume', 'alpine-days', 'palette', 'timer', 'cloud-hop']
for (const path of ['/', '/editor', '/examples', '/manage', '/docs', ...examples.map(slug => '/examples/' + slug)]) {
  await status(await fetch(base + path), 200)
}
await status(await fetch(base + '/examples/missing'), 404)
await expectRejected(' ', '1h', 400)
await expectRejected(first, 'unlimited', 400)
await expectRejected(first, '1h&mode=invalid', 400)
await expectRejected(first, '1h&mode=static&mode=interactive', 400)
await expectRejected('é'.repeat(524288) + 'x', '1h', 413)

const created = await create(first)
await status(created, 201)
const { token, id, url, expires } = await created.json()
const endpoint = api + '/' + id
const owner = { ...headers, Authorization: 'Bearer ' + token }
const modify = (body, generation) => fetch(endpoint + '?mode=interactive', {
  method: 'PUT', headers: { ...owner, 'If-Match': String(generation) }, body,
})

async function verify(content, mode = 'static') {
  const response = await fetch(url)
  await status(response, 200)
  assert.match(response.headers.get('cache-control'), /no-store/)
  const text = await response.text()
  assert(!text.includes(token))
  assert(!text.includes(first))
  const payload = text.match(/id="shared-page" type="application\/json">(.+?)<\/script>/)
  assert(payload, 'Missing viewer payload')
  assert.deepEqual(JSON.parse(payload[1]), { html: content, expires, mode })
}

try {
  assert.equal(new URL(url).pathname, '/p/' + id)
  assert.notEqual(new URL(url).origin, new URL(base).origin)
  for (const origin of [base, new URL(url).origin]) {
    const runner = await fetch(origin + '/sandbox')
    await status(runner, 200)
    const policy = runner.headers.get('content-security-policy')
    assert.match(policy, /sandbox allow-scripts;/)
    assert.doesNotMatch(policy, /allow-same-origin/)
    assert.match(policy, /connect-src 'none'/)
    assert(!(await runner.text()).includes(first))
  }
  assert(Math.abs(expires - Date.now() / 1000 - 3600) < 60)
  await verify(first)
  await status(await fetch(endpoint, { method: 'DELETE' }), 401)
  await status(await fetch(endpoint, { method: 'DELETE', headers: { Authorization: 'Bearer ' + '0'.repeat(64) } }), 404)
  const updates = await Promise.all([modify(second, 1), modify(second, 1)])
  assert.deepEqual(updates.map(r => r.status).sort(), [204, 409])
  await verify(second, 'interactive')
  const history = await fetch(endpoint, { headers: owner }).then(response => response.json())
  assert.deepEqual(history.revisions.map(rev => rev.mode), ['interactive', 'static'])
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
