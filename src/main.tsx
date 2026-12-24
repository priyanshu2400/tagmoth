import { createRoot } from 'react-dom/client'
import { useRef, useState } from 'react'
import { Ellipsis, Flag, Info, Plus, Square, X } from 'lucide-react'
import Frame from './Frame'
import { InteractivePage } from './Interactive'
import type { PageMode } from './limits'
import './styles.css'

function PageOptions({ stop }: { stop?: () => void }) {
  const [expanded, setExpanded] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const [report, setReport] = useState('Report page')
  const reportLocked = report === 'Report received' || report === 'Sending…'
  async function reportPage() {
    if (reportLocked) return
    setReport('Sending…')
    try {
      const response = await fetch(location.pathname, { method: 'POST', headers: { 'X-Report': '1' } })
      if (!response.ok) throw new Error()
      setReport('Report received')
    } catch {
      setReport('Retry report')
    }
  }
  return <div className="page-options" data-expanded={expanded} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setExpanded(false)
  }} onKeyDown={event => {
    if (event.key === 'Escape') {
      setExpanded(false)
      toggle.current?.focus()
    }
  }}>
    <button type="button" aria-label="Page options" aria-expanded={expanded} ref={toggle}
      onClick={() => {
        toggle.current?.focus({ preventScroll: true })
        setExpanded(!expanded)
      }}>{expanded ? <X /> : <Ellipsis />}</button>
    {expanded && <>
      {stop && <button className="stop-run" onClick={() => {
        setExpanded(false)
        stop()
      }}><Square />Stop</button>}
      <a href="/editor" aria-label="Create your own page"><Plus /></a>
      <a href="/docs" aria-label="About Tagmoth"><Info /></a>
      {/* Keep focus while reporting so blur does not dismiss the result. */}
      <button className="report-page" onClick={reportPage} aria-live="polite"
        aria-disabled={reportLocked}><Flag />{report}</button>
    </>}
  </div>
}

function Viewer({ html, mode }: { html: string; mode?: PageMode }) {
  return <main className="viewer">
    {mode === 'interactive' ? <InteractivePage source={html} controls={stop => <PageOptions stop={stop} />} /> : <>
      <PageOptions />
      <Frame source={html} />
    </>}
  </main>
}

const root = createRoot(document.getElementById('root')!)
const shared = document.getElementById('shared-page')
if (shared) {
  root.render(<Viewer {...JSON.parse(shared.textContent!)} />)
} else if (location.pathname === '/editor' || location.pathname === '/manage') {
  document.title = 'Code editor · Tagmoth'
  import('./App').then(({ default: App }) => root.render(<App />))
} else {
  import('./Landing').then(({ default: Landing }) => root.render(<Landing />))
}
