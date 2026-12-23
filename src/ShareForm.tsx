import { useEffect, useState } from 'react'
import { Check, Shuffle, Send } from 'lucide-react'
import { api } from './api'
import { slugError, type ShareDetails } from './address'
import type { Lifetime } from './limits'

function suggest(source: string) {
  const template = document.createElement('template')
  template.innerHTML = source
  const doc = template.content
  const text = doc.querySelector('title')?.textContent || doc.querySelector('h1')?.textContent || ''
  const description = doc.querySelector('meta[name="description" i]')?.getAttribute('content') || ''
  return { title: text.replace(/\s+/g, ' ').trim().slice(0, 100),
    description: description.replace(/\s+/g, ' ').trim().slice(0, 240) }
}

function randomName() {
  return 'page-' + crypto.randomUUID().slice(0, 8)
}

function defaultName(title: string) {
  const name = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48).replace(/^-|-$/g, '')
  return slugError(name) ? randomName() : name
}

type Props = {
  source: string
  previous?: ShareDetails
  url?: string
  ttl: Lifetime
  busy: boolean
  message: string
  submit: (details: ShareDetails, slug: string) => void
}

export default function ShareForm({ source, previous, url, ttl, busy, message, submit }: Props) {
  const [initial] = useState(() => previous?.title ? previous : suggest(source))
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description)
  const [slug, setSlug] = useState(() => defaultName(initial.title))
  const [host, setHost] = useState('')
  const [check, setCheck] = useState<{ slug: string; state: 'free' | 'taken' | 'unknown' }>()
  const problem = slugError(slug)
  const state = check?.slug === slug ? check.state : undefined

  useEffect(() => {
    if (url) return
    api<{ viewer: string }>('/config').then(data => setHost(new URL(data.viewer).host)).catch(() => {})
  }, [url])

  useEffect(() => {
    if (url || problem) return
    let current = true
    const timer = setTimeout(async () => {
      try {
        const result = await api<{ available: boolean }>('/available?slug=' + encodeURIComponent(slug))
        if (current) setCheck({ slug, state: result.available ? 'free' : 'taken' })
      } catch {
        if (current) setCheck({ slug, state: 'unknown' })
      }
    }, 320)
    return () => { current = false; clearTimeout(timer) }
  }, [slug, problem, url])

  return <form className="share-form" onSubmit={event => {
    event.preventDefault()
    if (!busy && title.trim() && (url || (!problem && state !== 'taken'))) {
      submit({ title: title.trim(), description: description.replace(/\s+/g, ' ').trim() }, slug)
    }
  }}>
    <label>Page title<input required disabled={busy} maxLength={100} value={title}
      placeholder="Rahul & Priya’s wedding" onChange={event => setTitle(event.target.value)} /></label>
    {url ? <label>Page address<input readOnly value={url} /></label> : <>
      <label htmlFor="page-address">Page address</label>
      <div className="address-row">
        <span>{host ? host + '/' : '…/'}</span>
        <input id="page-address" autoCapitalize="none" autoComplete="off" disabled={busy}
          spellCheck={false} required maxLength={48} value={slug} aria-describedby="availability"
          onChange={event => setSlug(event.target.value.toLowerCase())} />
        <button type="button" aria-label="Generate random address" title="Generate random address"
          disabled={busy} onClick={() => setSlug(randomName())}><Shuffle /></button>
      </div>
      <div id="availability" role="status" className={problem || state === 'taken' ? 'danger' : ''}>
        {problem || (state === 'free' ? <span><Check />Available</span> : state === 'taken'
          ? 'Address taken. Try another name.' : state === 'unknown' ? 'We’ll check when you publish.' : 'Checking availability…')}
      </div>
    </>}
    <label>Sharing description <span>Optional</span>
      <textarea maxLength={240} rows={3} disabled={busy} value={description}
        placeholder="Add a short description for messaging apps and social platforms."
        onChange={event => setDescription(event.target.value)} />
    </label>
    <p>{url ? 'Your link and expiry will stay the same.' :
      'Anyone with the link can view this page for ' + ({ '1h': '1 hour', '24h': '24 hours', '7d': '7 days' })[ttl] + '. The address is fixed once published.'}</p>
    {message && <div role="alert" className="error">{message}</div>}
    <button className="primary" disabled={busy || !title.trim() || (!url && (!!problem || state === 'taken' || !state))}>
      <Send />{busy ? 'Working…' : url ? 'Save changes' : 'Publish now'}
    </button>
  </form>
}
