import assert from 'node:assert/strict'
import { getPlatformProxy } from 'wrangler'

// Use only Wrangler's local bindings and loopback endpoints.
const proxy = await getPlatformProxy({ configPath: 'wrangler.jsonc' })
const db = proxy.env.DB
const active = crypto.randomUUID().replaceAll('-', '')
const expired = crypto.randomUUID().replaceAll('-', '')
const viewer = 'http://127.0.0.1:8788/p/'
const rows = id => db.prepare('SELECT * FROM revisions WHERE page = ?').bind(id).first()
try {
  for (const [id, seconds] of [[active, 3600], [expired, -1]]) {
    await db.batch([
      db.prepare("INSERT INTO pages(id, owner_hash, expires) VALUES (?, 'fixture', unixepoch() + ?)").bind(id, seconds),
      db.prepare("INSERT INTO revisions(page, version, html) VALUES (?, 1, '<p>Test</p>')").bind(id),
    ])
  }
  assert.equal((await fetch(viewer + expired)).status, 404)
  assert(await rows(expired), 'Expected content to exist before cleanup')
  assert.equal((await fetch('http://127.0.0.1:8787/__scheduled')).status, 200)
  assert.equal(await rows(expired), null)
  assert(await rows(active))
  assert.equal((await fetch(viewer + active)).status, 200)
  console.log('Expiry blocked access before cleanup. Cleanup removed only expired data.')
} finally {
  await db.prepare('DELETE FROM pages WHERE id IN (?, ?)').bind(active, expired).run()
  await proxy.dispose()
}
