import type { PageMode } from './limits'

export type Page = { id: string; token: string; url: string; expires: number }
export type Revision = { version: number; created: number; html: string | null; mode: PageMode }
export type History = { active: number; generation: number; expires: number; revisions: Revision[] }

export async function api<T>(path: string, method = 'GET', page?: Page, html?: string, generation?: number): Promise<T> {
  const headers = new Headers()
  if (html !== undefined) headers.set('Content-Type', 'text/html; charset=utf-8')
  if (page) headers.set('Authorization', 'Bearer ' + page.token)
  if (generation !== undefined) headers.set('If-Match', String(generation))
  const response = await fetch('/api/pages' + path, { method, headers, body: html })
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: string }
    throw new Error(body.error ?? 'Could not complete the request. Try again.')
  }
  return (response.status === 204 ? undefined : await response.json()) as T
}
