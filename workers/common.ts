export type Env = {
  DB: D1Database
  ASSETS: Fetcher
  VIEWER_ORIGIN: string
  APP_ORIGIN: string
}

export function reply(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export function htmlResponse(body: string | ReadableStream | null, origin: string) {
  return new Response(body, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': `default-src 'none'; script-src 'self'; img-src 'self' data:; font-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-src ${origin}/sandbox about:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
  } })
}

export function assets(request: Request, env: Env) {
  const path = new URL(request.url).pathname
  if (path.startsWith('/assets/') || path === '/mark.svg' || path === '/page.svg') return env.ASSETS.fetch(request)
  return new Response('Page unavailable', {status: 404})
}
