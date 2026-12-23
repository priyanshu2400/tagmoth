import { assets, htmlResponse, type Env } from './common'
import { sandboxResponse } from './sandbox'

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url)
    if (url.pathname === '/sandbox' && request.method === 'GET') return sandboxResponse()
    const match = url.pathname.match(/^\/p\/([a-f0-9]{32})$/)
    if (!match) return assets(request, env)
    const id = match[1]
    if (request.method === 'POST' && request.headers.get('X-Report') === '1') {
      await env.DB.prepare('UPDATE pages SET reported = 1 WHERE id = ? AND reported = 0').bind(id).run()
      return new Response(null, { status: 204 })
    }
    if (request.method !== 'GET') return new Response(null, { status: 405 })
    const page = await env.DB.prepare(`SELECT html, expires, mode FROM pages JOIN revisions
      ON id = page AND active = version WHERE id = ? AND expires > unixepoch()`)
      .bind(id).first()
    if (!page) {
      return new Response('This page has expired or been deleted.', {
        status: 404, headers: { 'Cache-Control': 'no-store' },
      })
    }
    const shell = await env.ASSETS.fetch(new URL('/', url))
    if (!shell.ok) return shell
    // Never let a submitted tag close the inert data block in the trusted viewer.
    const payload = JSON.stringify(page).replaceAll('<', '\\u003c')
    const body = (await shell.text()).replace('<body>', () =>
      `<body><script id="shared-page" type="application/json">${payload}</script>`)
    return htmlResponse(body, url.origin)
  },
}
