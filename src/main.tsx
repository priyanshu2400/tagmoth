import { createRoot } from 'react-dom/client'
import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { Ellipsis, Flag, Info, Plus, Square, X } from 'lucide-react'
import Frame from './Frame'
import Missing, { type Problem } from './Missing'
import { InteractivePage } from './Interactive'
import type { PageMode } from './limits'
import './styles.css'

type Report = 'idle' | 'confirm' | 'sending' | 'sent' | 'failed'

function PageOptions({ stop }: { stop?: () => void }) {
  const [expanded, setExpanded] = useState(false)
  const [report, setReport] = useState<Report>('idle')
  const toggle = useRef<HTMLButtonElement>(null)
  const status = useRef<HTMLDivElement>(null)
  // The pressed button is replaced at each step. Keep focus in the menu so
  // it stays open and screen readers announce the next step.
  useEffect(() => { if (report !== 'idle') status.current?.focus() }, [report])

  function close() {
    setExpanded(false)
    setReport(current => current === 'sent' ? current : 'idle')
  }
  async function send() {
    setReport('sending')
    try {
      const response = await fetch(location.pathname, { method: 'POST', headers: { 'X-Report': '1' } })
      if (!response.ok) throw new Error()
      setReport('sent')
    } catch {
      setReport('failed')
    }
  }
  return <div className="page-options" data-expanded={expanded} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget) && document.activeElement !== status.current) close()
  }} onKeyDown={event => {
    if (event.key === 'Escape') {
      close()
      toggle.current?.focus()
    }
  }}>
    <button type="button" className="toggle" aria-label="Page options" aria-expanded={expanded} ref={toggle}
      onClick={() => {
        toggle.current?.focus({ preventScroll: true })
        if (expanded) close()
        else setExpanded(true)
      }}>{expanded ? <X /> : <Ellipsis />}</button>
    {expanded && <div className="options-panel">
      {report === 'idle' ? <>
        {stop && <button className="stop-run" onClick={() => { close(); stop() }}><Square />Stop</button>}
        <button onClick={() => setReport('confirm')}><Flag />Report page</button>
        <a href="/editor"><Plus />Make your own page</a>
        <a href="/docs"><Info />About Tagmoth</a>
      </> : <div className="report" ref={status} tabIndex={-1} role="group" aria-labelledby="report-status">
        <p id="report-status" role="status">{{
          confirm: 'Report this page if it is harmful, misleading or shares private details. The person who made it is not told who reported it.',
          sending: 'Sending report…',
          sent: 'Report received. Someone will review this page.',
          failed: 'The report did not go through. Check your connection and try again.',
        }[report]}</p>
        {(report === 'confirm' || report === 'failed') && <div>
          <button className="primary" onClick={send}>{report === 'failed' ? 'Try again' : 'Send report'}</button>
          <button className="outline" onClick={() => { toggle.current?.focus(); setReport('idle') }}>Cancel</button>
        </div>}
      </div>}
    </div>}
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

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? <Missing kind="trouble" /> : this.props.children }
}

const root = createRoot(document.getElementById('root')!)
const show = (content: ReactNode) => root.render(<Boundary>{content}</Boundary>)
const trouble = () => show(<Missing kind="trouble" />)
const shared = document.getElementById('shared-page')
const problem = document.body.dataset.problem as Problem | undefined
if (shared) {
  show(<Viewer {...JSON.parse(shared.textContent!)} />)
} else if (problem) {
  show(<Missing kind={problem} />)
} else if (location.pathname === '/manage') {
  import('./Manage').then(({ default: Manage }) => show(<Manage />)).catch(trouble)
} else if (location.pathname === '/editor') {
  import('./App').then(({ default: App }) => show(<App />)).catch(trouble)
} else {
  import('./Landing').then(({ default: Landing }) => show(<Landing />)).catch(trouble)
}
