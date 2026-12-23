import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const db = new DatabaseSync(':memory:')
const migrate = name => db.exec(readFileSync('migrations/' + name, 'utf8'))
const snapshot = () => ['pages', 'revisions', 'capacity'].map(table =>
  db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all())
migrate('0001_pages.sql')
db.exec(`INSERT INTO pages(id, owner_hash, expires) VALUES ('test', 'fixture', unixepoch() + 3600);
  INSERT INTO revisions(page, version, html) VALUES ('test', 1, 'café'), ('test', 2, 'updated');
  UPDATE pages SET active = 1, generation = 3 WHERE id = 'test';`)
const before = snapshot()
migrate('0002_larger_pages.sql')
assert.deepEqual(snapshot(), before)
migrate('0003_interactive.sql')
assert.deepEqual(db.prepare('SELECT mode FROM revisions').all().map(row => row.mode), ['static', 'static'])
assert.throws(() => db.exec("UPDATE revisions SET mode = 'invalid'"), /CHECK constraint/)
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [])
const add = db.prepare("INSERT INTO revisions(page, version, html) VALUES ('test', ?, ?)")
const full = 'é'.repeat(524288)
assert.throws(() => add.run(3, full + 'x'), /CHECK constraint/)
const capacity = () => db.prepare('SELECT used, entries FROM capacity').get()
const original = capacity()
db.prepare('UPDATE capacity SET used = ?').run(349 * 1024 * 1024)
add.run(3, full)
assert.equal(capacity().used, 350 * 1024 * 1024)
assert.throws(() => add.run(4, 'x'), /CHECK constraint/)
assert.equal(capacity().entries, original.entries + 1)
assert.equal(db.prepare('SELECT active FROM pages').get().active, 3)
db.prepare('UPDATE capacity SET used = ?').run(original.used + 1024 * 1024)
db.exec("DELETE FROM pages WHERE id = 'test'")
assert.equal(capacity().used, 0)
assert.equal(capacity().entries, 0)
db.close()
console.log('Upgrade preserved existing versions, enforced both byte limits and reclaimed deleted storage.')
