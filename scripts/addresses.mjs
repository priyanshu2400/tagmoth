import assert from 'node:assert/strict'

const app = process.env.APP_ORIGIN || 'http://127.0.0.1:8787'
const api = app + '/api/pages'
const name = 'test-' + crypto.randomUUID().slice(0, 12)
const details = (title, description) => encodeURIComponent(JSON.stringify({ title, description }))
const headers = { 'Content-Type': 'text/html', 'X-Page-Details': details('Café & Friends', 'Tea "today" <at> noon') }
const body = '<h1>Café</h1>'
const create = slug => fetch(api + '?ttl=1h&slug=' + slug, { method: 'POST', headers, body })
const available = () => fetch(api + '/available?slug=' + name).then(r => r.json()).then(r => r.available)
const fixtures = []
try {
  for (const slug of ['editor', 'ab', 'a--b', 'a%2Fb', 'upperCase', 'x'.repeat(49)]) {
    const rejected = await create(slug)
    if (rejected.status === 201) fixtures.push(await rejected.json())
    assert.equal(rejected.status, 400)
  }
  assert.equal(await available(), true)
  const attempts = await Promise.all([create(name), create(name)])
  for (const r of attempts) if (r.status === 201) fixtures.push(await r.json())
  assert.deepEqual(attempts.map(r => r.status).sort(), [201, 409])
  assert.equal(await available(), false)
  const { id, token, url } = fixtures[0]
  const endpoint = api + '/' + id
  const auth = { ...headers, Authorization: 'Bearer ' + token }
  assert.equal(new URL(url).pathname, '/' + name)
  const legacy = new URL('/p/' + id, url)
  const text = await fetch(url).then(r => r.text())
  assert.match(text, /<title>Café &amp; Friends<\/title>/)
  assert(text.includes('property="og:description" content="Tea &quot;today&quot; &lt;at&gt; noon"'))
  assert(text.includes('property="og:url" content="' + url + '"'))
  assert(!text.includes(token) && !text.includes('workers.dev') && !text.includes('Tagmoth —'))
  assert.equal((await fetch(legacy)).status, 200)
  assert.equal((await fetch(url, { method: 'HEAD' })).status, 200)
  assert.equal((await fetch(url, { method: 'POST', headers: { 'X-Report': '1' } })).status, 204)
  const save = title => fetch(endpoint, {
    method: 'PUT', body, headers: { ...auth, 'If-Match': '1', 'X-Page-Details': details(title, 'Updated') },
  })
  assert.equal((await save('x'.repeat(101))).status, 400)
  assert.equal((await save('One </title> & $&')).status, 204)
  const history = await fetch(endpoint, { headers: auth }).then(r => r.json())
  assert.equal(history.url, url)
  assert.equal(history.revisions[0].title, 'One </title> & $&')
  assert((await fetch(url).then(r => r.text())).includes('<title>One &lt;/title&gt; &amp; $&amp;</title>'))
  assert.equal((await fetch(endpoint + '?version=1', {
    method: 'PATCH', headers: { ...auth, 'If-Match': '2' },
  })).status, 204)
  assert.equal(await fetch(url).then(r => r.text()), text)
} finally {
  for (const fixture of fixtures) {
    const deleted = await fetch(api + '/' + fixture.id, {
      method: 'DELETE', headers: { Authorization: 'Bearer ' + fixture.token },
    })
    assert.equal(deleted.status, 204)
  }
}
assert.equal((await fetch(fixtures[0].url)).status, 404)
assert.equal(await available(), false)
console.log('Unique aliases, metadata, reporting, legacy URLs, restore and post-deletion hold passed.')
