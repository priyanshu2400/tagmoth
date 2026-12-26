import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ClipboardPaste, CodeXml, Copy as CopyIcon, Download, Expand, Eye, History as HistoryIcon, ImagePlus, KeyRound,
  LayoutGrid, Minimize2, Monitor, Plus, RectangleHorizontal, Search, Send, Smartphone, Tablet, Trash2, Upload, X,
} from 'lucide-react'
import { findTemplate, templates, type Template } from './templates'
import { maxBytes, maxSizeLabel, type Lifetime, type PageMode } from './limits'
import { InteractiveFrame, RunButton } from './Interactive'
import { api, ApiError, type History, type Page } from './api'
import { Editor, type EditorHandle } from './Editor'
import { checkPage } from './check'
import { Checks } from './Checks'
import { KeyBox } from './Keys'
import { Header } from './Site'
import { CopyButton, formatTime, Modal, save, timeLeft } from './ui'
import {
  addLoose, dropLoose, forgetPage, pageName, readDraft, readLoose, readSession, takeHandoff, writeDraft, writeSession,
  type Draft, type Session,
} from './storage'
import Frame from './Frame'
import ShareForm from './ShareForm'
import type { ShareDetails } from './address'

const Share = lazy(() => import('./Share'))
const bytes = (text: string) => new TextEncoder().encode(text).length
const versionLimit = 5
// Null fills the panel. The others show the real width, scaled to fit.
const devices = [
  ['Fit', null, RectangleHorizontal], ['Phone', 390, Smartphone], ['Tablet', 820, Tablet], ['Desktop', 1280, Monitor],
] as const

type Dialog = 'publish' | 'share' | 'delete' | 'versions' | 'templates' | 'new' | 'loose'
type Notice = { text: string; action?: { label: string; run: () => void }; link?: string }

// Work out once what this visit is for: code from the homepage, a template,
// the page that was open before a refresh, or the last draft.
function arrive() {
  const handoff = takeHandoff()
  const template = findTemplate(new URLSearchParams(location.search).get('template'))
  const draft = readDraft('new')
  let session = readSession()
  if (handoff !== null || template) {
    if (session && !session.keySaved) addLoose(session.page)
    writeSession(null)
    session = null
    if (draft && !draft.pristine) writeDraft('previous', draft)
  }
  if (location.search) history.replaceState(null, '', '/editor')
  return { handoff, template: handoff === null ? template : undefined, session, draft,
    replaced: (handoff !== null || !!template) && !!draft && !draft.pristine }
}
const arrival = arrive()

function Device({ width, children }: { width: number | null; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [space, setSpace] = useState({ width: 0, height: 0 })
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSpace(entry.contentRect))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])
  const scale = width && space.width ? Math.min(1, space.width / width) : 1
  return <div className={'canvas' + (width ? ' sized' : '')} ref={box}>
    <div className="device" style={width ? {
      width, height: space.height / scale, transform: `scale(${scale})`, left: Math.max(0, (space.width - width * scale) / 2),
    } : undefined}>{children}</div>
  </div>
}

export default function App() {
  const start = arrival.handoff !== null ? { source: arrival.handoff, mode: 'static' as const, fileName: 'index.html' }
    : arrival.session || arrival.template ? null : arrival.draft
  const [source, setSource] = useState(start?.source ?? '')
  const [preview, setPreview] = useState(start?.source ?? '')
  const [mode, setMode] = useState<PageMode>(start?.mode ?? 'static')
  const [fileName, setFileName] = useState(start?.fileName ?? 'index.html')
  // An untouched template can be replaced without keeping a copy.
  const [pristine, setPristine] = useState(!!start && 'pristine' in start && !!start.pristine)
  const [stored, setStored] = useState<'none' | 'saved' | 'failed'>('none')
  const [loading, setLoading] = useState(arrival.template ? 'Loading the template…' : arrival.session ? 'Opening your page…' : '')
  const [unopened, setUnopened] = useState<Session>()
  // Only the bundled templates start automatically in the editor.
  const [running, setRunning] = useState(false)
  const [runs, setRuns] = useState(0)
  const [ttl, setTTL] = useState<Lifetime>('24h')
  const [device, setDevice] = useState<number | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [showOutput, setShowOutput] = useState(false)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [page, setPage] = useState<Page>()
  const [revisions, setRevisions] = useState<History>()
  const [keySaved, setKeySaved] = useState(true)
  const [leaving, setLeaving] = useState(false)
  const [loose, setLoose] = useState(readLoose)
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const picture = useRef<HTMLInputElement>(null)
  const editor = useRef<EditorHandle | null>(null)
  const earlier = useRef<Draft | null>(readDraft('previous'))
  const size = useMemo(() => bytes(source), [source])
  const oversized = size > maxBytes
  const findings = useMemo(() => checkPage(preview, mode), [preview, mode])
  const live = revisions?.revisions.find(item => item.version === revisions.active)
  const title = live?.title ?? ''
  const changed = !!live && (source !== live.html || mode !== live.mode)
  const full = revisions?.revisions.length === versionLimit
  const untouched = page ? !changed : pristine || !source.trim()

  useEffect(() => {
    const timer = setTimeout(() => setPreview(oversized ? '' : source), 180)
    return () => clearTimeout(timer)
  }, [source, oversized])

  // Reopening a draft does not change when it was last edited.
  const edited = useRef({ source: arrival.draft?.source, mode: arrival.draft?.mode, saved: arrival.draft?.saved ?? 0 })
  function snapshot(): Draft {
    if (edited.current.source !== source || edited.current.mode !== mode) edited.current = { source, mode, saved: Date.now() }
    return { source, mode, fileName, pristine, saved: edited.current.saved, id: page?.id, generation: revisions?.generation }
  }
  function persist() {
    if (loading || unopened) return true
    if (page ? !changed : !source.trim()) {
      writeDraft(page ? 'edit' : 'new', null)
      setStored('none')
      return true
    }
    const ok = writeDraft(page ? 'edit' : 'new', snapshot())
    setStored(ok ? 'saved' : 'failed')
    return ok
  }
  const latest = useRef({ persist, dialog, mode, risky: false, toggleRun: () => {} })
  latest.current = { persist, dialog, mode, risky: (!!page && !keySaved) || !!loose.length, toggleRun: () => {
    if (source.trim() && !oversized) setRunning(!running)
  } }

  useEffect(() => {
    const timer = setTimeout(() => latest.current.persist(), 400)
    return () => clearTimeout(timer)
  }, [source, mode, fileName, page, revisions, loading])

  useEffect(() => {
    document.title = 'Editor | Tagmoth'
    const leave = (event: BeforeUnloadEvent) => {
      const kept = latest.current.persist()
      if (!kept || latest.current.risky) event.preventDefault()
    }
    const hide = () => { if (document.visibilityState === 'hidden') latest.current.persist() }
    const shortcut = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !latest.current.dialog) setExpanded(false)
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || latest.current.dialog) return
      if (event.key.toLowerCase() === 's') {
        event.preventDefault()
        latest.current.persist()
      } else if (event.key === 'Enter' && latest.current.mode === 'interactive') {
        event.preventDefault()
        event.stopPropagation()
        latest.current.toggleRun()
      }
    }
    window.addEventListener('beforeunload', leave)
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('keydown', shortcut, true)
    if (arrival.template) void loadTemplate(arrival.template, true)
    else if (arrival.session) void resume(arrival.session)
    else if (arrival.replaced) offerEarlier()
    else if (arrival.draft && !arrival.draft.pristine) setNotice({
      text: 'Your draft from ' + formatTime(arrival.draft.saved / 1000) + ' is back.',
      action: { label: 'Start with a blank page', run: clear },
    })
    return () => {
      window.removeEventListener('beforeunload', leave)
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('keydown', shortcut, true)
    }
  }, [])

  function close() {
    if (busy) return
    if (dialog === 'share' && !keySaved && !leaving) return setLeaving(true)
    setLeaving(false)
    setMessage('')
    setDialog(null)
  }
  function openDialog(next: Dialog) {
    setMessage('')
    setLeaving(false)
    setRunning(false)
    setExpanded(false)
    setDialog(next)
  }

  async function run(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      await action()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  // These run later, from a notice, so they read the current render.
  const undo = useRef(() => {})
  undo.current = () => {
    const draft = earlier.current
    if (!draft) return
    remember()
    setRunning(false)
    setSource(draft.source)
    setMode(draft.mode)
    setFileName(draft.fileName)
    setPristine(false)
    setNotice(null)
  }
  function offerEarlier() {
    setNotice({ text: 'Your earlier code was replaced.', action: { label: 'Bring it back', run: () => undo.current() } })
  }
  function remember() {
    if (untouched) return false
    keep(snapshot())
    return true
  }
  function keep(draft: Draft) {
    earlier.current = draft
    writeDraft('previous', draft)
  }
  // A draft can be waiting while a live page is open. Do not overwrite it.
  function waiting() {
    const draft = page ? readDraft('new') : null
    return draft?.pristine ? null : draft
  }
  function edit(text: string) {
    setRunning(false)
    setPristine(false)
    setSource(text)
  }
  // Swaps the whole document. Work that would be lost stays one click away.
  function replace(text: string, name = 'index.html', nextMode: PageMode = 'static', untouchedNow = false) {
    if (bytes(text) > maxBytes) throw new Error(`Choose HTML up to ${maxSizeLabel}.`)
    const kept = text !== source && remember()
    setRunning(false)
    setSource(text)
    setFileName(name)
    setMode(nextMode)
    setPristine(untouchedNow)
    setMessage('')
    if (kept) offerEarlier()
    else setNotice(null)
  }
  const clearNow = useRef(() => {})
  clearNow.current = () => replace('')
  function clear() { clearNow.current() }

  async function loadTemplate(template: Template, arriving = false) {
    setLoading('Loading the template…')
    setDialog(null)
    try {
      const html = await template.load()
      replace(html, template.slug + '.html', template.mode, true)
      if (arriving && arrival.replaced) offerEarlier()
      setRunning(template.mode === 'interactive')
      setRuns(count => count + 1)
      setShowOutput(true)
    } catch {
      setMessage('The template could not load. Check your connection and try again.')
    } finally {
      setLoading('')
    }
  }

  // Reads the live page. Returns its current code.
  async function refresh(owner: Page) {
    const data = await api<History>('/' + owner.id, 'GET', owner)
    const active = data.revisions.find(item => item.version === data.active)
    if (!active?.html) throw new Error('Could not load the current version. Try again.')
    setPage({ ...owner, expires: data.expires, url: data.url })
    setRevisions(data)
    return { data, active: { ...active, html: active.html } }
  }

  async function resume(session: Session) {
    setUnopened(undefined)
    setLoading('Opening your page…')
    const draft = readDraft('edit')
    const mine = draft?.id === session.page.id ? draft : null
    try {
      const { data, active } = await refresh(session.page)
      if (draft && !mine) {
        keep(draft)
        writeDraft('edit', null)
      }
      setKeySaved(session.keySaved)
      setSource(mine?.source ?? active.html)
      setMode(mine?.mode ?? active.mode ?? 'static')
      setFileName(mine?.fileName ?? 'index.html')
      if (mine && (mine.source !== active.html || mine.mode !== active.mode)) setNotice({
        text: mine.generation === data.generation ? 'Your unsaved changes are back.'
          : 'Your unsaved changes are back. The live page has changed since you made them.',
        action: { label: 'Use the live version instead', run: () => useLive.current() },
      })
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) ended(mine)
      else {
        setUnopened(session)
        setMessage(error instanceof Error ? error.message : 'Could not open your page. Try again.')
      }
    } finally {
      setLoading('')
    }
  }
  const useLive = useRef(() => {})
  useLive.current = () => { if (live?.html) replace(live.html, 'index.html', live.mode) }

  // The page is gone. Whatever is in the editor carries on as a new draft.
  function ended(draft?: Draft | null) {
    const other = readDraft('new')
    if (other && !other.pristine) {
      if (draft || source.trim()) keep(other)
      else draft = other
    }
    writeSession(null)
    writeDraft('edit', null)
    setPage(undefined)
    setRevisions(undefined)
    setKeySaved(true)
    setDialog(null)
    if (draft) {
      setSource(draft.source)
      setMode(draft.mode)
      setFileName(draft.fileName)
    }
    setPristine(false)
    setNotice({ text: 'That page has expired or been deleted.' + (draft || source.trim() ? ' Your code is still here, ready to publish as a new page.' : '') })
  }

  function takeFile(file?: File) {
    if (!file) return
    if (file.type.startsWith('image/')) return addPicture(file)
    void run(async () => {
      if (!/\.html?$/i.test(file.name)) throw new Error('Choose an .html or .htm file, or a picture to add to the page.')
      if (file.size > maxBytes) throw new Error(`Choose a file up to ${maxSizeLabel}.`)
      const text = await file.arrayBuffer().then(data => new TextDecoder('utf-8', { fatal: true }).decode(data)).catch(() => {
        throw new Error('This file is not saved as UTF-8 text. Save it again with UTF-8 encoding.')
      })
      replace(text, file.name)
    })
  }
  function addPicture(file: File) {
    void run(async () => {
      const { imageTag } = await import('./image')
      const tag = await imageTag(file)
      editor.current?.insert(tag)
      setNotice({ text: file.name + ' is now part of the page (' + Math.ceil(tag.length / 1024) + ' KiB).' })
    })
  }

  function publish(details: ShareDetails, slug: string) {
    void run(async () => {
      if (!page || !revisions) {
        const created = await api<Page>('?ttl=' + ttl + '&mode=' + mode + '&slug=' + encodeURIComponent(slug),
          'POST', undefined, source, undefined, details)
        writeSession({ page: created, keySaved: false })
        writeDraft('new', null)
        setPage(created)
        setKeySaved(false)
        setRevisions({ active: 1, generation: 1, expires: created.expires, url: created.url,
          revisions: [{ version: 1, created: Date.now() / 1000, html: source, mode, ...details }] })
        setNotice(null)
        setDialog('share')
        return
      }
      try {
        await api('/' + page.id + '?mode=' + mode, 'PUT', page, source, revisions.generation, details)
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return ended()
        if (error instanceof ApiError && error.status === 409) {
          const { data } = await refresh(page)
          throw new Error(data.revisions.length === versionLimit ? 'This page already has five versions, which is the limit. Copy your code to a new page instead.'
            : 'The page was changed somewhere else, and version ' + data.active + ' is now live. Your code is still here. Save again to replace it.')
        }
        throw error
      }
      const { data } = await refresh(page)
      setDialog(null)
      setNotice({ text: 'Version ' + data.active + ' is live at the same link.', link: page.url })
    })
  }

  function saved() {
    if (!page) return
    setKeySaved(true)
    setLeaving(false)
    writeSession({ page, keySaved: true })
  }
  function startNew(copy = false) {
    if (page && !keySaved) setLoose(addLoose(page))
    const other = waiting()
    if (copy && other) keep(other)
    if (!copy && changed) remember()
    writeSession(null)
    if (copy) writeDraft('edit', null)
    setPage(undefined)
    setRevisions(undefined)
    setKeySaved(true)
    setDialog(null)
    setRunning(false)
    setMessage('')
    setPristine(false)
    if (copy) setNotice({ text: 'This is now a separate draft. Publishing it makes a new page with its own link and key.' })
    else {
      setSource(other?.source ?? '')
      setMode(other?.mode ?? 'static')
      setFileName(other?.fileName ?? 'index.html')
      setShowOutput(false)
      if (other) setNotice({ text: 'This is the draft you had before.', action: { label: 'Start with a blank page', run: clear } })
      else if (changed) offerEarlier()
      else setNotice(null)
    }
  }

  const error = message && <div role="alert" className="error">{message}</div>
  const safe = keySaved && !loose.length
  const publishButton = <button className="primary" onClick={() => openDialog('publish')}
    disabled={busy || !!loading || !!unopened || !source.trim() || oversized || full || (!!page && !changed)}>
    <Send />{page ? 'Save version' : 'Publish page'}</button>

  return <div className="shell">
    <Header action={publishButton} links={<>
      <a href="/docs">Guide</a>
      <a href="/manage">Manage a page</a>
    </>} />
    <main className="workspace" onDragOver={event => { event.preventDefault(); setDragging(true) }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false) }}
      onDrop={event => { event.preventDefault(); setDragging(false); takeFile(event.dataTransfer.files[0]) }}
      onPasteCapture={event => {
        const file = [...event.clipboardData.files].find(item => item.type.startsWith('image/'))
        if (!file) return
        event.preventDefault()
        event.stopPropagation()
        addPicture(file)
      }}>
      <h1 className="sr-only">Editor</h1>
      {dragging && <div className="drop"><p>Drop an HTML file to open it,<br />or a picture to add it to the page</p></div>}

      {page && <section className="live-bar" aria-label="Published page">
        <div>
          <a href={page.url} target="_blank" rel="noreferrer">{title || pageName(page.url)}</a>
          <span>Version {revisions?.active} is live, {timeLeft(page.expires)} left</span>
        </div>
        <button className={keySaved ? 'outline' : 'primary'} onClick={() => openDialog('share')}><KeyRound />{keySaved ? 'Link and key' : 'Save your key'}</button>
        <button className="outline" onClick={() => openDialog('versions')}><HistoryIcon />Versions</button>
        <button className="outline" onClick={() => changed || !keySaved ? openDialog('new') : startNew()}><Plus />New page</button>
        <button className="icon" title="Delete page" aria-label="Delete page" onClick={() => openDialog('delete')}><Trash2 /></button>
      </section>}
      {!!loose.length && <div className="notice warn" role="status">
        <span>You have not saved the private key for {pageName(loose[0].url)}. Closing this tab loses it.</span>
        <button className="outline" onClick={() => openDialog('loose')}><KeyRound />Save that key</button>
      </div>}

      <div className="toolbar">
        <div className="group">
          <input hidden ref={input} type="file" accept=".html,.htm,text/html" onChange={event => {
            takeFile(event.target.files?.[0]); event.target.value = ''
          }} />
          <input hidden ref={picture} type="file" accept="image/*" onChange={event => {
            takeFile(event.target.files?.[0]); event.target.value = ''
          }} />
          <button className="outline" disabled={!!loading} onClick={() => openDialog('templates')}><LayoutGrid />Templates</button>
          <button className="outline" disabled={!!loading} onClick={() => input.current?.click()}><Upload />Open file</button>
          <button className="outline" disabled={!!loading} onClick={() => run(async () => {
            const text = await navigator.clipboard.readText().catch(() => '')
            if (!text) throw new Error('Click in the code and paste with Ctrl+V or ⌘V. This browser does not let the button read your clipboard.')
            replace(text)
          })}><ClipboardPaste />Paste</button>
          <button className="outline" disabled={!!loading || busy} onClick={() => picture.current?.click()}><ImagePlus />Add picture</button>
        </div>
        <div className="mode-row">
          <span role="status">{mode === 'interactive' ? 'JavaScript runs, walled off from the web.' : 'HTML and CSS only.'}</span>
          <div className="mode-picker" role="group" aria-label="Page type">
            {(['static', 'interactive'] as const).map(option =>
              <button key={option} aria-pressed={mode === option} disabled={busy || !!loading}
                onClick={() => { setMode(option); setRunning(false); setPristine(false) }}>
                {option === 'static' ? 'Static' : 'Interactive'}
              </button>)}
          </div>
        </div>
      </div>

      {!dialog && !unopened && error}
      {notice && <div className="notice" role="status">
        <span>{notice.text}</span>
        {notice.link && <><a className="outline" href={notice.link} target="_blank" rel="noreferrer"><Eye />Open page</a>
          <CopyButton label="Copy link" value={notice.link} /></>}
        {notice.action && <button className="outline" onClick={notice.action.run}>{notice.action.label}</button>}
        <button className="icon" aria-label="Dismiss" onClick={() => setNotice(null)}><X /></button>
      </div>}
      {full && changed && <div className="notice warn" role="status">
        <span>This page has all five versions it can hold.</span>
        <button className="outline" onClick={() => startNew(true)}><CopyIcon />Copy to a new page</button>
      </div>}
      {!loading && <Checks findings={findings} interactive={() => { setMode('interactive'); setPristine(false) }} />}

      <div className="switcher" role="group" aria-label="View">
        <button aria-pressed={!showOutput} onClick={() => { setRunning(false); setShowOutput(false) }}><CodeXml />Code</button>
        <button aria-pressed={showOutput} onClick={() => setShowOutput(true)}><Eye />Preview</button>
      </div>

      {loading ? <div className="waiting" role="status"><img src="/mark.svg" alt="" />{loading}</div>
        : unopened ? <div className="waiting">
          <h2>Your page did not open</h2>
          {error}
          <p>Your key and any unsaved changes are still in this tab.</p>
          <div className="actions">
            <button className="primary" onClick={() => { setMessage(''); void resume(unopened) }}>Try again</button>
          </div>
        </div>
        : <div className={`panels ${showOutput ? 'show-output' : ''}`}>
        <section className="panel input" aria-label="Code">
          <div className="panel-head">
            <h2>{fileName}</h2>
            <button className="icon" title="Find in code" aria-label="Find in code" disabled={!source} onClick={() => editor.current?.find()}><Search /></button>
            <button className="icon" title="Download HTML" aria-label="Download HTML" disabled={!source}
              onClick={() => save(new Blob([source], { type: 'text/html;charset=utf-8' }), fileName)}><Download /></button>
            <CopyButton icon label="Copy HTML" value={source} />
            <button className="icon" title="Clear the code" aria-label="Clear the code" disabled={!source} onClick={clear}><Trash2 /></button>
          </div>
          <Editor source={source} onEdit={edit} handle={editor} />
          <div className="status">
            <span className={stored === 'failed' ? 'danger' : ''}>{stored === 'failed' ? 'Draft not saved. Download a copy before you leave.'
              : stored === 'saved' ? page ? 'Changes saved in this browser' : 'Draft saved in this browser'
              : page ? 'Same as the live page' : ''}</span>
            <span className={oversized ? 'danger' : ''}>
              {oversized ? `${(size - maxBytes).toLocaleString()} ${size - maxBytes === 1 ? 'byte' : 'bytes'} over ${maxSizeLabel}` :
                `${(size / 1024).toFixed(1)} KiB of ${maxSizeLabel}`}</span>
          </div>
        </section>
        <section className={`panel output ${expanded ? 'full' : ''}`} aria-label="Preview">
          <div className="panel-head">
            <h2>Preview</h2>
            <div className="devices" role="group" aria-label="Preview width">
              {devices.map(([name, width, Icon]) => <button key={name} title={width ? `${name}, ${width} pixels wide` : 'Fit the panel'}
                aria-label={width ? name + ' width' : 'Fit the panel'} aria-pressed={device === width} onClick={() => setDevice(width)}><Icon /></button>)}
            </div>
            <button className="icon" title={expanded ? 'Exit full screen' : 'Full screen'} aria-label={expanded ? 'Exit full screen' : 'Full screen'}
              onClick={() => setExpanded(!expanded)}>{expanded ? <Minimize2 /> : <Expand />}</button>
          </div>
          {mode === 'interactive' && !oversized && source.trim() && <div className="run-strip">
            <span>{running ? 'Editing the code stops this run.' : 'Only run code you trust.'}</span>
            <RunButton preview running={running} toggle={() => setRunning(!running)} />
          </div>}
          {oversized ? <div className="empty-preview"><h3>This page is too big</h3>
            <p>A page can be up to {maxSizeLabel}. Large embedded pictures are the usual cause. Remove one, then use Add picture, which shrinks it for you.</p></div>
            : !preview.trim() && !running ? <div className="empty-preview">
              <h3>Nothing here yet</h3>
              <p>Paste the HTML that ChatGPT, Claude or your code editor gave you, or start from something finished.</p>
              <button className="outline" onClick={() => openDialog('templates')}><LayoutGrid />Choose a template</button>
            </div>
            : <Device width={device}>
              {running ? <InteractiveFrame key={runs} source={source} preview /> : <Frame source={preview} preview />}
            </Device>}
        </section>
      </div>}
    </main>

    {dialog === 'templates' && <Modal title="Start from a template" close={close} wide>
      <p>{untouched ? 'Pick one to open it in the editor.' : 'Your current code is kept, so you can bring it back.'}</p>
      {earlier.current && <button className="outline" onClick={() => { undo.current(); setDialog(null) }}>
        <HistoryIcon />Bring back your earlier code from {formatTime(earlier.current.saved / 1000)}</button>}
      <div className="template-picker">
        {templates.map(template => <button key={template.slug} onClick={() => void loadTemplate(template)}>
          <img src={template.thumbnail} alt="" width="800" height="450" loading="lazy" />
          <strong>{template.title}</strong>
          <span>{template.mode === 'interactive' ? 'Interactive' : 'Static'}</span>
        </button>)}
      </div>
    </Modal>}
    {dialog === 'publish' && <Modal title={page ? 'Save a new version' : 'Publish your page'} close={close}>
      <ShareForm source={source} previous={live} url={page?.url} ttl={ttl} setTTL={setTTL} findings={findings}
        interactive={() => setMode('interactive')} busy={busy} message={message} submit={publish} />
    </Modal>}
    {dialog === 'share' && page && <Modal title={keySaved ? 'Link and key' : 'Your page is live'} close={close} wide>
      {leaving && <div className="notice warn" role="alert">
        <span>Save the private key first. Without it you cannot change or delete this page.</span>
        <button className="outline" onClick={close}>Close without saving</button>
      </div>}
      <div className="share-columns">
        <Suspense fallback={<p role="status">Loading sharing options…</p>}><Share page={page} title={title} /></Suspense>
        <KeyBox page={page} title={title} saved={keySaved} onSaved={saved} />
      </div>
    </Modal>}
    {dialog === 'loose' && loose.length > 0 && <Modal title="Save this key" close={close}>
      <p>It belongs to <a href={loose[0].url} target="_blank" rel="noreferrer">{pageName(loose[0].url)}</a>.</p>
      <KeyBox page={loose[0]} title="" saved={false} onSaved={() => { setLoose(dropLoose(loose[0])); setDialog(null)
        setNotice({ text: 'Private key saved.' }) }} />
    </Modal>}
    {dialog === 'new' && page && <Modal title="Start a new page?" close={close}>
      <p>{title || pageName(page.url)} stays online. Open it again with its private key.
        {changed && ' Your unpublished changes are kept in this browser, and you can bring them back.'}</p>
      {!keySaved && <KeyBox page={page} title={title} saved={false} onSaved={saved} />}
      <div className="dialog-actions">
        <button className="outline" onClick={close}>Keep editing</button>
        <button className={keySaved ? 'primary' : 'outline'} onClick={() => startNew()}>{keySaved ? 'Start a new page' : 'Start without saving the key'}</button>
      </div>
    </Modal>}
    {dialog === 'versions' && page && revisions && <Modal title="Versions" close={close}>
      <p>{revisions.revisions.length} of {versionLimit} saved. The link and the end date, {formatTime(page.expires)}, stay the same whichever is live.</p>
      <ol className="versions">{revisions.revisions.map(item => <li key={item.version}>
        <div><strong>Version {item.version}</strong>
          <span>{formatTime(item.created)}, {item.mode === 'interactive' ? 'interactive' : 'static'}</span></div>
        {item.version === revisions.active ? <b>Live now</b> :
          <button className="outline" disabled={busy} aria-label={'Make version ' + item.version + ' live'} onClick={() => run(async () => {
            try {
              await api('/' + page.id + '?version=' + item.version, 'PATCH', page, undefined, revisions.generation)
            } catch (error) {
              if (error instanceof ApiError && error.status === 404) return ended()
              if (error instanceof ApiError && error.status === 409) {
                await refresh(page)
                throw new Error('The page was changed somewhere else. The list is up to date now, so choose again.')
              }
              throw error
            }
            const { active } = await refresh(page)
            const lost = changed && active.html !== source
            replace(active.html, 'index.html', active.mode ?? 'static')
            if (!lost) setNotice({ text: 'Version ' + item.version + ' is live again.', link: page.url })
            setDialog(null)
          })}>Make live</button>}
      </li>)}</ol>
      {error}
      <button className="outline" onClick={() => startNew(true)} disabled={busy}><CopyIcon />Copy this code to a new page</button>
    </Modal>}
    {dialog === 'delete' && page && <Modal title="Delete this page?" close={close}>
      <p>The link stops working straight away and every version is erased from Tagmoth. This cannot be undone.</p>
      <p>The code stays in this editor. Nobody else can take the address until 30 days after the page would have ended.</p>
      {error}
      <div className="dialog-actions">
        <button className="outline" disabled={busy} onClick={close}>Keep page</button>
        <button className="primary remove" disabled={busy} onClick={() => run(async () => {
          try {
            await api('/' + page.id, 'DELETE', page)
          } catch (error) {
            if (!(error instanceof ApiError && error.status === 404)) throw error
          }
          forgetPage(page.url)
          ended()
          setNotice({ text: 'The page is deleted. Its code is still here as a draft.', action: { label: 'Clear the code', run: clear } })
        })}>{busy ? 'Deleting…' : 'Delete page'}</button>
      </div>
    </Modal>}
  </div>
}
