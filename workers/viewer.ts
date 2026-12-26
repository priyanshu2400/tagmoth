import { assets, htmlResponse, problem, type Env } from './common'
import { sandboxResponse } from './sandbox'
import { slugError } from '../src/address'
import { shareHead } from './details'

export default {
  async fetch(request: Request, env: Env) {
    try {
      return await view(request, env)
    } catch {
      console.error('Page view failed', request.method)
      return problem(request, env, 'trouble')
    }
  },
}

async function view(request: Request, env: Env) {
  const url = new URL(request.url)
  if (url.pathname === '/sandbox' && request.method === 'GET') return sandboxResponse()
  if (['/', '/editor', '/docs', '/examples', '/manage'].includes(url.pathname) && request.method === 'GET') {
    return Response.redirect(env.APP_ORIGIN + url.pathname, 302)
  }
  const id = url.pathname.match(/^\/p\/([a-f0-9]{32})$/)?.[1]
  const slug = url.pathname.slice(1).replace(/\/$/, '')
  if (!id && slugError(slug)) return assets(request, env)
  const lookup = id ? '?' : '(SELECT page FROM aliases WHERE slug = ?)'
  if (request.method === 'POST' && request.headers.get('X-Report') === '1') {
    await env.DB.prepare(`UPDATE pages SET reported = 1 WHERE id = ${lookup} AND reported = 0 AND expires > unixepoch()`)
      .bind(id ?? slug).run()
    return new Response(null, { status: 204 })
  }
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 })
  const page = await env.DB.prepare(`SELECT html, expires, mode, title, description, aliases.slug
    FROM pages JOIN revisions r ON id = r.page AND active = version LEFT JOIN aliases ON aliases.page = id
    WHERE id = ${lookup} AND expires > unixepoch()`)
    .bind(id ?? slug).first<{ html: string; expires: number; mode: string; title: string; description: string; slug: string | null }>()
  if (!page) {
    // A reserved name with no live page was published before. Any other
    // unknown name was probably mistyped. Random IDs leave no trace.
    const known = id || await env.DB.prepare('SELECT 1 FROM aliases WHERE slug = ?').bind(slug).first()
    return problem(request, env, known ? 'ended' : 'missing')
  }
  if (request.method === 'HEAD') return htmlResponse(null, url.origin)
  const shell = await env.ASSETS.fetch(new URL('/', url))
  if (!shell.ok) return shell
  // Never let a submitted tag close the inert data block in the trusted viewer.
  const { html, expires, mode } = page
  const payload = JSON.stringify({ html, expires, mode }).replaceAll('<', '\\u003c')
  const canonical = env.VIEWER_ORIGIN + '/' + (page.slug ?? 'p/' + id)
  const body = shareHead(await shell.text(), page, canonical).replace('<body>', () =>
    `<body><script id="shared-page" type="application/json">${payload}</script>`)
  return htmlResponse(body, url.origin)
}
