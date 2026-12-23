import { lifetimes, maxBytes, maxSizeLabel, type Lifetime } from '../src/limits'
import { assets, htmlResponse, reply, type Env } from './common'
import { sandboxResponse } from './sandbox'

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

function hex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

async function digest(input: string) {
  const bytes = new TextEncoder().encode(input)
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
}

async function allowWrite(request: Request, db: D1Database) {
  const window = Math.floor(Date.now() / 600000)
  const bucket = await digest(window + ':' + (request.headers.get('CF-Connecting-IP') ?? 'local'))
  const row = await db.prepare(`INSERT INTO publish_limits VALUES (?, ?, 1)
    ON CONFLICT(bucket) DO UPDATE SET attempts = attempts + 1 WHERE attempts < 20
    RETURNING attempts`).bind(bucket, (window + 1) * 600).first()
  return Boolean(row)
}

async function readRevision(request: Request) {
  const modes = new URL(request.url).searchParams.getAll('mode')
  const mode = modes[0] ?? 'static'
  if (modes.length > 1 || (mode !== 'static' && mode !== 'interactive')) {
    return reply('Choose static or interactive mode.', 400)
  }
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'text/html' || !request.body) {
    return reply('Send a single HTML document.', 415)
  }
  const tooLarge = () => reply(`Keep the HTML at or below ${maxSizeLabel}.`, 413)
  const declared = Number(request.headers.get('Content-Length') ?? -1)
  if (declared > maxBytes) return tooLarge()
  let data: Uint8Array
  if (Number.isSafeInteger(declared) && declared >= 0) {
    // Fixed-length browser uploads can use the runtime's native body reader.
    data = new Uint8Array(await request.arrayBuffer())
    if (data.byteLength > maxBytes) return tooLarge()
  } else {
    // Chunked requests have no size guarantee. Stop as soon as the limit is exceeded.
    const reader = request.body.getReader()
    const buffer = new Uint8Array(maxBytes)
    let length = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      if (length + value.length > maxBytes) {
        await reader.cancel()
        return tooLarge()
      }
      buffer.set(value, length)
      length += value.length
    }
    data = buffer.subarray(0, length)
  }
  try {
    const html = new TextDecoder('utf-8', { fatal: true }).decode(data)
    return html.trim() ? { html, mode } : reply('Add some HTML before publishing.', 400)
  } catch {
    return reply('Choose a UTF-8 document.', 400)
  }
}

async function create(request: Request, env: Env) {
  const ttl = new URL(request.url).searchParams.get('ttl') ?? '24h'
  if (!Object.hasOwn(lifetimes, ttl)) return reply('Choose an available expiry.', 400)
  const revision = await readRevision(request)
  if (revision instanceof Response) return revision
  if (!await allowWrite(request, env.DB)) return reply('Upload limit reached. Try again in ten minutes.', 429)

  const id = hex(crypto.getRandomValues(new Uint8Array(16)))
  const token = hex(crypto.getRandomValues(new Uint8Array(32)))
  const expires = Math.floor(Date.now() / 1000) + lifetimes[ttl as Lifetime]
  await env.DB.batch([
    env.DB.prepare('INSERT INTO pages(id, owner_hash, expires) VALUES (?, ?, ?)')
      .bind(id, await digest(token), expires),
    env.DB.prepare('INSERT INTO revisions(page, version, html, mode) VALUES (?, 1, ?, ?)').bind(id, revision.html, revision.mode),
  ])
  return json({ id, token, expires, url: env.VIEWER_ORIGIN + '/p/' + id }, 201)
}

async function manage(request: Request, env: Env, id: string) {
  const token = request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  if (!token) return reply('A private key is required.', 401)
  const db = env.DB
  const hash = await digest(token)
  const page = await db.prepare(`SELECT active, generation, expires FROM pages
    WHERE id = ? AND owner_hash = ? AND expires > unixepoch()`)
    .bind(id, hash).first<{ active: number; generation: number; expires: number }>()
  if (!page) return reply('Check the private key. This link may have expired or been deleted.', 404)

  if (request.method === 'GET') {
    // Return metadata for every version but only transfer one document.
    const { results } = await db.prepare(`SELECT version, created, mode,
      CASE WHEN version = ? THEN html END AS html FROM revisions
      WHERE page = ? ORDER BY version DESC`).bind(page.active, id).all()
    return json({ ...page, revisions: results })
  }
  if (request.method === 'DELETE') {
    await db.prepare('DELETE FROM pages WHERE id = ? AND owner_hash = ?').bind(id, hash).run()
    return new Response(null, { status: 204 })
  }

  const stale = () => reply('This page changed. Reopen it with your private key before editing.', 409)
  if (request.headers.get('If-Match') !== String(page.generation)) return stale()
  if (request.method === 'PUT') {
    // Version 5 implies a full history. Keep the SQL guard for restores and races.
    if (page.active === 5) return reply('Five-version limit reached.', 409)
    const revision = await readRevision(request)
    if (revision instanceof Response) return revision
    if (!await allowWrite(request, db)) return reply('Upload limit reached. Try again in ten minutes.', 429)
    const inserted = await db.prepare(`INSERT INTO revisions(page, version, html, mode)
      SELECT id, (SELECT max(version)+1 FROM revisions WHERE page = ?), ?, ? FROM pages
      WHERE id = ? AND generation = ? AND expires > unixepoch()
      AND (SELECT count(*) FROM revisions WHERE page = ?) < 5 RETURNING version`)
      .bind(id, revision.html, revision.mode, id, page.generation, id).first()
    if (!inserted) return reply('Five-version limit reached or page changed. Reopen the page to check.', 409)
  } else if (request.method === 'PATCH') {
    const target = Number(new URL(request.url).searchParams.get('version'))
    if (!Number.isInteger(target) || target < 1 || target > 5) return reply('Invalid version.', 400)
    const restored = await db.prepare(`UPDATE pages SET active = ?, generation = generation + 1
      WHERE id = ? AND generation = ? AND expires > unixepoch()
      AND EXISTS (SELECT 1 FROM revisions WHERE page = ? AND version = ?) RETURNING active`)
      .bind(target, id, page.generation, id, target).first()
    if (!restored) return stale()
  } else return reply('Unsupported method.', 405)
  return new Response(null, { status: 204 })
}

export default {
  async fetch(request: Request, env: Env) {
    const { pathname: path, origin } = new URL(request.url)
    try {
      if (path === '/sandbox' && request.method === 'GET') return sandboxResponse()
      const appRoute = ['/', '/editor', '/manage', '/docs', '/examples'].includes(path)
      const example = /^\/examples\/(portfolio|invitation|menu|report|resume|alpine-days|palette)$/.test(path)
      if ((appRoute || example) && request.method === 'GET') {
        const shell = await env.ASSETS.fetch(new URL('/', request.url))
        return shell.ok ? htmlResponse(shell.body, origin) : shell
      }
      if (path === '/api/pages/config' && request.method === 'GET') return json({ viewer: env.VIEWER_ORIGIN })
      if (path === '/api/pages' && request.method === 'POST') return await create(request, env)
      const match = path.match(/^\/api\/pages\/([a-f0-9]{32})$/)
      if (match) return await manage(request, env, match[1])
      return assets(request, env)
    } catch (error) {
      if (String(error).includes('CHECK constraint failed')) return reply('Storage limit reached. Try again later.', 507)
      console.error('Page operation failed', request.method)
      return reply('Could not reach page storage. Try again.', 503)
    }
  },
  async scheduled(_event: ScheduledController, env: Env) {
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM pages WHERE id IN
        (SELECT id FROM pages WHERE expires <= unixepoch() ORDER BY expires LIMIT 500)`),
      env.DB.prepare('DELETE FROM publish_limits WHERE reset <= unixepoch()'),
    ])
  },
}
