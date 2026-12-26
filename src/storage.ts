import type { Page } from './api'
import { slugError } from './address'
import type { PageMode } from './limits'

// Everything here stays in the browser on the editor's origin. Published and
// previewed pages cannot read it: they run on another origin, without scripts
// or in an opaque sandbox.

function read<T>(area: 'localStorage' | 'sessionStorage', key: string): T | null {
  try {
    return JSON.parse(window[area].getItem(key) ?? 'null') as T | null
  } catch {
    return null
  }
}

function write(area: 'localStorage' | 'sessionStorage', key: string, value: unknown) {
  try {
    if (value === null) window[area].removeItem(key)
    else window[area].setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

// One slot for a page that has not been published, one for edits to a live
// page, and one for the last code that something else replaced.
export type Slot = 'new' | 'edit' | 'previous'
export type Draft = {
  source: string
  mode: PageMode
  fileName: string
  saved: number
  // An untouched template can be replaced without asking.
  pristine?: boolean
  // Edits belong to one live page and the version they started from.
  id?: string
  generation?: number
}
export const draftKey = (slot: Slot) => 'tagmoth.draft.' + slot

const isDraft = (draft: Draft | null) => !!draft && typeof draft.source === 'string' && !!draft.source.trim() &&
  (draft.mode === 'static' || draft.mode === 'interactive')

// Each tab keeps its own copy, so two open editors never swap drafts on a
// refresh. The shared copy is there after the tab or the browser closes.
export function readDraft(slot: Slot): Draft | null {
  for (const area of ['sessionStorage', 'localStorage'] as const) {
    const draft = read<Draft>(area, draftKey(slot))
    if (isDraft(draft)) return draft
  }
  return null
}
export function writeDraft(slot: Slot, draft: Draft | null) {
  const key = draftKey(slot)
  if (draft) {
    // A full store keeps its old value. Remove it so it cannot come back later.
    if (!write('sessionStorage', key, draft)) write('sessionStorage', key, null)
    if (write('localStorage', key, draft)) return true
    write('localStorage', key, null)
    return false
  }
  // Leave the shared copy alone when another tab wrote it.
  const mine = read<Draft>('sessionStorage', key)
  const shared = read<Draft>('localStorage', key)
  write('sessionStorage', key, null)
  if (mine && shared && mine.saved === shared.saved) write('localStorage', key, null)
  return true
}

// The open page and its key survive a refresh. They go when the tab closes.
export type Session = { page: Page; keySaved: boolean }
const validPage = (page?: Page) => !!page && /^[a-f0-9]{32}$/.test(page.id) && /^[a-f0-9]{64}$/.test(page.token)
function readPage(key: string) {
  const session = read<Session>('sessionStorage', key)
  return session && validPage(session.page) && session.page.expires * 1000 > Date.now() ? session : null
}
export const readSession = () => readPage('tagmoth.page')
export const writeSession = (session: Session | null) => write('sessionStorage', 'tagmoth.page', session)
// Pages the user moved on from before saving their keys.
export function readLoose() {
  const pages = read<Page[]>('sessionStorage', 'tagmoth.unsaved')
  return Array.isArray(pages) ? pages.filter(page => validPage(page) && page.expires * 1000 > Date.now()) : []
}
function writeLoose(pages: Page[]) {
  write('sessionStorage', 'tagmoth.unsaved', pages.length ? pages : null)
  return pages
}
export const addLoose = (page: Page) => writeLoose([page, ...readLoose().filter(item => item.id !== page.id)])
export const dropLoose = (page: Page) => writeLoose(readLoose().filter(item => item.id !== page.id))

// Code typed on the homepage, on its way to the editor.
export const sendToEditor = (source: string) => write('sessionStorage', 'tagmoth.handoff', source)
export function takeHandoff() {
  const source = read<string>('sessionStorage', 'tagmoth.handoff')
  write('sessionStorage', 'tagmoth.handoff', null)
  return typeof source === 'string' ? source : null
}

// Pages the user chose to keep in this browser. Entries saved by earlier
// releases have a link and expiry only, without a key.
export type SavedPage = Pick<Page, 'url' | 'expires'> & { id?: string; token?: string; title?: string }
const pagesKey = 'tagmoth.links'

export function savedPages(): SavedPage[] {
  const values = read<SavedPage[]>('localStorage', pagesKey)
  if (!Array.isArray(values)) return []
  return values.filter(item => {
    try {
      const url = new URL(item.url)
      return item.expires * 1000 > Date.now() && ['https:', 'http:'].includes(url.protocol) &&
        (/^\/p\/[0-9a-f]{32}$/.test(url.pathname) || !slugError(url.pathname.slice(1)))
    } catch {
      return false
    }
  })
}
export function keepPage(page: Page, title = '') {
  const { url, expires, id, token } = page
  return write('localStorage', pagesKey, [{ url, expires, id, token, title }, ...savedPages().filter(item => item.url !== url)].slice(0, 20))
}
export const forgetPage = (url: string) =>
  write('localStorage', pagesKey, savedPages().filter(item => item.url !== url))
export const isKept = (page: Page) => savedPages().some(item => item.url === page.url && item.token === page.token)

export const keyOf = (page: Page) => page.id + '.' + page.token
// Accepts the key alone or the whole text of a saved key file.
export function findKey(text: string) {
  const match = text.match(/(?:^|[^a-f0-9])([a-f0-9]{32})\.([a-f0-9]{64})(?![a-f0-9])/)
  return match ? { id: match[1], token: match[2] } : null
}
// Links made without a chosen name end in 32 random characters.
export function pageName(url: string) {
  const path = new URL(url).pathname
  return path.startsWith('/p/') ? 'Untitled page' : path.slice(1)
}
