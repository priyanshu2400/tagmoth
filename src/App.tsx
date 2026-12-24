import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowUpRight, Check, ChevronDown, CircleHelp, ClipboardPaste, Clock3, CodeXml,
  Copy, Download, Expand, LayoutGrid, KeyRound, Monitor, RefreshCcw, Send, ShieldCheck,
  Smartphone, Trash2, Upload, X, Eye, Minimize2, Plus, Zap, FileCode2,
} from 'lucide-react'
import { findTemplate, templates } from './templates'
import { RecentLinks, RememberLink, forgetLink } from './Recent'
import { maxBytes, maxSizeLabel, type Lifetime, type PageMode } from './limits'
import { InteractiveFrame, RunButton } from './Interactive'
import { api, type Page, type History } from './api'
import { Editor } from './Editor'
import Frame from './Frame'
import ShareForm from './ShareForm'
import type { ShareDetails } from './address'

const QRCode = lazy(() => import('qrcode.react').then(module => ({ default: module.QRCodeSVG })))
const bytes = (text: string) => new TextEncoder().encode(text).length
const initial = findTemplate(new URLSearchParams(location.search).get('template'))
const initialModal = location.pathname === '/manage' ? 'manage' : null

function download(source: string, fileName: string) {
  const link = document.createElement('a')
  link.download = fileName
  link.href = URL.createObjectURL(new Blob([source], { type: 'text/html;charset=utf-8' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
const formatTime = (epoch: number) => new Date(epoch * 1000).toLocaleString(undefined, {
  dateStyle: 'medium', timeStyle: 'short',
})

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  return <dialog ref={dialog} aria-label={title} onCancel={e => { e.preventDefault(); close() }}>
    <div className="dialog-heading"><h2>{title}</h2>
      <button aria-label="Close" onClick={close}><X /></button>
    </div>
    {children}
  </dialog>
}

function CopyButton({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false)
  return <button title={done ? 'Copied' : label} aria-label={done ? 'Copied' : label} onClick={async () => {
    try {
      await navigator.clipboard.writeText(value)
      setDone(true)
      setTimeout(() => setDone(false), 1800)
    } catch {
      window.prompt('Copy manually', value)
    }
  }}>{done ? <Check /> : <Copy />}</button>
}

export default function App() {
  const [source, setSource] = useState(initial?.html ?? '')
  const [preview, setPreview] = useState(initial?.html ?? '')
  const [mode, setMode] = useState<PageMode>(initial?.interactive ? 'interactive' : 'static')
  // Only the bundled templates start automatically in the editor.
  const [running, setRunning] = useState(!!initial?.interactive)
  const [templateRun, setTemplateRun] = useState(0)
  const hasScript = useMemo(() => /<script\b|\son[a-z]+\s*=/i.test(source), [source])
  const [fileName, setFileName] = useState(initial ? initial.slug + '.html' : 'index.html')
  const [ttl, setTTL] = useState<Lifetime>('24h')
  const [mobile, setMobile] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [showOutput, setShowOutput] = useState(!!initial)
  const [modal, setModal] = useState<'manage' | 'help' | 'publish' | 'published' | 'delete' | 'versions' | 'templates' | null>(initialModal)
  const [page, setPage] = useState<Page>()
  const [history, setHistory] = useState<History>()
  const [key, setKey] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const size = useMemo(() => bytes(source), [source])
  const oversized = size > maxBytes
  const local = page?.url.startsWith('http://127.0.0.1:')

  useEffect(() => {
    const timer = setTimeout(() => setPreview(oversized ? '' : source), 180)
    return () => clearTimeout(timer)
  }, [source, oversized])

  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !modal) setExpanded(false)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [modal])

  function close() {
    if (busy) return
    if (location.pathname === '/manage') window.history.replaceState(null, '', '/editor')
    setKey('')
    setMessage('')
    setModal(null)
  }

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      await action()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function edit(text: string) {
    setRunning(false)
    setSource(text)
  }

  function replace(text: string, name = 'index.html', nextMode: PageMode = 'static') {
    if (bytes(text) > maxBytes) throw new Error(`Choose HTML up to ${maxSizeLabel}.`)
    setFileName(name)
    edit(text)
    setMode(nextMode)
    setShowOutput(false)
    setMessage('')
  }

  function upload(file?: File) {
    if (!file) return
    run(async () => {
      if (!/\.html?$/i.test(file.name)) throw new Error('Choose an .html or .htm file.')
      if (file.size > maxBytes) throw new Error(`Choose a file up to ${maxSizeLabel}.`)
      replace(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()), file.name)
    })
  }

  async function load(owner: Page) {
    const data = await api<History>('/' + owner.id, 'GET', owner)
    const active = data.revisions.find(item => item.version === data.active)
    if (!active?.html) throw new Error('Could not load the current version. Please try again.')
    setPage({ ...owner, expires: data.expires, url: data.url })
    setHistory(data)
    replace(active.html, 'index.html', active.mode ?? 'static')
    setKey('')
  }

  function publish(details: ShareDetails, slug: string) {
    setRunning(false)
    run(async () => {
      if (page && history) {
        await api('/' + page.id + '?mode=' + mode, 'PUT', page, source, history.generation, details)
        await load(page)
      } else {
        const created = await api<Page>('?ttl=' + ttl + '&mode=' + mode + '&slug=' + encodeURIComponent(slug),
          'POST', undefined, source, undefined, details)
        setPage(created)
        setHistory({ active: 1, generation: 1, expires: created.expires, url: created.url,
          revisions: [{ version: 1, created: Date.now() / 1000, html: source, mode, ...details }] })
      }
      setModal('published')
    })
  }

  function reset() {
    setPage(undefined)
    setHistory(undefined)
    window.history.replaceState(null, '', '/editor')
    replace('')
    setModal(null)
  }

  const error = message && <div role="alert" className="error">{message}</div>
  const badge = page && history && <button className="plain" onClick={() => setModal('versions')}>
    <RefreshCcw />Version {history.active}</button>

  return <div className="shell">
    <header className="top">
      <a className="brand" href="/"><img src="/mark.svg" alt="" />Tagmoth</a>
      <nav>
        {page && <button onClick={() => setModal('published')}><KeyRound />Link & key</button>}
        {page ? <button onClick={() => {
          if (confirm('Start a new page? Save your private key first to manage this link later.')) reset()
        }}><Plus />New page</button> :
          <button onClick={() => { setMessage(''); setModal('manage') }}><KeyRound />Manage page</button>}
        <button title="How it works" aria-label="How it works" onClick={() => setModal('help')}><CircleHelp /></button>
      </nav>
    </header>
    <main className="workspace" onDragOver={event => { event.preventDefault(); setDragging(true) }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false) }}
      onDrop={event => { event.preventDefault(); setDragging(false); upload(event.dataTransfer.files[0]) }}>
      {dragging && <div className="drop">Drop your HTML file here</div>}
      <div className="toolbar">
        <div className="group">
          <input hidden ref={input} type="file" accept=".html,.htm,text/html" onChange={e => {
            upload(e.target.files?.[0]); e.target.value = ''
          }} />
          <button className="outline" onClick={() => input.current?.click()}><Upload />Upload HTML</button>
          <button className="outline" onClick={() => run(async () => {
            const text = await navigator.clipboard.readText().catch(() => '')
            if (!text) throw new Error('Paste directly into the source editor with Ctrl+V or ⌘V.')
            replace(text)
          })}><ClipboardPaste />Paste</button>
          {page ? badge : <button onClick={() => setModal('templates')}><LayoutGrid />Templates</button>}
        </div>
        <div className="group publish">
          {page ? <button onClick={() => setModal('delete')}><Trash2 />Delete</button> :
            <label className="lifetime"><Clock3 /><span>Expires in</span>
              <select aria-label="Expires in" value={ttl} onChange={e => setTTL(e.target.value as Lifetime)}>
                <option value="1h">1 hour</option>
                <option value="24h">24 hours</option>
                <option value="7d">7 days</option>
              </select><ChevronDown />
            </label>}
          <button className="primary" onClick={() => { setRunning(false); setMessage(''); setModal('publish') }}
            disabled={busy || !source.trim() || oversized || history?.revisions.length === 5}>
            <Send />{busy ? 'Working…' : page ? 'Save version' : 'Publish page'}
          </button>
        </div>
      </div>
      {!modal && error}
      <div className="mode-row">
        <div className="mode-picker" role="group" aria-label="Publishing mode">
          {(['static', 'interactive'] as const).map(option =>
            <button key={option} aria-pressed={mode === option} disabled={busy}
              onClick={() => { setMode(option); setRunning(false) }}>
              {option === 'static' ? <><FileCode2 />Static</> : <><Zap />Interactive</>}
            </button>)}
        </div>
        <span role="status">{mode === 'interactive' ? 'JavaScript runs automatically on the published page.' :
          hasScript ? 'JavaScript detected. Choose Interactive to enable it.' : 'HTML and CSS only. Choose Interactive for JavaScript.'}</span>
      </div>
      <div className="switcher">
        <button aria-pressed={!showOutput} onClick={() => { setRunning(false); setShowOutput(false) }}><CodeXml />Code</button>
        <button aria-pressed={showOutput} onClick={() => setShowOutput(true)}><Eye />Preview</button>
      </div>
      <div className={`panels ${showOutput ? 'show-output' : ''}`}>
        <section className="panel input">
          <div className="panel-head">
            <h2><CodeXml />{fileName}</h2>
            <button title="Download HTML" aria-label="Download HTML" disabled={!source} onClick={() => download(source, fileName)}><Download /></button>
            <CopyButton value={source} label="Copy HTML" />
            <button title="Clear editor" aria-label="Clear editor" onClick={() => replace('')}><Trash2 /></button>
          </div>
          <Editor source={source} onEdit={edit} />
          <div className="status"><span>{mode === 'interactive' ? 'HTML + CSS + JS' : 'HTML + CSS'}</span><span className={oversized ? 'danger' : ''}>
            {oversized ? `${(size - maxBytes).toLocaleString()} ${size - maxBytes === 1 ? 'byte' : 'bytes'} over ${maxSizeLabel}` :
              `${(size / 1024).toFixed(1)} KiB / ${maxSizeLabel}`}</span></div>
        </section>
        <section className={`panel output ${expanded ? 'full' : ''}`}>
          <div className="panel-head">
            <h2><span className="live" />Live preview</h2>
            <div className="devices">
              <button title="Desktop" aria-label="Desktop width" aria-pressed={!mobile} onClick={() => setMobile(false)}><Monitor /></button>
              <button title="Phone" aria-label="Phone width" aria-pressed={mobile} onClick={() => setMobile(true)}><Smartphone /></button>
            </div>
            <button title={expanded ? 'Exit full screen' : 'Full screen'} aria-label={expanded ? 'Exit full screen' : 'Full screen'}
              onClick={() => setExpanded(!expanded)}>{expanded ? <Minimize2 /> : <Expand />}</button>
          </div>
          {mode === 'interactive' && !oversized && source.trim() && <div className="run-strip">
            <span>{running ? 'Editing stops this run.' : 'Only run code you trust.'}</span>
            <RunButton preview running={running} toggle={() => setRunning(!running)} />
          </div>}
          <div className={`canvas ${mobile ? 'phone' : ''}`}>
            {oversized ? <p>HTML exceeds {maxSizeLabel}</p> : running ? <InteractiveFrame key={templateRun} source={source} preview /> : preview.trim() ? <Frame source={preview} preview /> :
              <div className="empty-preview">
                <div className="preview-icon" aria-hidden="true"><CodeXml /></div>
                <h3>See your page here</h3>
                <p>Paste code or drop in one HTML file with your CSS and JavaScript inside.</p>
                <button className="outline" onClick={() => setModal('templates')}><LayoutGrid />Choose a template</button>
              </div>}
          </div>
        </section>
      </div>
      <footer className="foot"><ShieldCheck />Sandboxed preview <span>·</span> External scripts, API calls and form submissions are blocked.</footer>
    </main>
    {modal === 'templates' && <Modal title="Choose a template" close={close}>
      {source && <p>Selecting a template replaces the current code. You can undo the change in the editor.</p>}
      <div className="template-picker">
        {templates.map(template => <button key={template.slug} onClick={() => {
          replace(template.html, template.slug + '.html', template.interactive ? 'interactive' : 'static')
          setRunning(!!template.interactive)
          setTemplateRun(run => run + 1)
          window.history.replaceState(null, '', '/editor?template=' + template.slug)
          setShowOutput(true)
          close()
        }}>{template.title}{template.interactive && <small><Zap />Interactive</small>}<ArrowUpRight /></button>)}
      </div>
    </Modal>}
    {modal === 'help' && <Modal title="How Tagmoth works" close={close}>
      <p>Drop in one HTML file, paste your code or choose a template. Use embedded styles and inline images. Static mode disables scripts.</p>
      <p>Use ordinary links in either mode. Try <code>&lt;a href="mailto:orders@example.com"&gt;Order&lt;/a&gt;</code> or use tel: and full HTTPS addresses. Published links open directly. The editor asks first to protect your draft.</p>
      <p>Choose Interactive for inline JavaScript and select Run preview. Edits stop the preview. Published scripts start automatically in a sandbox. External scripts, API calls and form submissions are blocked.</p>
      <p>Downloads contain the original HTML. Opening a downloaded file runs it outside the Tagmoth sandbox.</p>
      <p>Choose an expiry, then select Publish page to edit the title, web address and sharing description. The address stays fixed and is reserved until 30 days after expiry. Keep your private key for edits and deletion.</p>
      <p>Save up to five versions at the same link. Restoring an earlier version keeps the original expiry.</p>
    </Modal>}
    {modal === 'manage' && <Modal title="Manage a page" close={close}>
      <form onSubmit={event => {
        event.preventDefault()
        run(async () => {
          const [id, token] = key.trim().split('.')
          if (!/^[a-f0-9]{32}$/.test(id) || !/^[a-f0-9]{64}$/.test(token)) throw new Error('Enter the private key from publishing.')
          await load({ id, token, url: '', expires: 0 })
          setModal('versions')
        })
      }}>
        <label>Private key<input type="password" value={key} onChange={e => setKey(e.target.value)} required /></label>
        {error}
        <button className="primary" disabled={busy}>Open page</button>
      </form>
      <RecentLinks />
    </Modal>}
    {modal === 'publish' && <Modal title={page ? 'Save a new version' : 'Publish your page'} close={close}>
      <ShareForm source={source} previous={history?.revisions.find(item => item.version === history.active)}
        url={page?.url} ttl={ttl} busy={busy} message={message} submit={publish} />
    </Modal>}
    {modal === 'published' && page && <Modal title={local ? 'Local preview published' : 'Your page is live'} close={close}>
      <div className="sharing">
        {!local && <Suspense fallback={null}>
          <QRCode value={page.url} size={108} marginSize={4} title="Scan to open the public page" />
        </Suspense>}
        <p>{local ? 'This link works on this computer while Tagmoth is running.' : 'Scan the QR code or share the link with anyone.'} Expires {formatTime(page.expires)}.</p>
      </div>
      <label>{local ? 'Local link' : 'Public link'}<div className="copyrow"><input readOnly value={page.url} onFocus={e => e.target.select()} />
        <CopyButton label="Copy page link" value={page.url} /></div></label>
      <RememberLink page={page} />
      <p>{history?.revisions.find(item => item.version === history.active)?.mode === 'interactive'
        ? 'JavaScript starts automatically when visitors open this link.' : 'Published in static mode. Scripts stay off.'}</p>
      <label>Private key<div className="copyrow"><input type="password" readOnly value={page.id + '.' + page.token} />
        <CopyButton label="Copy private key" value={page.id + '.' + page.token} /></div></label>
      <p>Save this key privately before leaving. You’ll need it to edit, restore or delete the page.</p>
      <a className="primary" href={page.url} target="_blank" rel="noreferrer">Open page <ArrowUpRight /></a>
    </Modal>}
    {modal === 'versions' && page && history && <Modal title="Page history" close={close}>
      <p>{history.revisions.length} of 5 versions saved. Expires {formatTime(page.expires)}.</p>
      {history.revisions.map(item => <div className="version" key={item.version}>
        <strong>v{item.version}</strong> <span>{formatTime(item.created)}<br />{item.mode === 'interactive' ? 'Interactive' : 'Static'}</span>
        {item.version === history.active ? <b>Live</b> :
          <button className="outline" disabled={busy} onClick={() => run(async () => {
            await api('/' + page.id + '?version=' + item.version, 'PATCH', page, undefined, history.generation)
            await load(page)
          })}>Restore</button>}
      </div>)}
      {error}
      <button className="primary" onClick={close}>Return to editor</button>
    </Modal>}
    {modal === 'delete' && page && <Modal title="Delete this page?" close={close}>
      <p>This removes the link and every saved version. This action is permanent.</p>
      {error}
      <button className="primary remove" disabled={busy} onClick={() => run(async () => {
        await api('/' + page.id, 'DELETE', page)
        forgetLink(page.url)
        reset()
      })}>Delete page</button>
    </Modal>}
  </div>
}
