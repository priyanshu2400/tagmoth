import { useRef, useState } from 'react'
import { FileKey2 } from 'lucide-react'
import { api, ApiError, type History, type Page } from './api'
import { SavedPages } from './Keys'
import { Footer, Header } from './Site'
import { findKey, writeSession } from './storage'
import './landing.css'

export default function Manage() {
  const [key, setKey] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const file = useRef<HTMLInputElement>(null)

  function fail(text: string) {
    setMessage(text)
    setBusy(false)
    field.current?.focus()
  }

  async function open(page: Pick<Page, 'id' | 'token'>) {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const data = await api<History>('/' + page.id, 'GET', page as Page)
      // The editor reads the page from this tab's session.
      if (!writeSession({ page: { ...page, url: data.url, expires: data.expires }, keySaved: true })) {
        return fail('This browser blocked storage for Tagmoth. Allow it, then try again.')
      }
      location.assign('/editor')
    } catch (error) {
      fail(error instanceof ApiError && error.status === 404
        ? 'No live page matches this key. The page may have expired or been deleted. Check that you copied the whole key.'
        : error instanceof Error ? error.message : 'Could not open the page. Try again.')
    }
  }

  function submit(text: string) {
    const page = findKey(text)
    if (page) void open(page)
    else fail(/^https?:/i.test(text.trim())
      ? 'That is the public link. Paste the private key you were given when you published.'
      : 'That is not a whole private key. It is 97 characters long, with a dot after the first 32.')
  }

  return <div className="landing">
    <Header />
    <main className="manage wrap">
      <div className="manage-open">
        <h1>Change or delete a page</h1>
        <p className="lead">Open a page you published with its private key. You can edit it, go back to an earlier version or take it down.</p>
        <form onSubmit={event => { event.preventDefault(); submit(key) }}>
          <label htmlFor="key">Private key</label>
          <div className="field-row">
            <input id="key" ref={field} type="password" autoComplete="off" autoFocus spellCheck={false} required value={key}
              aria-invalid={!!message} aria-describedby="key-help key-error"
              onChange={event => { setKey(event.target.value); setMessage('') }} />
            <button className="primary" disabled={busy}>{busy ? 'Opening…' : 'Open page'}</button>
          </div>
          <div id="key-error" role="alert" className={message ? 'error' : undefined}>{message}</div>
          <p id="key-help">Saved it as a file?{' '}
            <button type="button" className="text-button" disabled={busy} onClick={() => file.current?.click()}><FileKey2 />Choose the key file</button>
          </p>
          <input hidden ref={file} type="file" accept=".txt,text/plain" onChange={async event => {
            const chosen = event.target.files?.[0]
            event.target.value = ''
            if (!chosen) return
            const text = chosen.size < 20000 ? await chosen.text() : ''
            const page = findKey(text)
            if (!page) return fail('There is no private key in ' + chosen.name + '.')
            setKey(page.id + '.' + page.token)
            void open(page)
          }} />
        </form>
        <SavedPages open={open} busy={busy} />
      </div>
      <aside className="manage-help">
        <h2>What is the private key?</h2>
        <p>A long code that proves the page is yours. Tagmoth has no accounts, so the key does the job of a password. Each page has its own.</p>
        <h3>Where to find it</h3>
        <p>It was shown once, right after you published. Look for a file named <code>tagmoth-key-…txt</code> in your downloads, or wherever you pasted the key.</p>
        <h3>What you can change</h3>
        <p>The code, the title, the sharing description and which version is live. The address and the end date are fixed.</p>
        <h3>If you lost it</h3>
        <p>Nobody can recover it, including us. The page will end by itself on its end date. You can publish the same code again at a new address. <a href="/docs#key">More about keys</a></p>
      </aside>
    </main>
    <Footer />
  </div>
}
