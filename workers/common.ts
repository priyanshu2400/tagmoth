export type Env = {
  DB: D1Database
  ASSETS: Fetcher
  VIEWER_ORIGIN: string
  APP_ORIGIN: string
}

export function reply(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export function htmlResponse(body: string | ReadableStream | null, origin: string, status = 200) {
  return new Response(body, { status, headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': `default-src 'none'; script-src 'self'; img-src 'self' data:; font-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-src ${origin}/sandbox about:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
  } })
}

export function assets(request: Request, env: Env) {
  const path = new URL(request.url).pathname
  if (path.startsWith('/assets/') || path === '/mark.svg' || path === '/page.svg' || path === '/theme.js') return env.ASSETS.fetch(request)
  return problem(request, env, 'missing')
}

// 'ended' is a link that worked once. 'missing' is an address nobody published.
const problems = {
  ended: { status: 404, title: 'This page has ended', text: 'This page has expired or been deleted.' },
  missing: { status: 404, title: 'Page not found', text: 'Page unavailable' },
  trouble: { status: 503, title: 'Tagmoth is having trouble', text: 'Could not open this page. Try again.' },
}

// Browsers get a designed page. Scripts and command-line tools get plain text.
export async function problem(request: Request, env: Env, kind: keyof typeof problems) {
  const { status, title, text } = problems[kind]
  if (request.method === 'GET' && request.headers.get('Accept')?.includes('text/html')) {
    const shell = await env.ASSETS.fetch(new URL('/', request.url)).catch(() => null)
    if (shell?.ok) {
      const body = (await shell.text()).replace(/<title>[^<]*<\/title>/, () => '<title>' + title + '</title><meta name="robots" content="noindex">')
        .replace('<body>', () => '<body data-problem="' + kind + '"><noscript>' + text + '</noscript>')
      return htmlResponse(body, new URL(request.url).origin, status)
    }
  }
  return new Response(request.method === 'HEAD' ? null : text, { status, headers: { 'Cache-Control': 'no-store' } })
}
