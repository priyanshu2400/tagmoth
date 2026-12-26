import type { PageMode } from './limits'
import type { ShareDetails } from './address'

export type Page = { id: string; token: string; url: string; expires: number }
export type Revision = ShareDetails & { version: number; created: number; html: string | null; mode: PageMode }
export type History = { active: number; generation: number; expires: number; revisions: Revision[]; url: string }

export class ApiError extends Error {
  // Status 0 means the request never reached the server.
  constructor(message: string, public status: number) { super(message) }
}

export async function api<T>(path: string, method = 'GET', page?: Page, html?: string, generation?: number, details?: ShareDetails): Promise<T> {
  const headers = new Headers()
  if (details) headers.set('X-Page-Details', encodeURIComponent(JSON.stringify(details)))
  if (html !== undefined) headers.set('Content-Type', 'text/html; charset=utf-8')
  if (page) headers.set('Authorization', 'Bearer ' + page.token)
  if (generation !== undefined) headers.set('If-Match', String(generation))
  const response = await fetch('/api/pages' + path, { method, headers, body: html }).catch(() => {
    throw new ApiError('Could not reach Tagmoth. Check your connection and try again.', 0)
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: string }
    throw new ApiError(body.error ?? 'Could not complete the request. Try again.', response.status)
  }
  return (response.status === 204 ? undefined : await response.json()) as T
}
